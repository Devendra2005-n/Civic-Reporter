import { spawn } from 'child_process';
import path from 'path';
import readline from 'readline';
import { fileURLToPath } from 'url';
import fetch from 'node-fetch';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SCRIPT_PATH = path.resolve(__dirname, '..', '..', 'ml_service', 'clip_gatekeeper.py');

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
    console.log(`[CLIP] Starting zero-shot gatekeeper worker (${pythonBin} ${SCRIPT_PATH})...`);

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
        console.log(`[CLIP] Gatekeeper ready (model: ${msg.model || 'ViT-B-32'})`);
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

    proc.stderr.on('data', (chunk) => {
      const text = chunk.toString().trim();
      if (text) {
        console.warn('[CLIP stderr]', text);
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
 * Verify if an image represents a real civic issue using the zero-shot CLIP gatekeeper.
 * Returns null if CLIP is unavailable so existing ONNX validation continues gracefully.
 */
export async function verifyCivicWithClip(imageUrl) {
  if (!imageUrl) return null;

  if (process.env.CLIP_ENABLED === 'false') {
    return null;
  }

  // 1. Optional remote CLIP / ML service endpoint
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
      console.warn(`[CLIP] Remote /verify-civic returned ${resp.status}, trying local worker...`);
    } catch (err) {
      console.warn(`[CLIP] Remote /verify-civic failed (${err.message}), trying local worker...`);
    }
  }

  // 2. Local persistent Python CLIP worker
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
    console.warn('[CLIP] Gatekeeper unavailable, keeping existing ONNX validation:', err.message);
    return null;
  }
}
