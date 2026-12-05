import express from "express";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import multer from "multer";
import Worker from "../models/Worker.js";
import Complaint from "../models/Complaint.js";
import { authMiddleware, adminMiddleware } from "../middleware/auth.js";
import { sendWorkerAssignmentEmail } from "../services/smsService.js";
import { verifyResolutionEvidence } from "../services/resolutionVerifier.js";
import { uploadBufferToCloudinary } from "./upload.js";
import {
  syncComplaintStatusAndEvidence,
  createComplaintStatusNotification,
  notifyCitizenResolvedEmail,
} from "../utils/resolutionHelpers.js";
import { emitComplaintUpdate } from "../utils/complaintEvents.js";
import { enrichComplaintPayload } from "../utils/timelineUtils.js";

const router = express.Router();
const JWT_SECRET = process.env.JWT_SECRET || "fallback_secret";
const memoryUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
});

const WORKER_ALLOWED_STATUSES = [
  "Pending",
  "Approved",
  "Assigned",
  "In Progress",
  "Resolved",
  "Rejected",
];

const isAssignedToWorker = (complaint, worker) => {
  const sameId =
    complaint.assignedWorker &&
    String(complaint.assignedWorker) === String(worker._id);
  const sameEmail =
    complaint.assignedWorkerEmail &&
    worker.email &&
    String(complaint.assignedWorkerEmail).trim().toLowerCase() ===
      String(worker.email).trim().toLowerCase();
  return Boolean(sameId || sameEmail);
};

// Middleware: Authenticate Field Worker via JWT
export const protectWorker = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({ message: "Unauthorized: Missing worker token" });
    }

    const token = authHeader.split(" ")[1];
    const decoded = jwt.verify(token, JWT_SECRET);
    if (!decoded || decoded.role !== "worker" || !decoded.workerId) {
      return res.status(401).json({ message: "Unauthorized: Invalid worker token" });
    }

    const worker = await Worker.findById(decoded.workerId);
    if (!worker) {
      return res.status(401).json({ message: "Unauthorized: Worker account not found" });
    }

    req.worker = worker;
    next();
  } catch (error) {
    return res.status(401).json({ message: "Unauthorized: Session expired or invalid token" });
  }
};

// Worker Auth: Login
router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;
    const cleanEmail = String(email || "").trim().toLowerCase();
    if (!cleanEmail || !password) {
      return res.status(400).json({ message: "Email and password are required" });
    }

    const worker = await Worker.findOne({ email: cleanEmail }).select("+password");
    if (!worker) {
      return res.status(401).json({ message: "Invalid email or password" });
    }

    if (!worker.password) {
      return res.status(401).json({
        message: "Password not configured for this worker account. Contact administrator.",
      });
    }

    const isMatch = await bcrypt.compare(String(password), worker.password);
    if (!isMatch) {
      return res.status(401).json({ message: "Invalid email or password" });
    }

    const token = jwt.sign(
      { workerId: worker._id, role: "worker", email: worker.email },
      JWT_SECRET,
      { expiresIn: "7d" }
    );

    const safeWorker = worker.toObject();
    delete safeWorker.password;

    res.json({
      message: "Worker login successful",
      token,
      worker: safeWorker,
    });
  } catch (error) {
    console.error("POST /api/workers/login error:", error);
    res.status(500).json({ message: "Login failed. Please try again." });
  }
});

// Worker Portal: Get logged-in worker profile & task stats
router.get("/me", protectWorker, async (req, res) => {
  try {
    const filter = {
      $or: [
        { assignedWorker: req.worker._id },
        ...(req.worker.email
          ? [{ assignedWorkerEmail: new RegExp(`^${req.worker.email}$`, "i") }]
          : []),
      ],
    };
    const assigned = await Complaint.find(filter).select("status");
    const stats = {
      totalAssigned: assigned.length,
      pendingCount: assigned.filter((c) => ["Pending", "Approved", "Assigned"].includes(c.status)).length,
      inProgressCount: assigned.filter((c) => c.status === "In Progress" || c.status === "IN_PROGRESS").length,
      resolvedCount: assigned.filter((c) => c.status === "Resolved" || c.status === "RESOLVED").length,
      rejectedCount: assigned.filter((c) => c.status === "Rejected").length,
    };

    res.json({ worker: req.worker, stats });
  } catch (error) {
    console.error("GET /api/workers/me error:", error);
    res.status(500).json({ message: error.message });
  }
});

