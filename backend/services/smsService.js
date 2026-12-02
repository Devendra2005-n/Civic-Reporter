import fetch from "node-fetch";
import sendEmail from "../utils/sendEmail.js";

/**
 * Send Field Worker Task Assignment Notification via Email (Nodemailer / configured relay)
 */
export async function sendWorkerAssignmentEmail({
  workerName,
  workerEmail,
  workerPhone,
  problemType,
  severity,
  location,
  lat,
  lng,
  description,
  imageUrl,
  complaintId,
}) {
  const cleanEmail = String(workerEmail || "").trim().toLowerCase();
  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    console.warn(`[Worker Email] Missing or invalid email for ${workerName}: "${workerEmail}"`);
    return {
      success: false,
      provider: "Nodemailer",
      message: "Worker email address is missing or invalid",
    };
  }

  const shortId = String(complaintId).slice(-6).toUpperCase();
  const safeIssue = problemType || "Civic Issue";
  const safeSeverity = severity || "Medium";
  const locText = location || "See Portal";
  const hasCoords = Number.isFinite(Number(lat)) && Number.isFinite(Number(lng)) && (Number(lat) !== 0 || Number(lng) !== 0);
  const mapsUrl = hasCoords ? `https://www.google.com/maps?q=${lat},${lng}` : "";

  const subject = `🚨 New Task Assigned (#${shortId}): ${safeIssue} [${safeSeverity}]`;
  const severityBadgeColor =
    safeSeverity === "High" ? "#DC2626" : safeSeverity === "Medium" ? "#D97706" : "#16A34A";

  const html = `
    <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 600px; margin: 0 auto; background: #ffffff; border: 1px solid #e5e7eb; border-radius: 12px; overflow: hidden;">
      <div style="background: #0284C7; padding: 20px 24px; color: #ffffff;">
        <p style="margin: 0; font-size: 12px; opacity: 0.9; text-transform: uppercase; letter-spacing: 0.8px;">Smart Civic Reporter · Field Dispatch</p>
        <h2 style="margin: 6px 0 0; font-size: 20px;">New Task Assigned: #${shortId}</h2>
      </div>
      <div style="padding: 24px; color: #1e293b;">
        <p style="margin: 0 0 16px; font-size: 15px;">Hello <strong>${workerName || "Field Officer"}</strong>,</p>
        <p style="margin: 0 0 18px; font-size: 14px; color: #475569; line-height: 1.6;">
          A new civic complaint has been assigned to you by the municipal administration. Please inspect and resolve it promptly.
        </p>

        <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 16px; margin-bottom: 18px;">
          <p style="margin: 0 0 8px; font-size: 13px;"><strong>Task ID:</strong> #${shortId}</p>
          <p style="margin: 0 0 8px; font-size: 13px;"><strong>Issue Type:</strong> ${safeIssue}</p>
          <p style="margin: 0 0 8px; font-size: 13px;">
            <strong>Priority:</strong>
            <span style="display: inline-block; padding: 2px 8px; border-radius: 999px; background: ${severityBadgeColor}; color: #ffffff; font-size: 11px; font-weight: bold;">${safeSeverity}</span>
          </p>
          <p style="margin: 0 0 8px; font-size: 13px;"><strong>Location:</strong> ${locText}</p>
          ${workerPhone ? `<p style="margin: 0; font-size: 13px;"><strong>Registered Phone:</strong> +91 ${workerPhone}</p>` : ""}
        </div>

        ${description ? `<div style="margin-bottom: 18px;"><p style="margin: 0 0 6px; font-size: 12px; font-weight: bold; color: #64748b; text-transform: uppercase;">Description</p><p style="margin: 0; font-size: 13px; color: #334155; line-height: 1.5;">${description}</p></div>` : ""}

        ${mapsUrl ? `<div style="margin-bottom: 18px;"><a href="${mapsUrl}" target="_blank" style="display: inline-block; background: #0284C7; color: #ffffff; text-decoration: none; padding: 10px 18px; border-radius: 8px; font-size: 13px; font-weight: 600;">📍 Open Exact Location in Google Maps</a></div>` : ""}

        ${imageUrl ? `<div style="margin-top: 12px;"><p style="margin: 0 0 8px; font-size: 12px; font-weight: bold; color: #64748b; text-transform: uppercase;">Evidence Photo</p><img src="${imageUrl}" alt="Complaint Evidence" style="max-width: 100%; max-height: 260px; border-radius: 8px; border: 1px solid #e2e8f0;" /></div>` : ""}
      </div>
      <div style="background: #f8fafc; padding: 14px 24px; border-top: 1px solid #e2e8f0; font-size: 11px; color: #64748b; text-align: center;">
        Sent automatically via Smart Civic Reporter · Municipal Field Dispatch
      </div>
    </div>
  `;

  try {
    const info = await sendEmail(cleanEmail, subject, html, {
      type: "worker_assign",
      name: workerName || "Field Officer",
      problemType: safeIssue,
      location: locText,
      submittedDate: new Date().toLocaleDateString("en-IN", { year: "numeric", month: "long", day: "numeric" }),
      status: "Assigned",
      complaintId,
      beforeImage: imageUrl || "",
      adminMessage: `Task #${shortId} (${safeIssue} - ${safeSeverity}) assigned to ${workerName}. Location: ${locText}${mapsUrl ? ` (${mapsUrl})` : ""}`,
    });

    return {
      success: true,
      provider: info?.provider || "Nodemailer",
      messageId: info?.messageId || "",
      message: `Task assignment email sent to ${cleanEmail}`,
    };
  } catch (err) {
    console.error("[Worker Email] Delivery failed:", err.message);
    return {
      success: false,
      provider: "Nodemailer",
      message: err.message || "Failed to send assignment email",
    };
  }
}

