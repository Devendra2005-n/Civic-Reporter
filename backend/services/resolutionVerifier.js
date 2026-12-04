import crypto from "crypto";
import sharp from "sharp";
import exifr from "exifr";
import fetch from "node-fetch";
import { GoogleGenerativeAI } from "@google/generative-ai";
import Complaint from "../models/Complaint.js";
import { runOnnxInference } from "./mlService.js";
import {
  runClipOnnxInNode,
  getClipVisualEmbedding,
  cosineSimilarity,
} from "./clipGatekeeper.js";

const AI_SIGNATURE_PATTERNS = [
  "midjourney",
  "dall-e",
  "dall·e",
  "stable diffusion",
  "stablediffusion",
  "automatic1111",
  "comfyui",
  "invokeai",
  "novelai",
  "adobe firefly",
  "trainedalgorithmicmedia",
  "synthid",
  "gpt-image",
  "chatgpt",
  "bing image creator",
  "leonardo.ai",
  "ideogram",
  "playgroundai",
  "craiyon",
  "dreamstudio",
  "ai generated",
  "ai-generated",
  "made with ai",
  "generative fill",
  "recraft",
];

const AI_STANDARD_SIZES = new Set([
  "512x512",
  "768x768",
  "1024x1024",
  "1024x1792",
  "1792x1024",
  "896x1152",
  "1152x896",
  "1344x768",
  "768x1344",
]);

const STRONG_NON_CIVIC_LABELS = new Set([
  "person or selfie",
  "home or indoor room",
  "screen or document",
  "food or meal",
  "pet or animal",
  "electronics or clothes",
  "floor or wall tiles",
  "plain wall",
]);

const normalizeTargetCategory = (problemType = "") => {
  const lower = String(problemType).toLowerCase();
  if (/pothole|road|asphalt|crack|manhole|pavement/.test(lower)) return "pothole";
  if (/garbage|waste|trash|litter|dump|sanitation/.test(lower)) return "garbage";
  if (/drain|sewer|flood|water|pipe|leak|overflow/.test(lower)) return "drainage";
  if (/streetlight|light|lamp|pole|electric/.test(lower)) return "streetlight";
  return "general";
};

export async function computeImageSignatures(buffer) {
  const sha256 = crypto.createHash("sha256").update(buffer).digest("hex");

  const pixels16 = await sharp(buffer)
    .rotate()
    .resize(16, 16, { fit: "fill" })
    .grayscale()
    .raw()
    .toBuffer();

  const fingerprint = crypto.createHash("md5").update(pixels16).digest("hex");

  // 9x8 difference hash (64 bits)
  const dhashBuf = await sharp(buffer)
    .rotate()
    .resize(9, 8, { fit: "fill" })
    .grayscale()
    .raw()
    .toBuffer();

  let dHash = 0n;
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      const idx = row * 9 + col;
      if (dhashBuf[idx] > dhashBuf[idx + 1]) {
        dHash |= 1n << BigInt(row * 8 + col);
      }
    }
  }

  return { sha256, fingerprint, pixels16, dHash };
}

export function dHashDistance(a, b) {
  let xor = a ^ b;
  let dist = 0;
  while (xor > 0n) {
    dist += Number(xor & 1n);
    xor >>= 1n;
  }
  return dist;
}

function computePixelMAE(bufA, bufB) {
  if (!bufA || !bufB || bufA.length !== bufB.length || bufA.length === 0) return 1;
  let sum = 0;
  for (let i = 0; i < bufA.length; i++) {
    sum += Math.abs(bufA[i] - bufB[i]) / 255;
  }
  return sum / bufA.length;
}