// Worker Portal: Get complaints assigned to logged-in worker
router.get("/my-complaints", protectWorker, async (req, res) => {
  try {
    const filter = {
      $or: [
        { assignedWorker: req.worker._id },
        ...(req.worker.email
          ? [{ assignedWorkerEmail: new RegExp(`^${req.worker.email}$`, "i") }]
          : []),
      ],
    };
    const complaints = await Complaint.find(filter).sort({ createdAt: -1 });
    const enriched = complaints.map((c) => enrichComplaintPayload(c));
    res.json(enriched);
  } catch (error) {
    console.error("GET /api/workers/my-complaints error:", error);
    res.status(500).json({ message: error.message });
  }
});

// Worker Portal: Verify resolution evidence photo (same 4-layer check as Admin Panel)
router.post(
  "/complaints/:id/verify-resolution",
  protectWorker,
  memoryUpload.single("image"),
  async (req, res) => {
    try {
      const complaint = await Complaint.findById(req.params.id);
      if (!complaint) {
        return res.status(404).json({ message: "Complaint not found" });
      }
      if (!isAssignedToWorker(complaint, req.worker)) {
        return res.status(403).json({
          message: "Forbidden: You can only verify evidence for complaints assigned to you",
        });
      }
      if (!req.file?.buffer) {
        return res.status(400).json({ message: "No resolution evidence image provided" });
      }

      const verification = await verifyResolutionEvidence({
        complaint,
        afterBuffer: req.file.buffer,
      });

      if (!verification.verified) {
        return res.status(200).json({
          verified: false,
          verdict: verification.verdict,
          reason: verification.reason,
          summary: verification.summary,
          checks: verification.checks,
          metrics: verification.metrics,
          afterImageHash: verification.afterImageHash,
          afterImageFingerprint: verification.afterImageFingerprint,
          resolutionVerification: {
            verified: false,
            verdict: verification.verdict,
            reason: verification.reason,
            summary: verification.summary,
            checkedAt: new Date(),
          },
        });
      }

      const uploadRes = await uploadBufferToCloudinary(req.file.buffer);
      return res.status(200).json({
        verified: true,
        verdict: verification.verdict,
        reason: verification.reason,
        summary: verification.summary,
        checks: verification.checks,
        metrics: verification.metrics,
        afterImageUrl: uploadRes.secure_url,
        afterImageHash: verification.afterImageHash,
        afterImageFingerprint: verification.afterImageFingerprint,
        resolutionVerification: {
          verified: true,
          verdict: verification.verdict,
          reason: verification.reason,
          summary: verification.summary,
          checkedAt: new Date(),
        },
      });
    } catch (error) {
      console.error("POST /api/workers/complaints/:id/verify-resolution error:", error);
      res.status(500).json({
        message: "Failed to verify resolution evidence",
        error: error.message,
      });
    }
  }
);

