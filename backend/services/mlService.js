import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import ort from 'onnxruntime-node';
import sharp from 'sharp';
import fetch from 'node-fetch';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let onnxSession = null;
let classNames = ['garbage_cardboard', 'garbage_glass', 'garbage_metal', 'garbage_paper', 'garbage_plastic', 'garbage_trash', 'other', 'pothole'];

async function getOnnxSession() {
  if (onnxSession) return onnxSession;

  const candidatePaths = [
    path.join(__dirname, '..', 'ml', 'civic_model.onnx'),
    path.join(__dirname, '..', '..', 'ml_service', 'civic_model.onnx'),
    path.join(process.cwd(), 'ml', 'civic_model.onnx'),
    path.join(process.cwd(), 'backend', 'ml', 'civic_model.onnx'),
    path.join(process.cwd(), 'ml_service', 'civic_model.onnx'),
  ];
  const classesCandidatePaths = [
    path.join(__dirname, '..', 'ml', 'classes.json'),
    path.join(__dirname, '..', '..', 'ml_service', 'classes.json'),
    path.join(process.cwd(), 'ml', 'classes.json'),
    path.join(process.cwd(), 'backend', 'ml', 'classes.json'),
    path.join(process.cwd(), 'ml_service', 'classes.json'),
  ];

  for (const cp of classesCandidatePaths) {
    if (fs.existsSync(cp)) {
      try {
        classNames = JSON.parse(fs.readFileSync(cp, 'utf8'));
        console.log(`✅ Loaded ${classNames.length} classes from: ${cp}`);
        break;
      } catch (err) {
        console.warn(`Failed reading classes from ${cp}:`, err.message);
      }
    }
  }

  for (const mp of candidatePaths) {
    if (fs.existsSync(mp)) {
      console.log(`Loading ONNX model from: ${mp}...`);
      onnxSession = await ort.InferenceSession.create(mp, {
        executionProviders: ['cpu'],
      });
      console.log('✅ ONNX model loaded successfully in Node.js!');
      return onnxSession;
    }
  }

  throw new Error('civic_model.onnx not found in candidates: ' + candidatePaths.join(', '));
}

export async function runOnnxInference(imageBytes) {
  const session = await getOnnxSession();

  // Full-frame resize 224x224 (matches training transforms and preserves UI borders/buttons on wide screenshots)
  const croppedBuffer = await sharp(imageBytes)
    .rotate() // auto-orient based on EXIF
    .resize(224, 224, { fit: 'fill' })
    .removeAlpha()
    .raw()
    .toBuffer();

  // Normalize with ImageNet mean/std
  const MEAN = [0.485, 0.456, 0.406];
  const STD = [0.229, 0.224, 0.225];
  const floatArr = new Float32Array(3 * 224 * 224);

  for (let i = 0; i < 224 * 224; i++) {
    const r = croppedBuffer[i * 3] / 255.0;
    const g = croppedBuffer[i * 3 + 1] / 255.0;
    const b = croppedBuffer[i * 3 + 2] / 255.0;

    floatArr[0 * 224 * 224 + i] = (r - MEAN[0]) / STD[0];
    floatArr[1 * 224 * 224 + i] = (g - MEAN[1]) / STD[1];
    floatArr[2 * 224 * 224 + i] = (b - MEAN[2]) / STD[2];
  }

  const tensor = new ort.Tensor('float32', floatArr, [1, 3, 224, 224]);
  const inputName = session.inputNames[0];
  const outputName = session.outputNames[0];

  const results = await session.run({ [inputName]: tensor });
  const logits = Array.from(results[outputName].data);

  // Softmax
  const maxLogit = Math.max(...logits);
  const exps = logits.map(l => Math.exp(l - maxLogit));
  const sumExps = exps.reduce((a, b) => a + b, 0);
  const probs = exps.map(e => e / sumExps);

  let topClass = 0;
  let topProb = probs[0];
  for (let i = 1; i < probs.length; i++) {
    if (probs[i] > topProb) {
      topProb = probs[i];
      topClass = i;
    }
  }

  const rawProblemType = classNames[topClass] || 'other';
  const allProbs = {};
  classNames.forEach((name, idx) => {
    allProbs[name] = probs[idx];
  });

  const uiScreenshotProb = allProbs['ui_screenshot'] || 0;
  // Reject as UI screenshot if top class is ui_screenshot or probability crosses 0.35 (catches screenshots with embedded photos)
  const isUiScreenshot = rawProblemType === 'ui_screenshot' || uiScreenshotProb >= 0.35;

  // Normalize problem type: e.g. "garbage_plastic" -> "garbage", "pothole" -> "pothole"
  let problemType = isUiScreenshot ? 'ui_screenshot' : rawProblemType;
  if (!isUiScreenshot && rawProblemType.startsWith('garbage')) {
    problemType = 'garbage';
  }

  const isNoProblem = !isUiScreenshot && (rawProblemType === 'clean_road' || rawProblemType === 'good_road');
  const displayConf = isUiScreenshot ? Math.max(topProb, uiScreenshotProb) : topProb;

  return {
    problemType,
    rawProblemType: isUiScreenshot ? 'ui_screenshot' : rawProblemType,
    confidence: displayConf,
    all_probabilities: allProbs,
    isNoProblem,
    isUiScreenshot,
    imageValidation: {
      isValid: !isNoProblem && !isUiScreenshot && rawProblemType !== 'other',
      isNoProblem,
      isUiScreenshot,
      reason: isUiScreenshot
        ? `This image is a UI screenshot (${(displayConf * 100).toFixed(1)}% confidence), not a real civic complaint. Please upload an actual photo of the issue.`
        : isNoProblem
          ? `The uploaded image shows clean infrastructure in good condition (${(topProb * 100).toFixed(1)}% confidence). No damage or civic issue detected.`
          : `ONNX Model predicted ${rawProblemType} with ${(topProb * 100).toFixed(2)}% confidence`,
      detectedContent: isUiScreenshot
        ? 'UI / App / Webpage Screenshot'
        : isNoProblem
          ? 'Clean Road / Good Infrastructure Condition'
          : `Custom ML Classification: ${rawProblemType}`,
    },
    severity: (isNoProblem || isUiScreenshot) ? 'None' : (topProb > 0.8 ? 'High' : 'Medium'),
    engine: 'onnx-native',
  };
}