export async function inspectAiAndMetadata(buffer) {
  const meta = await sharp(buffer).metadata().catch(() => ({}));
  const width = meta.width || 0;
  const height = meta.height || 0;
  const sizeKey = `${width}x${height}`;

  let exif = null;
  try {
    exif = await exifr.parse(buffer, { xmp: true, iptc: true, exif: true });
  } catch {
    exif = null;
  }

  const hasCameraExif = Boolean(
    exif?.Make || exif?.Model || exif?.ExposureTime || exif?.ISOSpeedRatings || exif?.FNumber
  );

  // Scan leading and trailing file chunks (EXIF / XMP / PNG tEXt / iTXt) + parsed EXIF strings
  const headText = buffer.subarray(0, Math.min(buffer.length, 262144)).toString("latin1").toLowerCase();
  const tailStart = Math.max(262144, buffer.length - 131072);
  const tailText = buffer.length > 262144 ? buffer.subarray(tailStart).toString("latin1").toLowerCase() : "";
  const parsedText = exif ? JSON.stringify(exif).toLowerCase() : "";
  const combinedMetaText = `${headText} ${tailText} ${parsedText}`;

  const matchedMarker = AI_SIGNATURE_PATTERNS.find((marker) => combinedMetaText.includes(marker)) || null;

  // Estimate high-frequency texture residual on a 256x256 grayscale patch
  let noiseScore = 10;
  try {
    const gray = await sharp(buffer)
      .rotate()
      .resize(256, 256, { fit: "cover" })
      .grayscale()
      .raw()
      .toBuffer();

    let residualSum = 0;
    let count = 0;
    for (let y = 1; y < 255; y++) {
      for (let x = 1; x < 255; x++) {
        const idx = y * 256 + x;
        const avgNeighbors =
          (gray[idx - 1] + gray[idx + 1] + gray[idx - 256] + gray[idx + 256]) * 0.25;
        residualSum += Math.abs(gray[idx] - avgNeighbors);
        count++;
      }
    }
    noiseScore = count > 0 ? residualSum / count : 10;
  } catch {
    noiseScore = 10;
  }

  const isStandardAiDim = AI_STANDARD_SIZES.has(sizeKey);
  const looksSyntheticWithoutExif = isStandardAiDim && !hasCameraExif && noiseScore < 2.5;

  return {
    width,
    height,
    hasCameraExif,
    matchedMarker,
    noiseScore: Number(noiseScore.toFixed(2)),
    isStandardAiDim,
    looksSyntheticWithoutExif,
  };
}

