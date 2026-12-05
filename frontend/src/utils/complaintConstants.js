export const LANGUAGES = [
  { code: "en", name: "English", nativeName: "English" },
  { code: "hi", name: "Hindi", nativeName: "हिन्दी" },
  { code: "mr", name: "Marathi", nativeName: "मराठी" },
  { code: "ta", name: "Tamil", nativeName: "தமிழ்" },
  { code: "te", name: "Telugu", nativeName: "తెలుగు" },
  { code: "kn", name: "Kannada", nativeName: "ಕನ್ನಡ" },
  { code: "ml", name: "Malayalam", nativeName: "മലയാളം" },
  { code: "bn", name: "Bengali", nativeName: "বাংলা" },
  { code: "gu", name: "Gujarati", nativeName: "ગુજરાતી" },
  { code: "pa", name: "Punjabi", nativeName: "ਪੰਜਾਬੀ" },
  { code: "or", name: "Odia", nativeName: "ଓଡ଼ିଆ" },
  { code: "as", name: "Assamese", nativeName: "অসমীয়া" },
  { code: "ur", name: "Urdu", nativeName: "اردو" },
];

export const AUTHORITY_TYPES = [
  { value: "gram_panchayat", label: "Gram Panchayat", icon: "🏘️", title: "The Sarpanch" },
  { value: "municipal_council", label: "Municipal Council", icon: "🏛️", title: "The Chief Officer" },
  { value: "municipal_corporation", label: "Municipal Corporation", icon: "🏙️", title: "The Municipal Commissioner" },
];

export const SEVERITY_LEVELS = [
  { value: "Low", label: "Low", hint: "Not Urgent", slaHours: 168, timelineLabel: "Within 7 Days (Low Priority)" },
  { value: "Medium", label: "Medium", hint: "Needs Attention", slaHours: 72, timelineLabel: "Within 3 Days (72 Hours)" },
  { value: "High", label: "High", hint: "Emergency", slaHours: 24, timelineLabel: "Within 24 Hours (High Priority)" },
];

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

export const TIMELINE_OPTIONS = [
  { value: 24, severity: "High", label: "Within 24 Hours (High Priority)", shortLabel: "24 Hours" },
  { value: 72, severity: "Medium", label: "Within 3 Days (72 Hours)", shortLabel: "3 Days (72 Hours)" },
  { value: 168, severity: "Low", label: "Within 7 Days (Low Priority)", shortLabel: "7 Days" },
];

/**
 * Normalize backend status variants (e.g. OPEN, IN_PROGRESS, RESOLVED)
 * into the canonical Admin UI status values: Pending, Assigned, In Progress, Resolved.
 */
export const normalizeComplaintStatus = (status) => {
  const raw = String(status || "").trim().toLowerCase().replace(/_/g, " ");
  if (raw === "resolved") return "Resolved";
  if (raw === "approved") return "Approved";
  if (raw === "rejected") return "Rejected";
  if (raw === "in progress") return "In Progress";
  if (raw === "assigned") return "Assigned";
  if (
    !raw ||
    raw === "pending" ||
    raw === "open" ||
    raw === "submitted" ||
    raw === "under review" ||
    raw === "escalated"
  ) {
    return "Pending";
  }
  return String(status).trim();
};

/**
 * Normalize severity variants (e.g. low/medium/high) into Low, Medium, or High.
 */
export const normalizeComplaintSeverity = (severity) => {
  const raw = String(severity || "").trim().toLowerCase();
  if (raw === "high") return "High";
  if (raw === "low") return "Low";
  return "Medium";
};

export const getTimelineForSeverity = (severity) => {
  const norm = normalizeComplaintSeverity(severity);
  return SEVERITY_TIMELINE_MAP[norm] || SEVERITY_TIMELINE_MAP.Medium;
};

export const resolveComplaintTimeline = (complaint = {}) => {
  const spec = getTimelineForSeverity(complaint?.severity);
  const parsedHours = Number(complaint?.timelineDurationHours);
  const hours = Number.isFinite(parsedHours) && parsedHours > 0 ? parsedHours : spec.hours;
  const label =
    complaint?.timelineLabel && String(complaint.timelineLabel).trim()
      ? String(complaint.timelineLabel).trim()
      : hours === 24
        ? SEVERITY_TIMELINE_MAP.High.label
        : hours === 72
          ? SEVERITY_TIMELINE_MAP.Medium.label
          : hours === 168
            ? SEVERITY_TIMELINE_MAP.Low.label
            : `Within ${hours} Hours`;

  const createdMs = complaint?.createdAt ? new Date(complaint.createdAt).getTime() : Date.now();
  const safeCreatedMs = Number.isFinite(createdMs) ? createdMs : Date.now();
  const deadlineMs = complaint?.expectedResolutionAt
    ? new Date(complaint.expectedResolutionAt).getTime()
    : safeCreatedMs + hours * 3600 * 1000;
  const safeDeadlineMs = Number.isFinite(deadlineMs) ? deadlineMs : safeCreatedMs + hours * 3600 * 1000;

  return {
    hours,
    label,
    shortLabel: hours === 24 ? "24 Hours" : hours === 72 ? "3 Days (72h)" : hours === 168 ? "7 Days" : `${hours} Hours`,
    createdAtMs: safeCreatedMs,
    deadlineMs: safeDeadlineMs,
  };
};

/**
 * Build the formal "To," recipient header block from authority and location fields.
 */
