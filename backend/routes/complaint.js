import express from "express";
import Complaint from "../models/Complaint.js";
import Notification from "../models/Notification.js";
import admin from "../config/firebaseAdmin.js";
import { authMiddleware, adminMiddleware } from "../middleware/auth.js";
import sendEmail from "../utils/sendEmail.js";
import { supportedLanguages } from "../data/authorityData.js";

const router = express.Router();

const CATEGORY_KEYS = ["potholes", "garbage", "streetlights", "water", "drainage", "public"];

const classifyCategory = (problemType = "") => {
  const lower = String(problemType).toLowerCase();
  if (
    lower.includes("pothole") ||
    lower.includes("road") ||
    lower.includes("asphalt") ||
    lower.includes("manhole") ||
    lower.includes("pavement")
  ) {
    return "potholes";
  }
  if (
    lower.includes("garbage") ||
    lower.includes("waste") ||
    lower.includes("trash") ||
    lower.includes("sanitation") ||
    lower.includes("litter") ||
    lower.includes("dump")
  ) {
    return "garbage";
  }
  if (
    lower.includes("streetlight") ||
    lower.includes("light") ||
    lower.includes("lamp") ||
    lower.includes("pole") ||
    lower.includes("electric")
  ) {
    return "streetlights";
  }
  if (
    lower.includes("water") ||
    lower.includes("pipe") ||
    lower.includes("leak") ||
    lower.includes("supply")
  ) {
    return "water";
  }
  if (
    lower.includes("drain") ||
    lower.includes("sewer") ||
    lower.includes("gutter") ||
    lower.includes("flood") ||
    lower.includes("overflow")
  ) {
    return "drainage";
  }
  return "public";
};

const getFirstResponseTimestamp = (complaint) => {
  const createdTime = complaint.createdAt ? new Date(complaint.createdAt).getTime() : NaN;
  if (!Number.isFinite(createdTime)) return null;

  if (complaint.assignedAt) {
    const assignedTime = new Date(complaint.assignedAt).getTime();
    if (Number.isFinite(assignedTime) && assignedTime >= createdTime) {
      return assignedTime;
    }
  }

  if (Array.isArray(complaint.timeline) && complaint.timeline.length > 1) {
    const initialStatus = complaint.timeline[0]?.status;
    const responseEntry = complaint.timeline.slice(1).find(
      (entry) =>
        entry?.timestamp &&
        (entry.updatedBy !== "System" || entry.status !== initialStatus)
    );
    if (responseEntry) {
      const entryTime = new Date(responseEntry.timestamp).getTime();
      if (Number.isFinite(entryTime) && entryTime >= createdTime) {
        return entryTime;
      }
    }
  }

  if (complaint.status === "Resolved" && complaint.resolvedAt) {
    const resolvedTime = new Date(complaint.resolvedAt).getTime();
    if (Number.isFinite(resolvedTime) && resolvedTime >= createdTime) {
      return resolvedTime;
    }
  }

  return null;
};

// 🚀 GET PUBLIC PLATFORM STATS (Aggregated live numbers for Home Page)
router.get("/stats", async (req, res) => {
  try {
    const complaints = await Complaint.find(
      {},
      "status problemType area city district authorityBody userId userEmail createdAt assignedAt resolvedAt timeline"
    ).lean();

    const totalComplaints = complaints.length;
    let resolvedComplaints = 0;
    let inProgressComplaints = 0;
    let pendingComplaints = 0;

    const areaSet = new Set();
    const reporterSet = new Set();
    const monthlyReporterSet = new Set();
    const thirtyDaysAgo = Date.now() - 30 * 24 * 60 * 60 * 1000;

    let responseHoursSum = 0;
    let respondedCount = 0;

    const categories = Object.fromEntries(
      CATEGORY_KEYS.map((key) => [key, { total: 0, resolved: 0 }])
    );

    for (const c of complaints) {
      const isResolved = c.status === "Resolved";
      if (isResolved) {
        resolvedComplaints += 1;
      } else if (
        c.status === "In Progress" ||
        c.status === "IN_PROGRESS" ||
        c.status === "Assigned"
      ) {
        inProgressComplaints += 1;
      } else {
        pendingComplaints += 1;
      }

      const areaKey = (c.area || c.city || c.authorityBody || c.district || "")
        .trim()
        .toLowerCase();
      if (areaKey) areaSet.add(areaKey);

      const reporterKey = (c.userEmail || c.userId || "").trim().toLowerCase();
      if (reporterKey && reporterKey !== "anonymous") {
        reporterSet.add(reporterKey);
        const createdMs = c.createdAt ? new Date(c.createdAt).getTime() : 0;
        if (createdMs >= thirtyDaysAgo) {
          monthlyReporterSet.add(reporterKey);
        }
      }

      const categoryKey = classifyCategory(c.problemType);
      categories[categoryKey].total += 1;
      if (isResolved) {
        categories[categoryKey].resolved += 1;
      }

      const respTs = getFirstResponseTimestamp(c);
      if (respTs !== null) {
        const createdMs = new Date(c.createdAt).getTime();
        responseHoursSum += (respTs - createdMs) / 3600000;
        respondedCount += 1;
      }
    }

    // Best-effort registered users count from Firebase Auth / Firestore with a short timeout
    let registeredUsersCount = 0;
    try {
      if (admin.apps?.length) {
        const userCountPromise = (async () => {
          try {
            const listRes = await admin.auth().listUsers(1000);
            return listRes.users.length;
          } catch {
            const snap = await admin.firestore().collection("users").get();
            return snap.size;
          }
        })();
        registeredUsersCount = await Promise.race([
          userCountPromise,
          new Promise((resolve) => setTimeout(() => resolve(0), 2000)),
        ]);
      }
    } catch {
      registeredUsersCount = 0;
    }

    const resolutionRate =
      totalComplaints > 0
        ? Number(((resolvedComplaints / totalComplaints) * 100).toFixed(1))
        : 0;

    const avgResponseHours =
      respondedCount > 0
        ? Number((responseHoursSum / respondedCount).toFixed(1))
        : null;

    res.json({
      totalComplaints,
      resolvedComplaints,
      inProgressComplaints,
      pendingComplaints,
      resolutionRate,
      areasCovered: areaSet.size,
      avgResponseHours,
      respondedCount,
      languagesCount: supportedLanguages.length,
      activeCitizens: Math.max(registeredUsersCount, reporterSet.size),
      monthlyCitizens: monthlyReporterSet.size,
      categories,
    });
  } catch (error) {
    console.error("GET STATS ERROR:", error);
    res.status(500).json({ message: error.message });
  }
});


