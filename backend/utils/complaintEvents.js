const sseClients = new Set();

const sanitizeComplaintForEvent = (complaint) => {
  if (!complaint || typeof complaint !== "object") return complaint;
  const plain =
    typeof complaint.toObject === "function" ? complaint.toObject() : { ...complaint };
  delete plain.embedding;
  const id = plain._id ? String(plain._id) : plain.id ? String(plain.id) : undefined;
  return {
    ...plain,
    ...(id ? { id, _id: id } : {}),
    locationAddress: plain.locationAddress || plain.location?.address || "",
  };
};

/**
 * Express handler that keeps an open Server-Sent Events (SSE) stream
 * for live complaint updates across Admin, User, and Worker panels.
 */
export const registerComplaintSseClient = (req, res) => {
  res.writeHead(200, {
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache, no-transform",
    Connection: "keep-alive",
    "X-Accel-Buffering": "no",
    "Access-Control-Allow-Origin": "*",
  });

  if (typeof res.flushHeaders === "function") {
    res.flushHeaders();
  }

  res.write(`: connected\n\n`);
  sseClients.add(res);

  const heartbeat = setInterval(() => {
    if (!res.writableEnded) {
      res.write(`: ping ${Date.now()}\n\n`);
    }
  }, 25000);
  if (typeof heartbeat.unref === "function") {
    heartbeat.unref();
  }

  req.on("close", () => {
    clearInterval(heartbeat);
    sseClients.delete(res);
  });
};

/**
 * Broadcasts a complaint change immediately to all connected SSE clients.
 */
export const emitComplaintUpdate = ({
  type = "updated",
  source = "system",
  complaint = null,
  complaintId = null,
} = {}) => {
  if (sseClients.size === 0) return;

  const cleanComplaint = complaint ? sanitizeComplaintForEvent(complaint) : null;
  const resolvedId =
    complaintId ||
    cleanComplaint?._id ||
    cleanComplaint?.id ||
    null;

  const message = `data: ${JSON.stringify({
    type,
    source,
    complaintId: resolvedId ? String(resolvedId) : null,
    complaint: cleanComplaint,
    timestamp: Date.now(),
  })}\n\n`;

  for (const client of sseClients) {
    if (client.writableEnded) {
      sseClients.delete(client);
      continue;
    }
    try {
      client.write(message);
    } catch {
      sseClients.delete(client);
    }
  }
};
