import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';
import readline from 'readline';
import { fileURLToPath } from 'url';
import fetch from 'node-fetch';
import ort from 'onnxruntime-node';
import sharp from 'sharp';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SCRIPT_PATH = path.resolve(__dirname, '..', '..', 'ml_service', 'clip_gatekeeper.py');

let clipSession = null;
let clipTextData = null;
let clipEnginePromise = null;

function resolveExistingPath(candidates) {
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return null;
}

async function getClipOnnxEngine() {
  if (clipSession && clipTextData) {
    return { session: clipSession, textData: clipTextData };
  }
  if (clipEnginePromise) {
    return clipEnginePromise;
  }

  clipEnginePromise = (async () => {
    const modelPath = resolveExistingPath([
      path.join(__dirname, '..', 'ml', 'clip_visual_int8.onnx'),
      path.join(process.cwd(), 'ml', 'clip_visual_int8.onnx'),
      path.join(process.cwd(), 'backend', 'ml', 'clip_visual_int8.onnx'),
    ]);

    const textPath = resolveExistingPath([
      path.join(__dirname, '..', 'ml', 'clip_text_embeddings.json'),
      path.join(process.cwd(), 'ml', 'clip_text_embeddings.json'),
      path.join(process.cwd(), 'backend', 'ml', 'clip_text_embeddings.json'),
    ]);

    if (!modelPath || !textPath) {
      clipEnginePromise = null;
      return null;
    }

    clipTextData = JSON.parse(fs.readFileSync(textPath, 'utf8'));
    console.log(`[CLIP-Node] Loading quantized CLIP ONNX model from: ${modelPath}...`);
    clipSession = await ort.InferenceSession.create(modelPath, {
      executionProviders: ['cpu'],
    });
    console.log('✅ [CLIP-Node] Zero-shot CLIP ONNX engine ready in Node.js!');
    return { session: clipSession, textData: clipTextData };
  })();

  return clipEnginePromise;
}

function dotProduct(a, b) {
  let sum = 0;
  for (let i = 0; i < a.length; i++) {
    sum += a[i] * b[i];
  }
  return sum;
}

function l2Normalize(vec) {
  let normSq = 0;
  for (let i = 0; i < vec.length; i++) normSq += vec[i] * vec[i];
  const norm = Math.sqrt(normSq) || 1;
  return vec.map((v) => v / norm);
}

async function loadImageBytes(imageInput) {
  if (Buffer.isBuffer(imageInput)) return imageInput;
  if (typeof imageInput === 'string') {
    if (imageInput.startsWith('http://') || imageInput.startsWith('https://')) {
      const resp = await fetch(imageInput);
      if (!resp.ok) {
        throw new Error(`Failed to fetch image for CLIP (${resp.statusText})`);
      }
      const arr = await resp.arrayBuffer();
      return Buffer.from(arr);
    }
    return fs.readFileSync(imageInput);
  }
  throw new Error('Invalid image input for CLIP');
}

export function cosineSimilarity(vecA, vecB) {
  if (!Array.isArray(vecA) || !Array.isArray(vecB) || vecA.length === 0 || vecA.length !== vecB.length) {
    return 0;
  }
  return dotProduct(vecA, vecB);
}

export async function getClipVisualEmbedding(imageInput) {
  const engine = await getClipOnnxEngine();
  if (!engine) return null;

  const { session, textData } = engine;
  const imageBytes = await loadImageBytes(imageInput);

  const rawBuffer = await sharp(imageBytes)
    .rotate()
    .resize(224, 224, { fit: 'cover', position: 'centre', kernel: sharp.kernel.cubic })
    .removeAlpha()
    .raw()
    .toBuffer();

  const MEAN = textData.mean || [0.48145466, 0.4578275, 0.40821073];
  const STD = textData.std || [0.26862954, 0.26130258, 0.27577711];
  const pixelCount = 224 * 224;
  const floatArr = new Float32Array(3 * pixelCount);

  for (let i = 0; i < pixelCount; i++) {
    const r = rawBuffer[i * 3] / 255.0;
    const g = rawBuffer[i * 3 + 1] / 255.0;
    const b = rawBuffer[i * 3 + 2] / 255.0;

    floatArr[0 * pixelCount + i] = (r - MEAN[0]) / STD[0];
    floatArr[1 * pixelCount + i] = (g - MEAN[1]) / STD[1];
    floatArr[2 * pixelCount + i] = (b - MEAN[2]) / STD[2];
  }

  const inputName = session.inputNames[0];
  const outputName = session.outputNames[0];
  const tensor = new ort.Tensor('float32', floatArr, [1, 3, 224, 224]);
  const outputs = await session.run({ [inputName]: tensor });
  return l2Normalize(Array.from(outputs[outputName].data));
}