// 🚀 GET ALL COMPLAINTS
router.get("/", async (req, res) => {
  try {
    const complaints = await Complaint.find().sort({ createdAt: -1 });

    const mapped = complaints.map(c => {
      const doc = c.toJSON();
      return {
        ...doc,
        locationAddress: doc.location?.address || '',
        id: doc._id,
      };
    });

    res.json(mapped);
  } catch (error) {
    console.error("GET ALL ERROR:", error);
    res.status(500).json({ message: error.message });
  }
});


// 🚀 GET USER COMPLAINTS
router.get("/user/:userId", async (req, res) => {
  try {
    const complaints = await Complaint.find({
      $or: [
        { userId: req.params.userId },
        { resolvedByUserId: req.params.userId }
      ]
    }).sort({ createdAt: -1 });

    const mapped = complaints.map(c => {
      const doc = c.toJSON();
      return {
        ...doc,
        locationAddress: doc.location?.address || '',
        id: doc._id,
      };
    });

    res.json(mapped);
  } catch (error) {
    console.error("GET USER ERROR:", error);
    res.status(500).json({ message: error.message });
  }
});


// 🚀 GET BY ID
router.get("/:id", async (req, res) => {
  try {
    const complaint = await Complaint.findById(req.params.id);

    if (!complaint) {
      return res.status(404).json({ message: "Not found" });
    }

    const doc = complaint.toJSON();

    res.json({
      ...doc,
      locationAddress: doc.location?.address || '',
      id: doc._id,
    });
  } catch (error) {
    console.error("GET BY ID ERROR:", error);
    res.status(500).json({ message: error.message });
  }
});


