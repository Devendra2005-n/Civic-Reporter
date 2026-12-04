import Notification from "../models/Notification.js";
import sendEmail from "../utils/sendEmail.js";

const isApprovedVerification = (v) =>
  v === "Approved manually" || v === "Verified";

const isRejectedVerification = (v) =>
  v === "Rejected manually" || v === "Rejected" || v === "Spam";

const isActiveOrCompletedStatus = (s) =>
  ["Assigned", "In Progress", "IN_PROGRESS", "Resolved", "RESOLVED"].includes(s);

const isPendingLikeStatus = (s) =>
  ["Pending", "OPEN", "Submitted", "Under Review", "ESCALATED"].includes(s);

/**
 * Applies status, bidirectional verificationStatus <-> status sync, and verified
 * resolution evidence fields onto a Mongoose Complaint document.
 */
export function syncComplaintStatusAndEvidence(
  complaint,
  {
    status,
    verificationStatus,
    spamStatus,
    flagReason,
    afterImageUrl,
    afterImageHash,
    afterImageFingerprint,
    resolutionVerification,
  } = {},
  defaultResolvedByType = "Authority"
) {
  const oldStatus = complaint.status;

  if (afterImageUrl && complaint.imageUrl && afterImageUrl === complaint.imageUrl) {
    return {
      error: "Resolution proof photo cannot be the same as the original complaint photo.",
    };
  }

  let nextStatus = status;
  let nextVerification = verificationStatus;
  let nextSpamStatus = spamStatus;
  let nextFlagReason = flagReason;

  // Bidirectional sync between AI validation (verificationStatus) and workflow status
  if (!nextStatus && (nextVerification || nextSpamStatus)) {
    if (nextSpamStatus === "spam" || isRejectedVerification(nextVerification)) {
      nextStatus = "Rejected";
    } else if (isApprovedVerification(nextVerification)) {
      nextSpamStatus = nextSpamStatus ?? "clean";
      nextFlagReason = nextFlagReason ?? "";
      if (!isActiveOrCompletedStatus(oldStatus)) {
        nextStatus = "Approved";
      }
    } else if (nextVerification === "Pending" && nextSpamStatus === "clean") {
      if (oldStatus === "Approved" || oldStatus === "Rejected") {
        nextStatus = "Pending";
      }
    }
  }

  if (nextStatus && !nextVerification) {
    if (nextStatus === "Rejected") {
      if (!isRejectedVerification(complaint.verificationStatus)) {
        nextVerification = "Rejected manually";
      }
    } else if (nextStatus === "Approved" || isActiveOrCompletedStatus(nextStatus)) {
      if (!isApprovedVerification(complaint.verificationStatus)) {
        nextVerification = "Approved manually";
        nextSpamStatus = nextSpamStatus ?? "clean";
        nextFlagReason = nextFlagReason ?? "";
      }
    } else if (isPendingLikeStatus(nextStatus)) {
      nextVerification = "Pending";
      nextSpamStatus = nextSpamStatus ?? "clean";
      nextFlagReason = nextFlagReason ?? "";
    }
  }

  if (nextStatus) {
    complaint.status = nextStatus;
    if (nextStatus === "Resolved" || nextStatus === "RESOLVED") {
      complaint.resolvedAt = new Date();
      complaint.resolvedByType = defaultResolvedByType || complaint.resolvedByType || "Authority";
    } else {
      complaint.resolvedAt = undefined;
    }
  }

  if (nextVerification) complaint.verificationStatus = nextVerification;
  if (afterImageUrl !== undefined) complaint.afterImageUrl = afterImageUrl;
  if (afterImageHash !== undefined) complaint.afterImageHash = afterImageHash;
  if (afterImageFingerprint !== undefined) complaint.afterImageFingerprint = afterImageFingerprint;
  if (resolutionVerification && typeof resolutionVerification === "object") {
    complaint.resolutionVerification = {
      ...resolutionVerification,
      checkedAt: resolutionVerification.checkedAt
        ? new Date(resolutionVerification.checkedAt)
        : new Date(),
    };
  }
  if (nextSpamStatus) complaint.spamStatus = nextSpamStatus;
  if (nextFlagReason !== undefined) complaint.flagReason = nextFlagReason;

  return { oldStatus, nextStatus };
}

