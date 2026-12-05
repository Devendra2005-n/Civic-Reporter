export const SEVERITY_TIMELINE_MAP = {
  High: {
    severity: "High",
    hours: 24,
    shortLabel: "24 Hours",
    label: "Within 24 Hours (High Priority)",
    slaTitle: "Emergency SLA (24h)",
  },
  Medium: {
    severity: "Medium",
    hours: 72,
    shortLabel: "3 Days (72 Hours)",
    label: "Within 3 Days (72 Hours)",
    slaTitle: "Standard SLA (3 Days)",
  },
  Low: {
    severity: "Low",
    hours: 168,
    shortLabel: "7 Days",
    label: "Within 7 Days (Low Priority)",
    slaTitle: "Routine SLA (7 Days)",
  },
};

export function normalizeSeverityValue(severity) {
  const raw = String(severity || "").trim().toLowerCase();
  if (raw === "high") return "High";
  if (raw === "low") return "Low";
  return "Medium";
}

export function getTimelineSpecForSeverity(severity) {
  const norm = normalizeSeverityValue(severity);
  return SEVERITY_TIMELINE_MAP[norm] || SEVERITY_TIMELINE_MAP.Medium;
}

export function resolveComplaintTimeline({
  severity,
  createdAt,
  timelineDurationHours,
  timelineLabel,
  expectedResolutionAt,
  forceFromSeverity = false,
} = {}) {
  const spec = getTimelineSpecForSeverity(severity);
  const parsedHours = Number(timelineDurationHours);
  const hours =
    !forceFromSeverity && Number.isFinite(parsedHours) && parsedHours > 0
      ? parsedHours
      : spec.hours;

  const label =
    !forceFromSeverity && timelineLabel && String(timelineLabel).trim()
      ? String(timelineLabel).trim()
      : hours === 24
        ? SEVERITY_TIMELINE_MAP.High.label
        : hours === 72
          ? SEVERITY_TIMELINE_MAP.Medium.label
          : hours === 168
            ? SEVERITY_TIMELINE_MAP.Low.label
            : `Within ${hours} Hours`;

  const baseTime = createdAt ? new Date(createdAt).getTime() : Date.now();
  const safeBaseTime = Number.isFinite(baseTime) ? baseTime : Date.now();

  let deadlineDate;
  if (!forceFromSeverity && expectedResolutionAt) {
    const parsedDeadline = new Date(expectedResolutionAt);
    deadlineDate = Number.isFinite(parsedDeadline.getTime())
      ? parsedDeadline
      : new Date(safeBaseTime + hours * 3600 * 1000);
  } else {
    deadlineDate = new Date(safeBaseTime + hours * 3600 * 1000);
  }

  return {
    timelineDurationHours: hours,
    timelineLabel: label,
    expectedResolutionAt: deadlineDate,
  };
}

export function formatTimelineForLetter(severity, customHours, customLabel) {
  const resolved = resolveComplaintTimeline({
    severity,
    timelineDurationHours: customHours,
    timelineLabel: customLabel,
  });
  return resolved.timelineLabel;
}

export function enrichComplaintPayload(doc) {
  if (!doc || typeof doc !== "object") return doc;
  const plain = typeof doc.toJSON === "function" ? doc.toJSON() : { ...doc };
  const resolved = resolveComplaintTimeline({
    severity: plain.severity,
    createdAt: plain.createdAt,
    timelineDurationHours: plain.timelineDurationHours,
    timelineLabel: plain.timelineLabel,
    expectedResolutionAt: plain.expectedResolutionAt,
  });
  return {
    ...plain,
    id: plain._id || plain.id,
    locationAddress: plain.locationAddress || plain.location?.address || "",
    timelineDurationHours: resolved.timelineDurationHours,
    timelineLabel: resolved.timelineLabel,
    expectedResolutionAt: resolved.expectedResolutionAt,
  };
}