// 🚀 CREATE COMPLAINT (with Rate Limiting, Image Validation, Location Verification)
router.post("/", async (req, res) => {
  try {
    console.log("🔍 BODY:", req.body);
    console.log("🔍 USER:", req.user);

    const {
      imageUrl,
      imageHash,
      imageFingerprint,
      problemType,
      severity,
      description,
      hindiDescription,
      formalLetter,
      userId,
      userName,
      userEmail,
      location,
      department,
      imageValidation,
      categoryMatch,
      userLocation, // user's actual GPS position
      state,
      district,
      city,
      area,
      authorityType,
      authorityBody,
      locationSource,
      embedding, // AI-generated vector for duplicate detection
    } = req.body;

    // ✅ SAFE USER & TOKEN IDENTIFICATION
    let effectiveEmail = (userEmail || "").trim().toLowerCase();
    let effectiveUid = (userId || "").trim();

    if ((!effectiveEmail || !effectiveUid) && req.headers.authorization?.startsWith("Bearer ")) {
      try {
        const token = req.headers.authorization.split("Bearer ")[1];
        const decoded = await admin.auth().verifyIdToken(token);
        if (!effectiveEmail && decoded.email) effectiveEmail = decoded.email.trim().toLowerCase();
        if (!effectiveUid && decoded.uid) effectiveUid = decoded.uid;
      } catch (authErr) {
        console.warn("⚠️ Complaint auth token check warning:", authErr.message);
      }
    }

    const safeUserId = effectiveUid || req.user?.uid || "anonymous";
    const safeUserName = userName || req.user?.name || "Anonymous";
    const safeUserEmail = effectiveEmail || req.user?.email || "";

    // ✅ DUPLICATE IMAGE CHECK FOR SAME USER
    const userFilters = [];
    if (safeUserEmail) {
      userFilters.push({ userEmail: { $regex: new RegExp(`^${safeUserEmail}$`, "i") } });
    }
    if (safeUserId && safeUserId !== "anonymous") {
      userFilters.push({ userId: safeUserId });
    }

    if (userFilters.length > 0) {
      const matchCriteria = [];
      if (imageHash) matchCriteria.push({ imageHash });
      if (imageFingerprint) matchCriteria.push({ imageFingerprint });
      if (imageUrl) matchCriteria.push({ imageUrl });

      if (matchCriteria.length > 0) {
        const existingSameImage = await Complaint.findOne({
          $and: [
            { $or: userFilters },
            { $or: matchCriteria },
          ],
        });

        if (existingSameImage) {
          console.log(`🚫 DUPLICATE COMPLAINT BLOCKED for user ${safeUserEmail || safeUserId}! Existing: ${existingSameImage._id}`);
          return res.status(409).json({
            message: "You have already submitted a complaint with this exact image. Duplicate submissions are not allowed.",
            duplicateImage: true,
            existingComplaintId: existingSameImage._id,
            problemType: existingSameImage.problemType,
          });
        }
      }
    }

    // ✅ VALIDATION
    if (!problemType || !description) {
      return res.status(400).json({
        message: "problemType and description are required"
      });
    }

    // ✅ RATE LIMITING — Max 5 complaints per day per user
    if (safeUserId !== "anonymous") {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      
      const todayCount = await Complaint.countDocuments({
        userId: safeUserId,
        createdAt: { $gte: today }
      });

      if (todayCount >= 5) {
        return res.status(429).json({
          message: "Rate limit exceeded. You can submit a maximum of 5 complaints per day.",
          dailyLimit: 5,
          currentCount: todayCount,
        });
      }
    }

    // ✅ LOCATION HANDLING
    let locationData;
    if (location && location.lat && location.lng) {
      locationData = {
        lat: location.lat,
        lng: location.lng,
        address: location.address || '',
      };
    } else {
      locationData = {
        lat: 28.6139,
        lng: 77.2090,
        address: '',
      };
    }

    // ✅ LOCATION VERIFICATION — Compare user GPS vs complaint location
    let locationVerified = false;
    let locationDistance = 0;
    
    if (userLocation && userLocation.lat && userLocation.lng && locationData.lat && locationData.lng) {
      // Haversine formula for distance in km
      const R = 6371; // Earth's radius in km
      const dLat = (locationData.lat - userLocation.lat) * Math.PI / 180;
      const dLng = (locationData.lng - userLocation.lng) * Math.PI / 180;
      const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
                Math.cos(userLocation.lat * Math.PI / 180) * Math.cos(locationData.lat * Math.PI / 180) *
                Math.sin(dLng/2) * Math.sin(dLng/2);
      const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
      locationDistance = R * c;
      
      // Verified if within 50km radius
      locationVerified = locationDistance <= 50;
    }

    // ✅ DETERMINE SPAM STATUS BASED ON AI VALIDATION
    let spamStatus = "clean";
    let flagReason = "";
    
    if (imageValidation && !imageValidation.isValid) {
      spamStatus = "flagged";
      flagReason = `Invalid image: ${imageValidation.reason || imageValidation.detectedContent}`;
    } else if (categoryMatch && !categoryMatch.matches) {
      spamStatus = "flagged";
      flagReason = `Category mismatch: Image shows "${categoryMatch.imageCategory}" but user selected "${categoryMatch.selectedCategory}"`;
    } else if (!locationVerified && locationDistance > 50) {
      spamStatus = "flagged";
      flagReason = `User is ${Math.round(locationDistance)}km away from complaint location`;
    }

    // ✅ CREATE OBJECT
    const complaint = new Complaint({
      imageUrl: imageUrl || "",
      imageHash: imageHash || "",
      imageFingerprint: imageFingerprint || "",
      problemType,
      severity: severity || "medium",
      description,
      hindiDescription,
      formalLetter,
      userId: safeUserId,
      userName: safeUserName,
      userEmail: safeUserEmail,
      department: department || "General Municipal Department",
      location: locationData,
      state: state || "",
      district: district || "",
      city: city || "",
      area: area || "",
      authorityType: authorityType || "municipal_corporation",
      authorityBody: authorityBody || "",
      locationSource: locationSource || "",
      imageValidation: imageValidation || {},
      categoryMatch: categoryMatch || {},
      locationVerified,
      locationDistance: Math.round(locationDistance * 100) / 100,
      spamStatus,
      flagReason,
      verificationStatus: spamStatus === "flagged" ? "Suspicious" : "Pending",
      // Store the embedding if provided (from duplicate check step)
      ...(embedding && embedding.length > 0 ? { embedding } : {}),
    });

    // ✅ SAVE
    const saved = await complaint.save();

    const doc = saved.toJSON();

    // Respond immediately to the client so submission is instant and never hangs on SMTP
    res.status(201).json({
      ...doc,
      locationAddress: doc.location?.address || '',
      id: doc._id,
    });

    // 🚀 Background notification emails (non-blocking, never delays client response)
    (async () => {
      try {
        const rawId = String(doc._id);
        const namePart = safeUserName.split(' ')[0].split('@')[0].toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4) || 'USER';
        const idPart = rawId.slice(-4).toUpperCase();
        const shortId = `#${namePart}-${idPart}`;

        // 1. Send to User (if email is provided)
        const submitterEmail = userEmail || req.user?.email;
        if (submitterEmail && process.env.EMAIL_USER && process.env.EMAIL_PASS) {
          sendEmail(
            submitterEmail,
            'Complaint Submitted Successfully - Smart Civic Reporter',
            `<h3>Hello ${safeUserName},</h3>
            <p>Thank you for submitting a complaint. We have received your report regarding <b>"${problemType}"</b>.</p>
            <p>Your Complaint ID is: <b>${shortId}</b></p>
            <p>We will keep you updated on its progress.</p>`
          ).catch(e => console.warn("User notification email failed (non-critical):", e.message));
        }

        // 2. Send to Admin
        const adminEmail = process.env.EMAIL_USER || 'dnimbalkar340@gmail.com';
        if (adminEmail && process.env.EMAIL_PASS) {
          sendEmail(
            adminEmail,
            'New Complaint Received - Admin Panel',
            `<h3>New Complaint Alert</h3>
            <p>A new complaint has been filed by <b>${safeUserName}</b>.</p>
            <p><b>Type:</b> ${problemType}</p>
            <p><b>Severity:</b> ${severity || 'medium'}</p>
            <p><b>Complaint ID:</b> ${shortId}</p>
            <p>Please log in to the admin panel to review the details.</p>`
          ).catch(e => console.warn("Admin notification email failed (non-critical):", e.message));
        }
      } catch (emailErr) {
        console.warn("Background email notification error (non-critical):", emailErr.message);
      }
    })();

  } catch (error) {
    console.error("❌ CREATE ERROR:", error);
    res.status(500).json({
      message: error.message || "Server error"
    });
  }
});