export async function predictImage(imageInput) {
  // 1. If ML_SERVICE_URL is set and imageInput is a URL string, try external microservice
  if (typeof imageInput === 'string' && process.env.ML_SERVICE_URL && process.env.ML_SERVICE_URL.trim() !== '') {
    try {
      const mlUrl = process.env.ML_SERVICE_URL.replace(/\/+$/, '') + '/predict';
      console.log(`[ML] Trying external ML microservice at ${mlUrl}...`);
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 6000);
      const resp = await fetch(mlUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageUrl: imageInput }),
        signal: controller.signal,
      });
      clearTimeout(timeout);
      if (resp.ok) {
        const data = await resp.json();
        console.log('[ML] External microservice prediction successful:', data);
        const uiProb = data.all_probabilities?.ui_screenshot || 0;
        const isUiScreenshot =
          data.problemType === 'ui_screenshot' ||
          data.isUiScreenshot === true ||
          data.imageValidation?.isUiScreenshot === true ||
          uiProb >= 0.35;

        let problemType = isUiScreenshot ? 'ui_screenshot' : (data.problemType || 'other');
        if (!isUiScreenshot && problemType.startsWith('garbage')) {
          problemType = 'garbage';
        }
        const isNoProblem = !isUiScreenshot && (problemType === 'clean_road' || problemType === 'good_road' || data.isNoProblem === true);
        return {
          ...data,
          problemType,
          rawProblemType: isUiScreenshot ? 'ui_screenshot' : data.problemType,
          isNoProblem,
          isUiScreenshot,
          imageValidation: isUiScreenshot
            ? {
                isValid: false,
                isNoProblem: false,
                isUiScreenshot: true,
                reason: 'This image is a UI screenshot, not a real civic complaint. Please upload an actual photo of the issue.',
                detectedContent: 'UI / App / Webpage Screenshot',
              }
            : (data.imageValidation || {
                isValid: !isNoProblem && problemType !== 'other',
                isNoProblem,
                isUiScreenshot: false,
                reason: isNoProblem 
                  ? 'The uploaded image shows clean infrastructure in good condition. No damage or civic issue detected.' 
                  : `External ML predicted ${problemType}`,
                detectedContent: isNoProblem ? 'Clean Road / Good Infrastructure Condition' : `ML Classification: ${problemType}`,
              }),
          engine: 'external-microservice',
        };
      }
      console.warn(`[ML] External microservice returned status ${resp.status}, falling back to built-in ONNX engine...`);
    } catch (extErr) {
      console.warn(`[ML] External microservice failed (${extErr.message}), falling back to built-in ONNX engine...`);
    }
  }

  // 2. Run built-in ONNX runtime in Node.js
  let imageBytes;
  if (Buffer.isBuffer(imageInput)) {
    console.log(`[ML] Running built-in ONNX model on in-memory image buffer (${imageInput.length} bytes)...`);
    imageBytes = imageInput;
  } else if (typeof imageInput === 'string') {
    console.log(`[ML] Running built-in ONNX model for image: ${imageInput}`);
    if (imageInput.startsWith('http://') || imageInput.startsWith('https://')) {
      const imgResp = await fetch(imageInput);
      if (!imgResp.ok) {
        throw new Error(`Failed to fetch image from URL: ${imgResp.statusText}`);
      }
      const arrayBuffer = await imgResp.arrayBuffer();
      imageBytes = Buffer.from(arrayBuffer);
    } else {
      imageBytes = fs.readFileSync(imageInput);
    }
  } else {
    throw new Error('Invalid image input: expected file path string, URL string, or Buffer');
  }

  const prediction = await runOnnxInference(imageBytes);
  return prediction;
}

async function main() {
  const testFile = path.join(__dirname, '..', '..', 'test.webp');
  console.log('Testing with:', testFile);
  const res = await predictImage(testFile);
  console.log('Result:', JSON.stringify(res, null, 2));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch(console.error);
}