async function fetchImageBufferSafe(url) {
  if (!url || !/^https?:\/\//i.test(url)) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 7000);
  try {
    const resp = await fetch(url, { signal: controller.signal });
    if (!resp.ok) return null;
    const arr = await resp.arrayBuffer();
    return Buffer.from(arr);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function optionalGeminiBeforeAfterCheck(beforeBuffer, afterBuffer, complaint) {
  const apiKey = (process.env.GEMINI_API_KEY || "").trim();
  if (!apiKey) return null;

  try {
    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({
      model: "gemini-2.0-flash",
      generationConfig: {
        temperature: 0.1,
        maxOutputTokens: 512,
        responseMimeType: "application/json",
      },
    });

    const parts = [];
    if (beforeBuffer) {
      parts.push({
        inlineData: {
          mimeType: "image/jpeg",
          data: beforeBuffer.toString("base64"),
        },
      });
    }
    parts.push({
      inlineData: {
        mimeType: "image/jpeg",
        data: afterBuffer.toString("base64"),
      },
    });

    parts.push({
      text: `You are verifying civic complaint resolution evidence.
Complaint type: "${complaint.problemType || "Civic Issue"}"
Description: "${complaint.description || ""}"
${beforeBuffer ? "Image 1 is the BEFORE complaint photo. Image 2 is the uploaded AFTER resolution proof." : "Image 1 is the uploaded AFTER resolution proof."}
Evaluate strictly and return ONLY JSON:
{
  "isAiGenerated": boolean,
  "isDuplicateOrUnchanged": boolean,
  "isRelevantToComplaint": boolean,
  "isResolved": boolean,
  "reason": "short 1-sentence explanation"
}`,
    });

    const result = await model.generateContent({ contents: [{ role: "user", parts }] });
    const raw = result.response.text().replace(/```json/g, "").replace(/```/g, "").trim();
    const start = raw.indexOf("{");
    const end = raw.lastIndexOf("}") + 1;
    if (start >= 0 && end > start) {
      return JSON.parse(raw.substring(start, end));
    }
    return null;
  } catch (err) {
    // Gracefully fall back to local ONNX + CLIP + Forensics if Gemini key is invalid or rate-limited
    console.warn("Optional Gemini resolution check skipped:", err.message);
    return null;
  }
}

/**
 * Verify resolution evidence against duplicate reuse, AI-generated/screenshot fakes,
 * unrelated/wrong-scene photos, and whether the underlying issue still appears unresolved.
 */
export async function verifyResolutionEvidence({ complaint, afterBuffer }) {
  const targetCategory = normalizeTargetCategory(complaint.problemType);

  // 1. Compute cryptographic + perceptual signatures on uploaded AFTER photo
  const afterSig = await computeImageSignatures(afterBuffer);

  const checks = {
    isNotDuplicate: true,
    isAuthenticPhoto: true,
    isRelevantScene: true,
    isIssueResolved: true,
  };

  // Helper to build consistent rejection responses
  const fail = (verdict, reason, failedKey, extraMetrics = {}) => {
    if (failedKey) checks[failedKey] = false;
    return {
      verified: false,
      verdict,
      reason,
      summary: reason,
      afterImageHash: afterSig.sha256,
      afterImageFingerprint: afterSig.fingerprint,
      checks,
      metrics: extraMetrics,
    };
  };

  // 2a. Exact hash / fingerprint check against this complaint's BEFORE image
  if (
    (complaint.imageHash && complaint.imageHash === afterSig.sha256) ||
    (complaint.imageFingerprint && complaint.imageFingerprint === afterSig.fingerprint)
  ) {
    return fail(
      "DUPLICATE_IMAGE",
      "Duplicate image detected: this is the same photo originally submitted with the complaint. Please upload a new photo taken after resolution.",
      "isNotDuplicate"
    );
  }

  // 2b. Check against all other complaints (both before & after images)
  const dbMatchCriteria = [
    { imageHash: afterSig.sha256 },
    { afterImageHash: afterSig.sha256 },
  ];
  if (afterSig.fingerprint) {
    dbMatchCriteria.push({ imageFingerprint: afterSig.fingerprint });
    dbMatchCriteria.push({ afterImageFingerprint: afterSig.fingerprint });
  }

  const duplicateInDb = await Complaint.findOne({
    _id: { $ne: complaint._id },
    $or: dbMatchCriteria,
  })
    .select("_id problemType status")
    .lean();

  if (duplicateInDb) {
    return fail(
      "DUPLICATE_IMAGE",
      `Duplicate image detected: this photo was already used in another complaint (${duplicateInDb.problemType || "Civic Issue"}).`,
      "isNotDuplicate",
      { matchedComplaintId: String(duplicateInDb._id) }
    );
  }

  // 3. Run metadata forensics, ONNX classifier, CLIP gatekeeper, and fetch BEFORE image in parallel
  const [metaInfo, onnx, clipCheck, afterEmbedding, beforeBuffer] = await Promise.all([
    inspectAiAndMetadata(afterBuffer),
    runOnnxInference(afterBuffer).catch((e) => {
      console.warn("ONNX resolution check failed:", e.message);
      return null;
    }),
    runClipOnnxInNode(afterBuffer).catch((e) => {
      console.warn("CLIP resolution check failed:", e.message);
      return null;
    }),
    getClipVisualEmbedding(afterBuffer).catch(() => null),
    fetchImageBufferSafe(complaint.imageUrl),
  ]);

  // 4. Perceptual & CLIP visual comparison against BEFORE photo (catches re-compressed/cropped duplicates & scene mismatch)
  let dHashDist = null;
  let pixelMae = null;
  let clipSceneCosine = null;

  if (beforeBuffer) {
    try {
      const [beforeSig, beforeEmbedding] = await Promise.all([
        computeImageSignatures(beforeBuffer),
        getClipVisualEmbedding(beforeBuffer).catch(() => null),
      ]);
      dHashDist = dHashDistance(beforeSig.dHash, afterSig.dHash);
      pixelMae = Number(computePixelMAE(beforeSig.pixels16, afterSig.pixels16).toFixed(4));
      if (beforeEmbedding && afterEmbedding) {
        clipSceneCosine = Number(cosineSimilarity(beforeEmbedding, afterEmbedding).toFixed(4));
      }

      if (
        dHashDist <= 4 ||
        (pixelMae <= 0.045 && (clipSceneCosine === null || clipSceneCosine >= 0.94)) ||
        (clipSceneCosine !== null && clipSceneCosine >= 0.975)
      ) {
        return fail(
          "DUPLICATE_IMAGE",
          "This photo is visually identical (or a re-encoded/cropped copy) of the original complaint photo.",
          "isNotDuplicate",
          { dHashDist, pixelMae, clipSceneCosine }
        );
      }
    } catch (cmpErr) {
      console.warn("Before-vs-after comparison skipped:", cmpErr.message);
    }
  }

  // 5. AI-generated / Screenshot / Synthetic forensics check
  if (metaInfo.matchedMarker) {
    return fail(
      "AI_GENERATED",
      `AI-generated image metadata detected ("${metaInfo.matchedMarker}"). Please upload a real on-site camera photo.`,
      "isAuthenticPhoto",
      { matchedMarker: metaInfo.matchedMarker }
    );
  }

  if (onnx?.isUiScreenshot || (onnx?.all_probabilities?.ui_screenshot || 0) >= 0.35) {
    return fail(
      "AI_OR_SCREENSHOT",
      "UI screenshot or screen capture detected instead of an authentic on-site repair photo.",
      "isAuthenticPhoto",
      { uiScreenshotProb: onnx?.all_probabilities?.ui_screenshot || onnx?.confidence }
    );
  }

  if (metaInfo.looksSyntheticWithoutExif) {
    return fail(
      "AI_GENERATED",
      "Image appears AI-generated or synthetic (standard generator dimensions with missing camera EXIF and synthetic smoothness).",
      "isAuthenticPhoto",
      {
        dimensions: `${metaInfo.width}x${metaInfo.height}`,
        noiseScore: metaInfo.noiseScore,
      }
    );
  }

  if (
    clipCheck &&
    clipCheck.bestRejectLabel === "screen or document" &&
    clipCheck.bestRejectScore >= 0.24
  ) {
    return fail(
      "AI_OR_SCREENSHOT",
      "Detected a screen, document, or digital graphic instead of a real on-site photograph.",
      "isAuthenticPhoto",
      { clipReject: clipCheck.bestRejectLabel, score: clipCheck.bestRejectScore }
    );
  }

  const probs = onnx?.all_probabilities || {};
  const cleanProb = probs.clean_road || 0;
  const potholeProb = probs.pothole || 0;
  const garbageProb = [
    "garbage_cardboard",
    "garbage_glass",
    "garbage_metal",
    "garbage_paper",
    "garbage_plastic",
    "garbage_trash",
  ].reduce((sum, key) => sum + (probs[key] || 0), 0);
  const drainageProb = probs.drainage || 0;

  // 6. Unrelated / "Koi Aur Image" check
  if (
    clipCheck &&
    STRONG_NON_CIVIC_LABELS.has(clipCheck.bestRejectLabel) &&
    clipCheck.bestRejectScore >= 0.24 &&
    clipCheck.bestRejectScore > clipCheck.bestCivicScore + 0.02 &&
    cleanProb < 0.65
  ) {
    return fail(
      "UNRELATED_IMAGE",
      `Unrelated photo detected ("${clipCheck.bestRejectLabel}"). Please upload an outdoor photo showing the resolved complaint site.`,
      "isRelevantScene",
      {
        detected: clipCheck.bestRejectLabel,
        rejectScore: clipCheck.bestRejectScore,
        cleanProb,
      }
    );
  }

  if (clipSceneCosine !== null && clipSceneCosine < 0.35) {
    return fail(
      "UNRELATED_IMAGE",
      "This photo appears to show a completely different or unrelated location/object compared to the original complaint.",
      "isRelevantScene",
      { clipSceneCosine }
    );
  }

  if (
    clipSceneCosine !== null &&
    clipSceneCosine < 0.45 &&
    clipCheck &&
    clipCheck.bestRejectScore > clipCheck.bestCivicScore &&
    cleanProb < 0.5
  ) {
    return fail(
      "UNRELATED_IMAGE",
      `Uploaded photo does not match the complaint scene (detected "${clipCheck.bestRejectLabel}").`,
      "isRelevantScene",
      { clipSceneCosine, detected: clipCheck.bestRejectLabel }
    );
  }

  // 7. Actual Resolution check ("Kya sahi mai complaint solve hui hai?")
  if (targetCategory === "pothole" && potholeProb >= 0.55 && potholeProb > cleanProb + 0.15) {
    return fail(
      "NOT_RESOLVED",
      `The pothole/road damage still appears visible in this photo (${Math.round(potholeProb * 100)}% defect confidence). Please upload proof after repair.`,
      "isIssueResolved",
      { potholeProb, cleanProb }
    );
  }

  if (targetCategory === "garbage" && garbageProb >= 0.55 && garbageProb > cleanProb + 0.15) {
    return fail(
      "NOT_RESOLVED",
      `Garbage/waste still appears visible in this photo (${Math.round(garbageProb * 100)}% waste confidence). Please upload proof after cleanup.`,
      "isIssueResolved",
      { garbageProb, cleanProb }
    );
  }

  if (targetCategory === "drainage" && drainageProb >= 0.6 && drainageProb > cleanProb + 0.15) {
    return fail(
      "NOT_RESOLVED",
      `Drainage/water-logging still appears unresolved in this photo (${Math.round(drainageProb * 100)}% confidence).`,
      "isIssueResolved",
      { drainageProb, cleanProb }
    );
  }

  if (targetCategory === "general" && (potholeProb >= 0.7 || garbageProb >= 0.7) && cleanProb < 0.25) {
    return fail(
      "NOT_RESOLVED",
      "Civic damage or waste still appears unresolved in this photo.",
      "isIssueResolved",
      { potholeProb, garbageProb, cleanProb }
    );
  }

  if (clipSceneCosine !== null && clipSceneCosine >= 0.94 && cleanProb < 0.5) {
    return fail(
      "NOT_RESOLVED",
      "Uploaded image looks virtually unchanged from the original complaint photo — no visible resolution detected.",
      "isIssueResolved",
      { clipSceneCosine, cleanProb }
    );
  }

  // 8. Optional Gemini Vision cross-check (only activates if GEMINI_API_KEY is valid)
  const geminiVerdict = await optionalGeminiBeforeAfterCheck(beforeBuffer, afterBuffer, complaint);
  if (geminiVerdict) {
    if (geminiVerdict.isAiGenerated) {
      return fail(
        "AI_GENERATED",
        geminiVerdict.reason || "AI-generated or synthetic image detected by Vision AI.",
        "isAuthenticPhoto",
        { geminiVerdict }
      );
    }
    if (geminiVerdict.isDuplicateOrUnchanged) {
      return fail(
        "DUPLICATE_IMAGE",
        geminiVerdict.reason || "Image is identical or unchanged from the original complaint.",
        "isNotDuplicate",
        { geminiVerdict }
      );
    }
    if (geminiVerdict.isRelevantToComplaint === false) {
      return fail(
        "UNRELATED_IMAGE",
        geminiVerdict.reason || "Photo does not match the reported civic complaint.",
        "isRelevantScene",
        { geminiVerdict }
      );
    }
    if (geminiVerdict.isResolved === false) {
      return fail(
        "NOT_RESOLVED",
        geminiVerdict.reason || "The reported civic issue still appears unresolved in the uploaded photo.",
        "isIssueResolved",
        { geminiVerdict }
      );
    }
  }

  const summaryParts = [
    "Authentic camera/site photo (not AI-generated or screenshot)",
    "no duplicate match found",
  ];
  if (clipSceneCosine !== null) {
    summaryParts.push(`scene match ${Math.round(clipSceneCosine * 100)}%`);
  }
  if (cleanProb >= 0.5) {
    summaryParts.push(`clean/repaired surface ${Math.round(cleanProb * 100)}%`);
  }

  return {
    verified: true,
    verdict: "VERIFIED_RESOLVED",
    reason: geminiVerdict?.reason || `Verified resolution proof: ${summaryParts.join(", ")}.`,
    summary: geminiVerdict?.reason || `Verified resolution proof: ${summaryParts.join(", ")}.`,
    afterImageHash: afterSig.sha256,
    afterImageFingerprint: afterSig.fingerprint,
    checks,
    metrics: {
      targetCategory,
      cleanProb: Number(cleanProb.toFixed(4)),
      potholeProb: Number(potholeProb.toFixed(4)),
      garbageProb: Number(garbageProb.toFixed(4)),
      drainageProb: Number(drainageProb.toFixed(4)),
      clipSceneCosine,
      dHashDist,
      pixelMae,
      hasCameraExif: metaInfo.hasCameraExif,
    },
  };
}