// 🚀 UPVOTE
router.patch("/:id/upvote", authMiddleware, async (req, res) => {
  try {
    const complaint = await Complaint.findById(req.params.id);
    if (!complaint) return res.status(404).json({ message: "Not found" });

    const userId = req.user.uid;
    const hasUpvoted = complaint.upvotedBy.includes(userId);

    if (hasUpvoted) {
      complaint.upvotedBy = complaint.upvotedBy.filter(id => id !== userId);
      complaint.upvotes = Math.max(0, complaint.upvotes - 1);
    } else {
      complaint.upvotedBy.push(userId);
      complaint.upvotes += 1;
    }

    const updated = await complaint.save();
    const doc = updated.toJSON();

    res.json({
      ...doc,
      locationAddress: doc.location?.address || '',
      id: doc._id,
    });
  } catch (error) {
    console.error("UPVOTE ERROR:", error);
    res.status(500).json({ message: error.message });
  }
});

// 🚀 UPDATE
router.patch("/:id", authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const complaint = await Complaint.findById(req.params.id);
    if (!complaint) return res.status(404).json({ message: "Not found" });

    const oldStatus = complaint.status;
    const { status, verificationStatus, adminRemarks, afterImageUrl, spamStatus, flagReason } = req.body;

    if (status) complaint.status = status;
    if (verificationStatus) complaint.verificationStatus = verificationStatus;
    if (afterImageUrl !== undefined) complaint.afterImageUrl = afterImageUrl;
    if (spamStatus) complaint.spamStatus = spamStatus;
    if (flagReason !== undefined) complaint.flagReason = flagReason;

    if (status && status !== oldStatus) {
      complaint.timeline.push({
        status,
        updatedBy: req.user?.name || "Admin",
        remarks: adminRemarks || `Status updated to ${status}`,
        timestamp: new Date()
      });

      if (complaint.userId) {
        await Notification.create({
          userId: complaint.userId,
          message: `Your complaint "${complaint.problemType}" is now ${status}.`,
          type: 'status_update',
          complaintId: complaint._id
        });
      }

      // SEND EMAIL NOTIFICATION IF RESOLVED
      if (status === "Resolved" && complaint.userEmail) {
        try {
          const emailHtml = `
            <!DOCTYPE html>
            <html>
            <head>
              <meta charset="UTF-8">
              <meta name="viewport" content="width=device-width, initial-scale=1.0">
              <title>Complaint Resolved</title>
            </head>
            <body style="margin: 0; padding: 0; font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; background-color: #f5f5f5;">
              <table role="presentation" style="width: 100%; border-collapse: collapse;">
                <tr>
                  <td align="center" style="padding: 40px 0;">
                    <table role="presentation" style="width: 600px; border-collapse: collapse; background-color: #ffffff; border-radius: 12px; box-shadow: 0 4px 6px rgba(0,0,0,0.1);">
                      <!-- Header -->
                      <tr>
                        <td style="padding: 30px 40px; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); border-radius: 12px 12px 0 0; text-align: center;">
                          <h1 style="color: #ffffff; margin: 0; font-size: 28px; font-weight: 600;">✅ Complaint Resolved</h1>
                        </td>
                      </tr>
                      
                      <!-- Body -->
                      <tr>
                        <td style="padding: 40px;">
                          <p style="color: #333; font-size: 16px; line-height: 1.6; margin-bottom: 20px;">
                            Dear <strong>${complaint.userName}</strong>,
                          </p>
                          
                          <p style="color: #555; font-size: 15px; line-height: 1.6; margin-bottom: 25px;">
                            We are pleased to inform you that your complaint has been successfully <strong style="color: #22c55e;">RESOLVED</strong>.
                          </p>
                          
                          <!-- Complaint Details Box -->
                          <table role="presentation" style="width: 100%; background-color: #f8fafc; border-radius: 8px; margin: 25px 0;">
                            <tr>
                              <td style="padding: 25px;">
                                <h3 style="color: #1e293b; margin: 0 0 15px 0; font-size: 18px; border-bottom: 2px solid #e2e8f0; padding-bottom: 10px;">Complaint Details</h3>
                                
                                <table role="presentation" style="width: 100%;">
                                  <tr>
                                    <td style="padding: 8px 0; color: #64748b; font-size: 14px; width: 120px;">Issue Type:</td>
                                    <td style="padding: 8px 0; color: #1e293b; font-size: 14px; font-weight: 600;">${complaint.problemType}</td>
                                  </tr>
                                  <tr>
                                    <td style="padding: 8px 0; color: #64748b; font-size: 14px;">Location:</td>
                                    <td style="padding: 8px 0; color: #1e293b; font-size: 14px;">${complaint.location?.address || 'Not specified'}</td>
                                  </tr>
                                  <tr>
                                    <td style="padding: 8px 0; color: #64748b; font-size: 14px;">Submitted:</td>
                                    <td style="padding: 8px 0; color: #1e293b; font-size: 14px;">${new Date(complaint.createdAt).toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</td>
                                  </tr>
                                  <tr>
                                    <td style="padding: 8px 0; color: #64748b; font-size: 14px;">Resolved:</td>
                                    <td style="padding: 8px 0; color: #22c55e; font-size: 14px; font-weight: 600;">${new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</td>
                                  </tr>
                                </table>
                              </td>
                            </tr>
                          </table>
                          
                          ${complaint.afterImageUrl ? `
                          <!-- Resolution Evidence -->
                          <table role="presentation" style="width: 100%; margin: 25px 0;">
                            <tr>
                              <td style="padding: 0;">
                                <h3 style="color: #1e293b; margin: 0 0 15px 0; font-size: 16px;">📸 Resolution Evidence</h3>
                                <table role="presentation" style="width: 100%;">
                                  <tr>
                                    ${complaint.imageUrl ? `
                                    <td style="width: 48%; vertical-align: top; padding-right: 2%;">
                                      <p style="color: #64748b; font-size: 12px; font-weight: 600; margin: 0 0 8px 0; text-transform: uppercase;">Before (Reported)</p>
                                      <img src="${complaint.imageUrl}" alt="Before" style="width: 100%; max-height: 200px; object-fit: cover; border-radius: 8px; border: 1px solid #e2e8f0;" />
                                    </td>
                                    ` : ''}
                                    <td style="width: ${complaint.imageUrl ? '48%' : '100%'}; vertical-align: top; ${complaint.imageUrl ? 'padding-left: 2%;' : ''}">
                                      <p style="color: #22c55e; font-size: 12px; font-weight: 600; margin: 0 0 8px 0; text-transform: uppercase;">✅ After (Resolved)</p>
                                      <img src="${complaint.afterImageUrl}" alt="After" style="width: 100%; max-height: 200px; object-fit: cover; border-radius: 8px; border: 2px solid #22c55e;" />
                                    </td>
                                  </tr>
                                </table>
                              </td>
                            </tr>
                          </table>
                          ` : (complaint.imageUrl ? `
                          <!-- Original Complaint Image -->
                          <table role="presentation" style="width: 100%; margin: 25px 0;">
                            <tr>
                              <td style="padding: 0;">
                                <p style="color: #64748b; font-size: 12px; font-weight: 600; margin: 0 0 8px 0; text-transform: uppercase;">Reported Issue</p>
                                <img src="${complaint.imageUrl}" alt="Issue" style="width: 100%; max-height: 250px; object-fit: cover; border-radius: 8px; border: 1px solid #e2e8f0;" />
                              </td>
                            </tr>
                          </table>
                          ` : '')}

                          <p style="color: #555; font-size: 15px; line-height: 1.6; margin: 25px 0;">
                            Thank you for bringing this issue to our attention. Your active participation helps us build a better community for everyone.
                          </p>
                          
                          <p style="color: #555; font-size: 15px; line-height: 1.6; margin: 25px 0;">
                            If you have any further concerns, please don't hesitate to reach out.
                          </p>
                        </td>
                      </tr>
                      
                      <!-- Footer -->
                      <tr>
                        <td style="padding: 30px 40px; background-color: #f8fafc; border-radius: 0 0 12px 12px; text-align: center; border-top: 1px solid #e2e8f0;">
                          <p style="color: #64748b; font-size: 14px; margin: 0 0 10px 0;">Best regards,</p>
                          <p style="color: #1e293b; font-size: 16px; font-weight: 600; margin: 0;">Civic Reporter Support Team</p>
                          <p style="color: #94a3b8; font-size: 12px; margin: 20px 0 0 0;">This is an automated notification. Please do not reply to this email.</p>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>
            </body>
            </html>
          `;
          await sendEmail(
            complaint.userEmail,
            "✅ Complaint Resolved Successfully - Civic Reporter",
            emailHtml,
            {
              type: 'resolved',
              name: complaint.userName,
              complaintId: complaint._id,
              problemType: complaint.problemType,
              location: complaint.location?.address || 'Not specified',
              submittedDate: new Date(complaint.createdAt).toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }),
              status: 'Resolved',
              beforeImage: complaint.imageUrl || '',
              afterImage: complaint.afterImageUrl || '',
            }
          );
          console.log(`✅ Resolution email sent to ${complaint.userEmail}`);
        } catch (emailError) {
          console.error("❌ Failed to send resolution email:", emailError.message);
          // Don't throw - let the update continue even if email fails
        }
      }
    }

    const updated = await complaint.save();
    const doc = updated.toJSON();

    res.json({
      ...doc,
      locationAddress: doc.location?.address || '',
      id: doc._id,
    });

  } catch (error) {
    console.error("UPDATE ERROR:", error);
    res.status(500).json({ message: error.message });
  }
});