// Worker Portal: Update complaint status & upload verified resolution evidence (synced to Admin & resolution emails)
router.patch("/complaints/:id/status", protectWorker, async (req, res) => {
  try {
    const complaint = await Complaint.findById(req.params.id);
    if (!complaint) {
      return res.status(404).json({ message: "Complaint not found" });
    }
    if (!isAssignedToWorker(complaint, req.worker)) {
      return res.status(403).json({
        message: "Forbidden: You can only update complaints assigned to you",
      });
    }

    const {
      status,
      remarks,
      afterImageUrl,
      afterImageHash,
      afterImageFingerprint,
      resolutionVerification,
    } = req.body;

    if (status && !WORKER_ALLOWED_STATUSES.includes(status)) {
      return res.status(400).json({
        message: `Invalid status. Allowed values: ${WORKER_ALLOWED_STATUSES.join(", ")}`,
      });
    }

    const syncResult = syncComplaintStatusAndEvidence(
      complaint,
      {
        status,
        afterImageUrl,
        afterImageHash,
        afterImageFingerprint,
        resolutionVerification,
      },
      "Worker"
    );

    if (syncResult.error) {
      return res.status(400).json({ message: syncResult.error });
    }

    const { oldStatus, nextStatus } = syncResult;
    const statusChanged = Boolean(nextStatus && nextStatus !== oldStatus);

    if (statusChanged || afterImageUrl || remarks) {
      complaint.timeline.push({
        status: nextStatus || complaint.status,
        updatedBy: `Worker: ${req.worker.name}`,
        remarks:
          remarks ||
          (afterImageUrl
            ? `Uploaded verified resolution evidence and updated status to ${nextStatus || complaint.status}`
            : `Worker updated status to ${nextStatus || complaint.status}`),
        timestamp: new Date(),
      });
    }

    await complaint.save();

    // Keep worker active/completed task counts accurate when resolving or reopening
    const wasResolved = oldStatus === "Resolved" || oldStatus === "RESOLVED";
    const isNowResolved = nextStatus === "Resolved" || nextStatus === "RESOLVED";
    if (!wasResolved && isNowResolved) {
      req.worker.activeTasksCount = Math.max(0, (req.worker.activeTasksCount || 0) - 1);
      req.worker.totalTasksCompleted = (req.worker.totalTasksCompleted || 0) + 1;
      await req.worker.save();
    } else if (wasResolved && nextStatus && !isNowResolved) {
      req.worker.activeTasksCount = (req.worker.activeTasksCount || 0) + 1;
      req.worker.totalTasksCompleted = Math.max(0, (req.worker.totalTasksCompleted || 0) - 1);
      await req.worker.save();
    }

    if (statusChanged) {
      await createComplaintStatusNotification(complaint, nextStatus);
      if (isNowResolved) {
        await notifyCitizenResolvedEmail(complaint);
      }
    }

    const enrichedComplaint = enrichComplaintPayload(complaint);

    emitComplaintUpdate({
      type: "updated",
      source: "worker",
      complaint: enrichedComplaint,
    });

    res.json({
      message: "Complaint updated successfully",
      complaint: enrichedComplaint,
      worker: req.worker,
    });
  } catch (error) {
    console.error("PATCH /api/workers/complaints/:id/status error:", error);
    res.status(500).json({ message: error.message });
  }
});

// 🚀 1. GET ALL WORKERS (Admin Only, filterable by department & city)
router.get("/", authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const { department, city, status } = req.query;
    const filter = {};

    if (department && department !== "all") {
      filter.department = department;
    }
    if (city && city !== "all") {
      filter.city = new RegExp(`^${city}$`, "i");
    }
    if (status && status !== "all") {
      filter.status = status;
    }

    const workers = await Worker.find(filter).sort({ createdAt: -1 });
    res.json(workers);
  } catch (error) {
    console.error("GET /api/workers error:", error);
    res.status(500).json({ message: error.message });
  }
});

// 🚀 2. CREATE A NEW WORKER (Admin Only)
router.post("/", authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const { name, phone, email, department, age, city, password } = req.body;

    if (!name || !email || !department || !age || !city) {
      return res.status(400).json({
        message: "All required fields must be filled: name, email, department, age, city",
      });
    }

    const cleanEmail = String(email).trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return res.status(400).json({
        message: "Please enter a valid email address for task assignment notifications",
      });
    }

    // Clean optional phone number (validate 10 digits only if provided)
    const rawPhoneDigits = String(phone || "").replace(/[^0-9]/g, "");
    let cleanPhone = "";
    if (rawPhoneDigits.length > 0) {
      cleanPhone = rawPhoneDigits.slice(-10);
      if (cleanPhone.length !== 10) {
        return res.status(400).json({
          message: "If providing a phone number, please enter a valid 10-digit mobile number",
        });
      }
    }

    // Check if worker with same email (or same phone when provided) already exists
    const dupeQuery = cleanPhone
      ? { $or: [{ email: cleanEmail }, { phone: cleanPhone }] }
      : { email: cleanEmail };
    const existing = await Worker.findOne(dupeQuery);
    if (existing) {
      return res.status(400).json({
        message: `A worker with that email${cleanPhone ? " or phone" : ""} already exists (${existing.name})`,
      });
    }

    const hashedPassword =
      password && String(password).trim()
        ? await bcrypt.hash(String(password).trim(), 10)
        : "";

    const worker = new Worker({
      name: name.trim(),
      phone: cleanPhone,
      email: cleanEmail,
      department,
      age: Number(age),
      city: city.trim(),
      status: "Active",
      ...(hashedPassword ? { password: hashedPassword } : {}),
    });

    await worker.save();
    res.status(201).json({
      message: "Worker registered successfully",
      worker,
    });
  } catch (error) {
    console.error("POST /api/workers error:", error);
    res.status(500).json({ message: error.message });
  }
});