/**
 * Creates an in-app user notification on complaint status change.
 */
export async function createComplaintStatusNotification(complaint, nextStatus) {
  if (!complaint.userId || !nextStatus) return;
  await Notification.create({
    userId: complaint.userId,
    message: `Your complaint "${complaint.problemType}" is now ${nextStatus}.`,
    type: "status_update",
    complaintId: complaint._id,
  });
}

/**
 * Sends the resolution email (including before & after evidence photos) to the citizen.
 */
export async function notifyCitizenResolvedEmail(complaint) {
  if (!complaint.userEmail) return;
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
                <tr>
                  <td style="padding: 30px 40px; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); border-radius: 12px 12px 0 0; text-align: center;">
                    <h1 style="color: #ffffff; margin: 0; font-size: 28px; font-weight: 600;">✅ Complaint Resolved</h1>
                  </td>
                </tr>
                <tr>
                  <td style="padding: 40px;">
                    <p style="color: #333; font-size: 16px; line-height: 1.6; margin-bottom: 20px;">
                      Dear <strong>${complaint.userName || "Citizen"}</strong>,
                    </p>
                    <p style="color: #555; font-size: 15px; line-height: 1.6; margin-bottom: 25px;">
                      We are pleased to inform you that your complaint has been successfully <strong style="color: #22c55e;">RESOLVED</strong>.
                    </p>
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
                              <td style="padding: 8px 0; color: #1e293b; font-size: 14px;">${complaint.location?.address || "Not specified"}</td>
                            </tr>
                            <tr>
                              <td style="padding: 8px 0; color: #64748b; font-size: 14px;">Submitted:</td>
                              <td style="padding: 8px 0; color: #1e293b; font-size: 14px;">${new Date(complaint.createdAt).toLocaleDateString("en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric" })}</td>
                            </tr>
                            <tr>
                              <td style="padding: 8px 0; color: #64748b; font-size: 14px;">Resolved:</td>
                              <td style="padding: 8px 0; color: #22c55e; font-size: 14px; font-weight: 600;">${new Date().toLocaleDateString("en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric" })}</td>
                            </tr>
                          </table>
                        </td>
                      </tr>
                    </table>
                    ${complaint.afterImageUrl ? `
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
                              ` : ""}
                              <td style="width: ${complaint.imageUrl ? "48%" : "100%"}; vertical-align: top; ${complaint.imageUrl ? "padding-left: 2%;" : ""}">
                                <p style="color: #22c55e; font-size: 12px; font-weight: 600; margin: 0 0 8px 0; text-transform: uppercase;">After (Resolved)</p>
                                <img src="${complaint.afterImageUrl}" alt="After" style="width: 100%; max-height: 200px; object-fit: cover; border-radius: 8px; border: 2px solid #22c55e;" />
                              </td>
                            </tr>
                          </table>
                        </td>
                      </tr>
                    </table>
                    ` : ""}
                    <p style="color: #555; font-size: 15px; line-height: 1.6; margin: 25px 0;">
                      Thank you for bringing this issue to our attention. Your active participation helps us build a better community for everyone.
                    </p>
                  </td>
                </tr>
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
        type: "resolved",
        name: complaint.userName,
        complaintId: complaint._id,
        problemType: complaint.problemType,
        location: complaint.location?.address || "Not specified",
        submittedDate: new Date(complaint.createdAt).toLocaleDateString("en-US", {
          weekday: "long",
          year: "numeric",
          month: "long",
          day: "numeric",
        }),
        status: "Resolved",
        beforeImage: complaint.imageUrl || "",
        afterImage: complaint.afterImageUrl || "",
      }
    );
    console.log(`✅ Resolution email sent to ${complaint.userEmail}`);
  } catch (emailError) {
    console.error("❌ Failed to send resolution email:", emailError.message);
  }
}