// 🚀 UPDATE COMPLAINT BY USER
router.patch("/:id/edit-complaint", authMiddleware, async (req, res) => {
  try {
    const complaint = await Complaint.findById(req.params.id);
    if (!complaint) return res.status(404).json({ message: "Not found" });

    // Ensure the user owns the complaint (match by uid or verified email)
    const reqEmail = (req.user.email || "").toLowerCase().trim();
    const complaintEmail = (complaint.userEmail || "").toLowerCase().trim();
    const isOwner =
      (complaint.userId && complaint.userId === req.user.uid) ||
      (reqEmail && complaintEmail && reqEmail === complaintEmail);

    if (!isOwner && req.user.role !== "admin") {
      return res.status(403).json({ message: "Not authorized to edit this complaint" });
    }

    const {
      problemType,
      description,
      severity,
      department,
      authorityType,
      authorityBody,
      location,
      locationAddress,
      state,
      district,
      city,
      area,
      userName,
      formalLetter,
      translatedLetter,
      translatedLanguage,
    } = req.body;

    if (problemType !== undefined) {
      const trimmedProblemType = String(problemType).trim();
      if (!trimmedProblemType) {
        return res.status(400).json({ message: "Problem type cannot be empty" });
      }
      complaint.problemType = trimmedProblemType;
    }

    if (description !== undefined) {
      const trimmedDescription = String(description).trim();
      if (!trimmedDescription) {
        return res.status(400).json({ message: "Description cannot be empty" });
      }
      complaint.description = trimmedDescription;
    }

    if (severity !== undefined) {
      const sevMap = { low: "Low", medium: "Medium", high: "High" };
      const normalizedSeverity = sevMap[String(severity).trim().toLowerCase()];
      if (normalizedSeverity) {
        complaint.severity = normalizedSeverity;
        complaint.priority = normalizedSeverity === "High" ? 30 : normalizedSeverity === "Low" ? 10 : 20;
      }
    }

    if (department !== undefined) {
      complaint.department = String(department).trim() || "General Municipal Department";
    }

    if (authorityType !== undefined) {
      const allowedAuthorityTypes = ["gram_panchayat", "municipal_council", "municipal_corporation"];
      if (allowedAuthorityTypes.includes(authorityType)) {
        complaint.authorityType = authorityType;
      }
    }

    if (authorityBody !== undefined) {
      complaint.authorityBody = String(authorityBody).trim();
    }

    if (userName !== undefined) {
      const trimmedUserName = String(userName).trim();
      if (trimmedUserName) {
        complaint.userName = trimmedUserName;
      }
    }

    if (location !== undefined || locationAddress !== undefined) {
      const nextLocation = {
        lat: complaint.location?.lat,
        lng: complaint.location?.lng,
        address: complaint.location?.address || "",
      };

      if (location && typeof location === "object") {
        if (location.lat !== undefined && location.lat !== "" && Number.isFinite(Number(location.lat))) {
          nextLocation.lat = Number(location.lat);
        }
        if (location.lng !== undefined && location.lng !== "" && Number.isFinite(Number(location.lng))) {
          nextLocation.lng = Number(location.lng);
        }
        if (location.address !== undefined) {
          nextLocation.address = String(location.address).trim();
        }
      }

      if (locationAddress !== undefined) {
        nextLocation.address = String(locationAddress).trim();
      }

      complaint.location = nextLocation;
    }

    if (state !== undefined) complaint.state = String(state).trim();
    if (district !== undefined) complaint.district = String(district).trim();
    if (city !== undefined) complaint.city = String(city).trim();
    if (area !== undefined) complaint.area = String(area).trim();
    if (formalLetter !== undefined) complaint.formalLetter = String(formalLetter);
    if (translatedLetter !== undefined) complaint.translatedLetter = String(translatedLetter);
    if (translatedLanguage !== undefined) complaint.translatedLanguage = String(translatedLanguage).trim();

    // Record edit in timeline
    complaint.timeline.push({
      status: complaint.status,
      updatedBy: req.user.name || complaint.userName || "User",
      remarks: "User edited complaint details.",
      timestamp: new Date()
    });

    const updated = await complaint.save();
    const doc = updated.toJSON();
    res.json({
      ...doc,
      locationAddress: doc.location?.address || '',
      id: doc._id,
    });
  } catch (error) {
    console.error("EDIT COMPLAINT ERROR:", error);
    res.status(500).json({ message: error.message });
  }
});
router.patch("/:id/add-issue", authMiddleware, async (req, res) => {
  try {
    const complaint = await Complaint.findById(req.params.id);
    if (!complaint) return res.status(404).json({ message: "Not found" });
    
    // Ensure the user owns the complaint
    if (complaint.userId !== req.user.uid) {
      return res.status(403).json({ message: "Not authorized to edit this complaint" });
    }

    const { newIssue, newImageUrl } = req.body;
    if (!newIssue) {
      return res.status(400).json({ message: "Issue description is required" });
    }

    complaint.additionalIssues.push({
      description: newIssue,
      imageUrl: newImageUrl || "",
      addedAt: new Date()
    });

    // Also add to timeline so it shows up in history
    complaint.timeline.push({
      status: complaint.status,
      updatedBy: req.user.name || "User",
      remarks: "User added additional issue/update: " + newIssue,
      timestamp: new Date()
    });

    const updated = await complaint.save();
    res.json(updated);
  } catch (error) {
    console.error("ADD ISSUE ERROR:", error);
    res.status(500).json({ message: error.message });
  }
});