export async function runClipOnnxInNode(imageInput) {
  const engine = await getClipOnnxEngine();
  if (!engine) return null;

  const { textData } = engine;
  const imgEmbedding = await getClipVisualEmbedding(imageInput);

  const civicEntries = textData.civicPrompts || [];
  const nonCivicEntries = textData.nonCivicPrompts || [];

  let bestCivicScore = -1;
  let bestCivicLabel = 'other';
  const civicSims = [];

  for (const entry of civicEntries) {
    const sim = dotProduct(imgEmbedding, entry.embedding);
    civicSims.push(sim);
    if (sim > bestCivicScore) {
      bestCivicScore = sim;
      bestCivicLabel = entry.label;
    }
  }

  let bestRejectScore = -1;
  let bestRejectLabel = 'non_civic';
  const rejectSims = [];

  for (const entry of nonCivicEntries) {
    const sim = dotProduct(imgEmbedding, entry.embedding);
    rejectSims.push(sim);
    if (sim > bestRejectScore) {
      bestRejectScore = sim;
      bestRejectLabel = entry.label;
    }
  }

  const allSims = [...civicSims, ...rejectSims];
  const maxScaled = Math.max(...allSims.map((s) => s * 25.0));
  const exps = allSims.map((s) => Math.exp(s * 25.0 - maxScaled));
  const sumExps = exps.reduce((a, b) => a + b, 0) || 1;
  const probs = exps.map((e) => e / sumExps);

  const civicProbSum = probs.slice(0, civicSims.length).reduce((a, b) => a + b, 0);
  const rejectProbSum = probs.slice(civicSims.length).reduce((a, b) => a + b, 0);

  const minCivicSimilarity = Number(
    process.env.CLIP_MIN_CIVIC_SIMILARITY ?? textData.minCivicSimilarity ?? 0.21
  );
  const civicMargin = Number(
    process.env.CLIP_CIVIC_MARGIN ?? textData.civicMargin ?? 0.0
  );

  const lowCivicMatch = bestCivicScore < minCivicSimilarity;
  const nonCivicWon = bestRejectScore > bestCivicScore - civicMargin;
  const isRealCivic = !lowCivicMatch && !nonCivicWon;

  let reason;
  if (isRealCivic) {
    reason = `Verified civic issue (${bestCivicLabel}, CLIP score ${bestCivicScore.toFixed(2)})`;
  } else if (lowCivicMatch) {
    reason = `Not Real Civic Issue: Image does not match Potholes, Streetlights, Garbage, Water Leakage, or Drainage (detected: ${bestRejectLabel}).`;
  } else {
    reason = `Not Real Civic Issue: Detected '${bestRejectLabel}' instead of a valid civic issue (Potholes, Streetlight, Garbage, Water Leakage, Drainage).`;
  }

  return {
    isRealCivicIssue: isRealCivic,
    suggestedCategory: isRealCivic ? bestCivicLabel : 'non_civic',
    detectedNonCivic: isRealCivic ? null : bestRejectLabel,
    bestCivicLabel,
    bestCivicScore: Number(bestCivicScore.toFixed(4)),
    bestRejectLabel,
    bestRejectScore: Number(bestRejectScore.toFixed(4)),
    civicProbability: Number(civicProbSum.toFixed(4)),
    rejectProbability: Number(rejectProbSum.toFixed(4)),
    reason,
    engine: 'clip-onnx-node',
  };
}

// --- Optional Python fallback (when ONNX files aren't present) ---
let workerProc = null;
let workerReadyPromise = null;
let requestSeq = 0;
const pendingRequests = new Map();

function getPythonBin() {
  if (process.env.CLIP_PYTHON_BIN && process.env.CLIP_PYTHON_BIN.trim() !== '') {
    return process.env.CLIP_PYTHON_BIN.trim();
  }
  return process.platform === 'win32' ? 'python' : 'python3';
}