export const buildAuthorityHeader = ({ authorityType, authorityBody, area, city, district, state }) => {
  const selected = AUTHORITY_TYPES.find((a) => a.value === authorityType) || AUTHORITY_TYPES[2];
  const body = (authorityBody || `${selected.label} ${city || area || ''}`).trim();

  if (authorityType === "gram_panchayat") {
    const lines = [
      "To,",
      `${selected.title},`,
      `${body},`,
    ];
    if (district || state) {
      lines.push(`${district ? `District ${district}` : ""}${district && state ? ", " : ""}${state || ""}`);
    }
    return lines.join("\n");
  }

  const lines = [
    "To,",
    `${selected.title},`,
    `${body}${district || state ? "," : ""}`,
  ];
  if (district || state) {
    lines.push(`${district ? `District ${district}` : ""}${district && state ? ", " : ""}${state || ""}`);
  }
  return lines.join("\n");
};

/**
 * Synchronize header, location, subject, and sign-off in a formal complaint letter
 * with updated complaint metadata while preserving the letter body.
 */
export const syncLetterWithDetails = (currentLetter, details) => {
  const {
    problemType = "civic issue",
    severity = "Medium",
    timelineLabel = "",
    timelineDurationHours,
    locationAddress = "",
    authorityType = "municipal_corporation",
    authorityBody = "",
    area = "",
    city = "",
    district = "",
    state = "",
    userName = "Concerned Citizen",
    description = "",
  } = details;

  const cleanIssue = problemType.trim() || "civic issue";
  const normSev = normalizeComplaintSeverity(severity);
  const spec = getTimelineForSeverity(normSev);
  const resolvedTimelineLabel =
    (timelineLabel && String(timelineLabel).trim()) ||
    (Number(timelineDurationHours) === 24
      ? SEVERITY_TIMELINE_MAP.High.label
      : Number(timelineDurationHours) === 72
        ? SEVERITY_TIMELINE_MAP.Medium.label
        : Number(timelineDurationHours) === 168
          ? SEVERITY_TIMELINE_MAP.Low.label
          : spec.label);
  const cleanLocation = locationAddress.trim() || [area, city, district, state].filter(Boolean).join(", ") || "Unknown";
  const shortLocation = cleanLocation && cleanLocation !== "Unknown" ? cleanLocation.split(",")[0].trim() : "";
  const headerBlock = buildAuthorityHeader({ authorityType, authorityBody, area, city, district, state });
  const subjectLine = `Subject: Urgent complaint regarding ${cleanIssue} issue${shortLocation ? ` at ${shortLocation}` : ""}`;
  const cleanUser = userName.trim() || "Concerned Citizen";

  if (!currentLetter || !currentLetter.trim()) {
    const todayDate = new Date().toLocaleDateString("en-IN", { year: "numeric", month: "long", day: "numeric" });
    const time = new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });
    const body =
      description.trim() ||
      `I am writing to report a ${cleanIssue} issue${cleanLocation !== "Unknown" ? ` located at ${cleanLocation}` : ""}. Please look into this matter urgently as it is causing inconvenience to the public.`;

    return `Date: [${todayDate}]\nTime: [${time}]\nLocation: [${cleanLocation}]\nSeverity: [${normSev}]\nExpected Timeline: [${resolvedTimelineLabel}]\n\n${headerBlock}\n\n${subjectLine}\n\nRespected Sir/Madam,\n\n${body}\n\nThank you for your prompt action.\n\nYours faithfully,\n${cleanUser}`;
  }

  let updated = currentLetter;

  if (/^Location:\s*.*$/m.test(updated)) {
    updated = updated.replace(/^Location:\s*.*$/m, `Location: [${cleanLocation}]`);
  }

  if (/^Severity:\s*.*$/m.test(updated)) {
    updated = updated.replace(/^Severity:\s*.*$/m, `Severity: [${normSev}]`);
  } else if (/^Location:\s*.*$/m.test(updated)) {
    updated = updated.replace(/^(Location:\s*.*)$/m, `$1\nSeverity: [${normSev}]`);
  }

  if (/^Expected Timeline:\s*.*$/m.test(updated)) {
    updated = updated.replace(/^Expected Timeline:\s*.*$/m, `Expected Timeline: [${resolvedTimelineLabel}]`);
  } else if (/^Severity:\s*.*$/m.test(updated)) {
    updated = updated.replace(/^(Severity:\s*.*)$/m, `$1\nExpected Timeline: [${resolvedTimelineLabel}]`);
  } else if (/^Location:\s*.*$/m.test(updated)) {
    updated = updated.replace(/^(Location:\s*.*)$/m, `$1\nExpected Timeline: [${resolvedTimelineLabel}]`);
  }

  if (/^To,\r?\n[\s\S]*?(?=\r?\n\r?\nSubject:)/m.test(updated)) {
    updated = updated.replace(/^To,\r?\n[\s\S]*?(?=\r?\n\r?\nSubject:)/m, headerBlock);
  }

  if (/^Subject:\s*.*$/m.test(updated)) {
    updated = updated.replace(/^Subject:\s*.*$/m, subjectLine);
  }

  if (/(Yours\s+(?:faithfully|sincerely|truly)[,.]?\r?\n)[\s\S]*$/i.test(updated)) {
    updated = updated.replace(/(Yours\s+(?:faithfully|sincerely|truly)[,.]?\r?\n)[\s\S]*$/i, `$1${cleanUser}`);
  }

  return updated;
};