// dYs? CITIZEN RESOLUTION (Community Hero)
router.post("/:id/citizen-resolve", authMiddleware, async (req, res) => {
  try {
    const complaint = await Complaint.findById(req.params.id);
    if (!complaint) return res.status(404).json({ message: "Not found" });
    
    // Check if already resolved
    if (complaint.status === "Resolved" || complaint.status === "RESOLVED") {
      return res.status(400).json({ message: "Issue is already marked as resolved." });
    }

    const { proofImageUrl, remarks } = req.body;
    if (!proofImageUrl) {
      return res.status(400).json({ message: "Proof image is required to claim resolution." });
    }

    complaint.status = "Resolved";
    complaint.afterImageUrl = proofImageUrl;
    complaint.resolvedAt = new Date();
    complaint.resolvedByType = "Citizen";
    complaint.resolvedByUserId = req.user.uid;
    complaint.resolvedByUserName = req.user.name || "A Community Hero";
    complaint.resolutionRemarks = remarks || "";

    // Add to timeline
    complaint.timeline.push({
      status: "Resolved",
      updatedBy: req.user.name || "Community Hero",
      remarks: `Issue resolved by a community member! ${remarks}`,
      timestamp: new Date()
    });

    const updated = await complaint.save();
    res.json(updated);
  } catch (error) {
    console.error("CITIZEN RESOLVE ERROR:", error);
    res.status(500).json({ message: error.message });
  }
});