// 🚀 3. UPDATE WORKER DETAILS (Admin Only — edit any worker field)
router.put("/:id", authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const worker = await Worker.findById(req.params.id);
    if (!worker) {
      return res.status(404).json({ message: "Worker not found" });
    }

    const { name, phone, email, department, age, city, status, activeTasksCount, password } = req.body;

    if (!name || !String(name).trim() || !email || !department || age === undefined || age === "" || !city || !String(city).trim()) {
      return res.status(400).json({
        message: "Required fields: name, email, department, age, city",
      });
    }

    const cleanEmail = String(email).trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return res.status(400).json({
        message: "Please enter a valid email address for task assignment notifications",
      });
    }

    const rawPhoneDigits = String(phone || "").replace(/[^0-9]/g, "");
    let cleanPhone = "";
    if (rawPhoneDigits.length > 0) {
      cleanPhone = rawPhoneDigits.slice(-10);
      if (cleanPhone.length !== 10) {
        return res.status(400).json({
          message: "If providing a phone number, please enter a valid 10-digit mobile number",
        });
      }
    }

    const allowedDepartments = [
      "Sanitation",
      "Water & Sewage",
      "Road & Infrastructure",
      "Electricity",
      "Roads & Potholes",
      "Solid Waste Management",
      "Street Lighting & Electrical",
      "Parks & Public Amenities",
      "General Municipal Department",
    ];
    if (!allowedDepartments.includes(department)) {
      return res.status(400).json({ message: "Invalid department value" });
    }

    const parsedAge = Number(age);
    if (!Number.isFinite(parsedAge) || parsedAge < 18 || parsedAge > 75) {
      return res.status(400).json({ message: "Age must be between 18 and 75" });
    }

    const allowedStatuses = ["Active", "Busy", "On-Leave"];
    const nextStatus = status && allowedStatuses.includes(status) ? status : worker.status;

    const dupeQuery = cleanPhone
      ? { _id: { $ne: worker._id }, $or: [{ email: cleanEmail }, { phone: cleanPhone }] }
      : { _id: { $ne: worker._id }, email: cleanEmail };
    const existing = await Worker.findOne(dupeQuery);
    if (existing) {
      return res.status(400).json({
        message: `Another worker with that email${cleanPhone ? " or phone" : ""} already exists (${existing.name})`,
      });
    }

    worker.name = String(name).trim();
    worker.phone = cleanPhone;
    worker.email = cleanEmail;
    worker.department = department;
    worker.age = parsedAge;
    worker.city = String(city).trim();
    worker.status = nextStatus;
    if (activeTasksCount !== undefined && activeTasksCount !== "" && Number.isFinite(Number(activeTasksCount))) {
      worker.activeTasksCount = Math.max(0, Number(activeTasksCount));
    }
    if (password && String(password).trim()) {
      worker.password = await bcrypt.hash(String(password).trim(), 10);
    }

    await worker.save();

    // Keep assigned complaint snapshots in sync with updated worker contact info
    await Complaint.updateMany(
      { assignedWorker: worker._id },
      {
        $set: {
          assignedWorkerName: worker.name,
          assignedWorkerPhone: worker.phone,
          assignedWorkerEmail: worker.email,
        },
      }
    );

    res.json({
      message: "Worker updated successfully",
      worker,
    });
  } catch (error) {
    console.error("PUT /api/workers/:id error:", error);
    res.status(500).json({ message: error.message });
  }
});