function rejectAllPending(err) {
  for (const [id, entry] of pendingRequests.entries()) {
    clearTimeout(entry.timer);
    entry.reject(err);
    pendingRequests.delete(id);
  }
}

function startWorker() {
  if (workerReadyPromise) return workerReadyPromise;

  workerReadyPromise = new Promise((resolve, reject) => {
    const pythonBin = getPythonBin();
    console.log(`[CLIP] Starting Python worker fallback (${pythonBin} ${SCRIPT_PATH})...`);

    const proc = spawn(pythonBin, ['-u', SCRIPT_PATH, '--worker'], {
      stdio: ['pipe', 'pipe', 'pipe'],
      env: {
        ...process.env,
        PYTHONUNBUFFERED: '1',
        HF_HUB_DISABLE_XET: '1',
      },
    });

    workerProc = proc;
    let isReady = false;

    const startupTimeout = setTimeout(() => {
      if (!isReady) {
        const err = new Error('CLIP gatekeeper worker startup timed out');
        workerReadyPromise = null;
        try { proc.kill(); } catch {}
        reject(err);
      }
    }, 120000);

    const rl = readline.createInterface({ input: proc.stdout });

    rl.on('line', (line) => {
      const trimmed = line.trim();
      if (!trimmed) return;
      let msg;
      try {
        msg = JSON.parse(trimmed);
      } catch {
        return;
      }

      if (msg.ready) {
        isReady = true;
        clearTimeout(startupTimeout);
        resolve(proc);
        return;
      }

      if (msg.id !== undefined && msg.id !== null && pendingRequests.has(msg.id)) {
        const entry = pendingRequests.get(msg.id);
        pendingRequests.delete(msg.id);
        clearTimeout(entry.timer);
        if (msg.error) {
          entry.reject(new Error(msg.error));
        } else {
          entry.resolve(msg);
        }
      }
    });

    proc.on('error', (err) => {
      clearTimeout(startupTimeout);
      workerProc = null;
      workerReadyPromise = null;
      rejectAllPending(err);
      if (!isReady) reject(err);
    });

    proc.on('exit', (code) => {
      clearTimeout(startupTimeout);
      workerProc = null;
      workerReadyPromise = null;
      const exitErr = new Error(`CLIP worker exited with code ${code}`);
      rejectAllPending(exitErr);
      if (!isReady) reject(exitErr);
    });
  });

  return workerReadyPromise;
}

/**
 * Verify if an image represents a real civic issue using zero-shot CLIP.
 * Priority:
 *  1. Pure Node.js quantized ONNX CLIP engine (works on Render & locally without Python)
 *  2. Remote CLIP_SERVICE_URL / ML_SERVICE_URL (/verify-civic)
 *  3. Local Python worker fallback
 */
export async function verifyCivicWithClip(imageUrl) {
  if (!imageUrl) return null;

  if (process.env.CLIP_ENABLED === 'false') {
    return null;
  }

  // 1. Pure Node.js ONNX CLIP engine (zero Python dependencies)
  try {
    const nodeResult = await runClipOnnxInNode(imageUrl);
    if (nodeResult) {
      return nodeResult;
    }
  } catch (err) {
    console.warn('[CLIP-Node] ONNX CLIP error, trying fallback:', err.message);
  }

  // 2. Optional remote CLIP / ML service endpoint
  const remoteBase = (process.env.CLIP_SERVICE_URL || process.env.ML_SERVICE_URL || '').trim();
  if (remoteBase) {
    try {
      const url = remoteBase.replace(/\/+$/, '') + '/verify-civic';
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 15000);
      const resp = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageUrl }),
        signal: controller.signal,
      });
      clearTimeout(timer);
      if (resp.ok) {
        return await resp.json();
      }
    } catch (err) {
      console.warn(`[CLIP] Remote /verify-civic failed (${err.message})`);
    }
  }

  // 3. Local Python CLIP worker fallback
  if (fs.existsSync(SCRIPT_PATH)) {
    try {
      const proc = await startWorker();
      const reqId = ++requestSeq;

      return await new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
          pendingRequests.delete(reqId);
          reject(new Error('CLIP verification timed out'));
        }, 30000);

        pendingRequests.set(reqId, { resolve, reject, timer });
        proc.stdin.write(JSON.stringify({ id: reqId, imageUrl }) + '\n');
      });
    } catch (err) {
      console.warn('[CLIP] Python fallback unavailable:', err.message);
    }
  }

  return null;
}