// 🚀 MANUAL EMAIL TRIGGER (Admin only)
router.post("/:id/send-email", authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const complaint = await Complaint.findById(req.params.id);
    if (!complaint) return res.status(404).json({ message: "Complaint not found" });

    const { emailType = 'status_update', customMessage = '', targetEmail } = req.body;
    
    const emailToSend = targetEmail || complaint.userEmail;

    if (!emailToSend) {
      return res.status(400).json({ message: "No user email associated with this complaint" });
    }

    // Different email templates based on type
    let subject, emailHtml;

    if (emailType === 'resolved') {
      subject = "✅ Complaint Resolved - Civic Reporter";
      emailHtml = `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="UTF-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <title>Complaint Resolved</title>
        </head>
        <body style="margin: 0; padding: 0; font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; background-color: #f5f5f5;">
          <table role="presentation" style="width: 100%; border-collapse: collapse;">
            <tr>
              <td align="center" style="padding: 40px 0;">
                <table role="presentation" style="width: 600px; border-collapse: collapse; background-color: #ffffff; border-radius: 12px; box-shadow: 0 4px 6px rgba(0,0,0,0.1);">
                  <tr>
                    <td style="padding: 30px 40px; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); border-radius: 12px 12px 0 0; text-align: center;">
                      <h1 style="color: #ffffff; margin: 0; font-size: 28px; font-weight: 600;">✅ Complaint Resolved</h1>
                    </td>
                  </tr>
                  <tr>
                    <td style="padding: 40px;">
                      <p style="color: #333; font-size: 16px; line-height: 1.6; margin-bottom: 20px;">Dear <strong>${complaint.userName}</strong>,</p>
                      <p style="color: #555; font-size: 15px; line-height: 1.6; margin-bottom: 25px;">We are pleased to inform you that your complaint has been successfully <strong style="color: #22c55e;">RESOLVED</strong>.</p>
                      <table role="presentation" style="width: 100%; background-color: #f8fafc; border-radius: 8px; margin: 25px 0;">
                        <tr><td style="padding: 25px;">
                          <h3 style="color: #1e293b; margin: 0 0 15px 0; font-size: 18px; border-bottom: 2px solid #e2e8f0; padding-bottom: 10px;">Complaint Details</h3>
                          <table role="presentation" style="width: 100%;">
                            <tr><td style="padding: 8px 0; color: #64748b; font-size: 14px; width: 120px;">Issue Type:</td><td style="padding: 8px 0; color: #1e293b; font-size: 14px; font-weight: 600;">${complaint.problemType}</td></tr>
                            <tr><td style="padding: 8px 0; color: #64748b; font-size: 14px;">Location:</td><td style="padding: 8px 0; color: #1e293b; font-size: 14px;">${complaint.location?.address || 'Not specified'}</td></tr>
                            <tr><td style="padding: 8px 0; color: #64748b; font-size: 14px;">Submitted:</td><td style="padding: 8px 0; color: #1e293b; font-size: 14px;">${new Date(complaint.createdAt).toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</td></tr>
                          </table>
                        </td></tr>
                      </table>
                      ${customMessage ? `<p style="color: #555; font-size: 15px; line-height: 1.6; margin: 25px 0; background: #f0fdf4; padding: 15px; border-radius: 8px; border-left: 4px solid #22c55e;"><strong>Admin Message:</strong> ${customMessage}</p>` : ''}
                      
                      ${complaint.afterImageUrl ? `
                      <!-- Resolution Evidence -->
                      <table role="presentation" style="width: 100%; margin: 25px 0;">
                        <tr>
                          <td style="padding: 0;">
                            <h3 style="color: #1e293b; margin: 0 0 15px 0; font-size: 16px;">📸 Resolution Evidence</h3>
                            <table role="presentation" style="width: 100%;">
                              <tr>
                                ${complaint.imageUrl ? `
                                <td style="width: 48%; vertical-align: top; padding-right: 2%;">
                                  <p style="color: #64748b; font-size: 12px; font-weight: 600; margin: 0 0 8px 0; text-transform: uppercase;">Before (Reported)</p>
                                  <img src="${complaint.imageUrl}" alt="Before" style="width: 100%; max-height: 200px; object-fit: cover; border-radius: 8px; border: 1px solid #e2e8f0;" />
                                </td>
                                ` : ''}
                                <td style="width: ${complaint.imageUrl ? '48%' : '100%'}; vertical-align: top; ${complaint.imageUrl ? 'padding-left: 2%;' : ''}">
                                  <p style="color: #22c55e; font-size: 12px; font-weight: 600; margin: 0 0 8px 0; text-transform: uppercase;">✅ After (Resolved)</p>
                                  <img src="${complaint.afterImageUrl}" alt="After" style="width: 100%; max-height: 200px; object-fit: cover; border-radius: 8px; border: 2px solid #22c55e;" />
                                </td>
                              </tr>
                            </table>
                          </td>
                        </tr>
                      </table>
                      ` : (complaint.imageUrl ? `
                      <!-- Original Complaint Image -->
                      <table role="presentation" style="width: 100%; margin: 25px 0;">
                        <tr>
                          <td style="padding: 0;">
                            <p style="color: #64748b; font-size: 12px; font-weight: 600; margin: 0 0 8px 0; text-transform: uppercase;">Reported Issue</p>
                            <img src="${complaint.imageUrl}" alt="Issue" style="width: 100%; max-height: 250px; object-fit: cover; border-radius: 8px; border: 1px solid #e2e8f0;" />
                          </td>
                        </tr>
                      </table>
                      ` : '')}

                      <p style="color: #555; font-size: 15px; line-height: 1.6; margin: 25px 0;">Thank you for bringing this issue to our attention. Your active participation helps us build a better community.</p>
                    </td>
                  </tr>
                  <tr>
                    <td style="padding: 30px 40px; background-color: #f8fafc; border-radius: 0 0 12px 12px; text-align: center; border-top: 1px solid #e2e8f0;">
                      <p style="color: #64748b; font-size: 14px; margin: 0 0 10px 0;">Best regards,</p>
                      <p style="color: #1e293b; font-size: 16px; font-weight: 600; margin: 0;">Civic Reporter Support Team</p>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
          </table>
        </body>
        </html>
      `;
    } else {
      // Generic status update email
      subject = "📢 Complaint Status Update - Civic Reporter";
      emailHtml = `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="UTF-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <title>Complaint Status Update</title>
        </head>
        <body style="margin: 0; padding: 0; font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; background-color: #f5f5f5;">
          <table role="presentation" style="width: 100%; border-collapse: collapse;">
            <tr>
              <td align="center" style="padding: 40px 0;">
                <table role="presentation" style="width: 600px; border-collapse: collapse; background-color: #ffffff; border-radius: 12px; box-shadow: 0 4px 6px rgba(0,0,0,0.1);">
                  <tr>
                    <td style="padding: 30px 40px; background: linear-gradient(135deg, #3b82f6 0%, #8b5cf6 100%); border-radius: 12px 12px 0 0; text-align: center;">
                      <h1 style="color: #ffffff; margin: 0; font-size: 28px; font-weight: 600;">📢 Status Update</h1>
                    </td>
                  </tr>
                  <tr>
                    <td style="padding: 40px;">
                      <p style="color: #333; font-size: 16px; line-height: 1.6; margin-bottom: 20px;">Dear <strong>${complaint.userName}</strong>,</p>
                      <p style="color: #555; font-size: 15px; line-height: 1.6; margin-bottom: 25px;">Your complaint status has been updated to: <strong>${complaint.status}</strong></p>
                      <table role="presentation" style="width: 100%; background-color: #f8fafc; border-radius: 8px; margin: 25px 0;">
                        <tr><td style="padding: 25px;">
                          <h3 style="color: #1e293b; margin: 0 0 15px 0; font-size: 18px; border-bottom: 2px solid #e2e8f0; padding-bottom: 10px;">Complaint Details</h3>
                          <table role="presentation" style="width: 100%;">
                            <tr><td style="padding: 8px 0; color: #64748b; font-size: 14px; width: 120px;">Issue Type:</td><td style="padding: 8px 0; color: #1e293b; font-size: 14px; font-weight: 600;">${complaint.problemType}</td></tr>
                            <tr><td style="padding: 8px 0; color: #64748b; font-size: 14px;">Location:</td><td style="padding: 8px 0; color: #1e293b; font-size: 14px;">${complaint.location?.address || 'Not specified'}</td></tr>
                            <tr><td style="padding: 8px 0; color: #64748b; font-size: 14px;">Current Status:</td><td style="padding: 8px 0; color: #1e293b; font-size: 14px; font-weight: 600;">${complaint.status}</td></tr>
                          </table>
                        </td></tr>
                      </table>
                      ${customMessage ? `<p style="color: #555; font-size: 15px; line-height: 1.6; margin: 25px 0; background: #eff6ff; padding: 15px; border-radius: 8px; border-left: 4px solid #3b82f6;"><strong>Message from Admin:</strong> ${customMessage}</p>` : ''}
                      <p style="color: #555; font-size: 15px; line-height: 1.6; margin: 25px 0;">Thank you for your patience. We will continue to work on resolving your complaint.</p>
                    </td>
                  </tr>
                  <tr>
                    <td style="padding: 30px 40px; background-color: #f8fafc; border-radius: 0 0 12px 12px; text-align: center; border-top: 1px solid #e2e8f0;">
                      <p style="color: #64748b; font-size: 14px; margin: 0 0 10px 0;">Best regards,</p>
                      <p style="color: #1e293b; font-size: 16px; font-weight: 600; margin: 0;">Civic Reporter Support Team</p>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
          </table>
        </body>
        </html>
      `;
    }

    await sendEmail(
      emailToSend,
      subject,
      emailHtml,
      {
        type: emailType === 'resolved' ? 'resolved' : 'status_update',
        name: complaint.userName,
        complaintId: complaint._id,
        problemType: complaint.problemType,
        location: complaint.location?.address || 'Not specified',
        submittedDate: new Date(complaint.createdAt).toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }),
        status: complaint.status,
        beforeImage: complaint.imageUrl || '',
        afterImage: complaint.afterImageUrl || '',
        adminMessage: customMessage || '',
      }
    );
    
    res.json({ 
      success: true, 
      message: `Email sent successfully to ${emailToSend}`,
      emailType,
      sentAt: new Date()
    });

  } catch (error) {
    console.error("❌ SEND EMAIL ERROR:", error);
    res.status(500).json({ 
      success: false,
      message: "Failed to send email", 
      error: error.message 
    });
  }
});

// 🚀 DELETE
router.delete("/:id", authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const deleted = await Complaint.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ message: "Not found" });

    res.json({ message: "Deleted successfully" });
  } catch (error) {
    console.error("DELETE ERROR:", error);
    res.status(500).json({ message: error.message });
  }
});

export default router;