// 🚀 4. UPDATE WORKER STATUS (Admin Only)
router.patch("/:id/status", authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const { status } = req.body;
    if (!["Active", "Busy", "On-Leave"].includes(status)) {
      return res.status(400).json({ message: "Invalid status value" });
    }

    const worker = await Worker.findByIdAndUpdate(
      req.params.id,
      { status },
      { new: true }
    );

    if (!worker) {
      return res.status(404).json({ message: "Worker not found" });
    }

    res.json({ message: `Status updated to ${status}`, worker });
  } catch (error) {
    console.error("PATCH /api/workers/:id/status error:", error);
    res.status(500).json({ message: error.message });
  }
});

// 🚀 4. DELETE WORKER (Admin Only)
router.delete("/:id", authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const worker = await Worker.findByIdAndDelete(req.params.id);
    if (!worker) {
      return res.status(404).json({ message: "Worker not found" });
    }
    res.json({ message: "Worker deleted successfully" });
  } catch (error) {
    console.error("DELETE /api/workers/:id error:", error);
    res.status(500).json({ message: error.message });
  }
});

// 🚀 5. ASSIGN COMPLAINT TO WORKER & DISPATCH EMAIL (Admin Only)
router.post("/assign/:complaintId", authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const { complaintId } = req.params;
    const { workerId, workerEmail } = req.body;

    if (!workerId) {
      return res.status(400).json({ message: "Worker ID is required" });
    }

    const [worker, complaint] = await Promise.all([
      Worker.findById(workerId),
      Complaint.findById(complaintId),
    ]);

    if (!worker) {
      return res.status(404).json({ message: "Worker not found" });
    }
    if (!complaint) {
      return res.status(404).json({ message: "Complaint not found" });
    }

    const providedEmail = String(workerEmail || "").trim().toLowerCase();
    const targetEmail = providedEmail || String(worker.email || "").trim().toLowerCase();

    if (providedEmail && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(providedEmail) && providedEmail !== worker.email) {
      worker.email = providedEmail;
    }

    // Update Complaint and sync verification status
    complaint.status = "Assigned";
    if (!["Approved manually", "Verified"].includes(complaint.verificationStatus)) {
      complaint.verificationStatus = "Approved manually";
      complaint.spamStatus = "clean";
      complaint.flagReason = "";
    }
    complaint.assignedWorker = worker._id;
    complaint.assignedWorkerName = worker.name;
    complaint.assignedWorkerPhone = worker.phone;
    complaint.assignedWorkerEmail = targetEmail;
    complaint.assignedAt = new Date();

    complaint.timeline.push({
      status: "Assigned",
      updatedBy: req.user?.name || "Admin",
      remarks: `Assigned to ${worker.name} (${worker.department})${targetEmail ? ` - Email dispatched to ${targetEmail}` : ""}`,
      timestamp: new Date(),
    });

    await complaint.save();

    // Increment Worker's active tasks
    worker.activeTasksCount = (worker.activeTasksCount || 0) + 1;
    await worker.save();

    // Send assignment notification via Nodemailer
    const emailResult = await sendWorkerAssignmentEmail({
      workerName: worker.name,
      workerEmail: targetEmail,
      workerPhone: worker.phone,
      problemType: complaint.problemType || "Civic Issue",
      severity: complaint.severity || "Medium",
      location: complaint.location?.address || complaint.city || "See Portal",
      lat: complaint.location?.lat,
      lng: complaint.location?.lng,
      description: complaint.description || "",
      imageUrl: complaint.imageUrl || "",
      complaintId: complaint._id,
    });

    const enrichedComplaint = enrichComplaintPayload(complaint);

    emitComplaintUpdate({
      type: "assigned",
      source: "admin",
      complaint: enrichedComplaint,
    });

    res.json({
      message: `Task successfully assigned to ${worker.name}`,
      complaint: enrichedComplaint,
      worker,
      emailResult,
      smsResult: emailResult, // backwards-compatible field
    });
  } catch (error) {
    console.error("POST /api/workers/assign error:", error);
    res.status(500).json({ message: error.message });
  }
});

export default router;