/**
 * Universal SMS Service for Field Worker Task Assignment
 * 
 * Supports:
 * 1. Twilio (Global, Free Trial Credits, Highly Reliable)
 * 2. Fast2SMS (Indian Numbers via Bulk V2)
 * 3. Safe Console Simulator fallback if keys are missing
 */
export async function sendWorkerAssignmentSMS({
  workerName,
  workerPhone,
  problemType,
  severity,
  location,
  complaintId,
}) {
  // Twilio credentials
  const twilioSid = process.env.TWILIO_ACCOUNT_SID;
  const twilioAuthToken = process.env.TWILIO_AUTH_TOKEN;
  const twilioFrom = process.env.TWILIO_PHONE_NUMBER;

  // Fast2SMS credentials
  const fast2smsKey = process.env.FAST2SMS_API_KEY;

  // Clean 10-digit Indian phone number
  const cleanPhone = String(workerPhone).replace(/[^0-9]/g, "").slice(-10);

  if (!cleanPhone || cleanPhone.length !== 10) {
    console.warn(`[SMS Service] Invalid phone number provided: ${workerPhone}`);
    return {
      success: false,
      message: "Invalid 10-digit phone number format",
      simulated: true,
    };
  }

  // Compose concise task dispatch message
  const shortId = String(complaintId).slice(-6).toUpperCase();
  const locText = location ? location.slice(0, 50) : "Location on Portal";
  const message = `CIVIC ALERT: New task assigned to ${workerName}. Issue: ${problemType} (${severity}). Loc: ${locText}. Task ID: #${shortId}. Inspect & resolve promptly.`;

  // 1. Try TWILIO if credentials are present
  if (twilioSid && twilioAuthToken && twilioFrom && twilioSid.startsWith("AC")) {
    try {
      console.log(`[Twilio] Dispatching SMS to +91${cleanPhone} from ${twilioFrom}...`);
      const authHeader = Buffer.from(`${twilioSid}:${twilioAuthToken}`).toString("base64");
      
      const bodyParams = new URLSearchParams();
      bodyParams.append("To", `+91${cleanPhone}`);
      bodyParams.append("From", twilioFrom);
      bodyParams.append("Body", message);

      const twilioRes = await fetch(
        `https://api.twilio.com/2010-04-01/Accounts/${twilioSid}/Messages.json`,
        {
          method: "POST",
          headers: {
            "Authorization": `Basic ${authHeader}`,
            "Content-Type": "application/x-www-form-urlencoded",
          },
          body: bodyParams.toString(),
        }
      );

      const twilioData = await twilioRes.json();
      console.log("[Twilio] Response status:", twilioRes.status, twilioData.sid || twilioData.message);

      if (twilioRes.status === 201 || twilioRes.status === 200) {
        return {
          success: true,
          provider: "Twilio",
          sid: twilioData.sid,
          message: "SMS successfully dispatched to worker via Twilio!",
        };
      } else {
        console.warn("[Twilio] Error dispatching:", twilioData.message || twilioData);
        return {
          success: false,
          provider: "Twilio",
          message: twilioData.message || "Twilio failed to dispatch message",
          data: twilioData,
        };
      }
    } catch (err) {
      console.error("[Twilio] Exception:", err.message);
      return {
        success: false,
        provider: "Twilio",
        message: err.message,
      };
    }
  }

  // 2. Try Fast2SMS if configured
  if (fast2smsKey && fast2smsKey !== "YOUR_FAST2SMS_API_KEY") {
    try {
      console.log(`[Fast2SMS] Sending real SMS to +91 ${cleanPhone}...`);

      const response = await fetch("https://www.fast2sms.com/dev/bulkV2", {
        method: "POST",
        headers: {
          "authorization": fast2smsKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          route: "q",
          message: message,
          language: "english",
          flash: 0,
          numbers: cleanPhone,
        }),
      });

      const data = await response.json();
      console.log("[Fast2SMS] Response:", data);

      if (data.return === true || data.status_code === 200) {
        return {
          success: true,
          provider: "Fast2SMS",
          message: "SMS dispatched successfully to worker phone",
          data,
        };
      } else {
        console.warn("[Fast2SMS] Gateway warning/error:", data.message || data);
        return {
          success: false,
          provider: "Fast2SMS",
          message: data.message || "Fast2SMS gateway returned failure",
          data,
        };
      }
    } catch (error) {
      console.error("[Fast2SMS] Request exception:", error.message);
      return {
        success: false,
        provider: "Fast2SMS",
        message: error.message,
      };
    }
  }

  // 3. Fallback: Console simulator
  console.log("=================================================");
  console.log("📱 [SMS SIMULATOR - NO ACTIVE SMS GATEWAY KEY CONFIGURED]");
  console.log(`To: +91 ${cleanPhone} (${workerName})`);
  console.log(`Message: ${message}`);
  console.log("=================================================");
  return {
    success: true,
    simulated: true,
    message: "SMS simulated in console (Twilio / Fast2SMS not configured)",
    details: { phone: cleanPhone, text: message },
  };
}
