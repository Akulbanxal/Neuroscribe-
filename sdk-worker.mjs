// sdk-worker.mjs - SmartSpectra Native C++ Worker Process
// Runs @smartspectra/node-sdk in an isolated child process
// Communicates with parent server.mjs via Node.js IPC

import fs from 'node:fs';
import {
  SmartSpectraSDK,
  CameraSelection,
  SmartSpectraLogLevel,
  ValidationCode,
  faceMetrics,
  breathingMetrics,
} from '@smartspectra/node-sdk';
import { decodeMetrics } from '@smartspectra/node-sdk/messages';

// Auto-load .env file if present
try {
  if (typeof process.loadEnvFile === 'function' && fs.existsSync('.env')) {
    process.loadEnvFile();
  }
} catch {
  // Ignore missing or unreadable .env
}

const API_KEY = process.env.SMARTSPECTRA_API_KEY || null;

if (!API_KEY) {
  console.warn('[SDK-Worker] ⚠️ SMARTSPECTRA_API_KEY not configured. Exiting worker.');
  process.exit(1);
}

// -----------------------------------------------------------------------
// 1. EXPRESSION CLASSIFIER
// -----------------------------------------------------------------------
const EXPRESSION_TYPE_NAMES = {
  0: 'neutral',
  1: 'anger',
  2: 'contempt',
  3: 'disgust',
  4: 'fear',
  5: 'happiness',
  6: 'neutral',
  7: 'sadness',
  8: 'surprise',
  happy: 'happiness',
  happiness: 'happiness',
  surprise: 'surprise',
  surprised: 'surprise',
  sad: 'sadness',
  sadness: 'sadness',
  angry: 'anger',
  anger: 'anger',
  neutral: 'neutral',
  contempt: 'contempt',
  disgust: 'disgust',
  fear: 'fear',
};

function getDominantExpression(rawExpressions) {
  if (!rawExpressions) return { name: 'neutral', confidence: 1.0 };
  if (rawExpressions.expressions) return getDominantExpression(rawExpressions.expressions);
  if (rawExpressions.facialExpressions) return getDominantExpression(rawExpressions.facialExpressions);
  if (rawExpressions.faceMetrics) {
    return getDominantExpression(rawExpressions.faceMetrics.expressions || rawExpressions.faceMetrics.facialExpressions);
  }

  const candidateList = [];
  if (Array.isArray(rawExpressions)) {
    for (const item of rawExpressions) {
      if (item && item.type !== undefined && item.confidence !== undefined) {
        const name = EXPRESSION_TYPE_NAMES[item.type] || 'neutral';
        candidateList.push({ name, confidence: Number(item.confidence) });
      }
    }
  } else if (typeof rawExpressions === 'object') {
    for (const [key, val] of Object.entries(rawExpressions)) {
      if (typeof val === 'number') {
        candidateList.push({ name: key.toLowerCase(), confidence: val });
      } else if (val && typeof val.confidence === 'number') {
        candidateList.push({ name: (val.type ?? key).toString().toLowerCase(), confidence: val.confidence });
      }
    }
  }

  if (candidateList.length === 0) return { name: 'neutral', confidence: 1.0 };
  candidateList.sort((a, b) => b.confidence - a.confidence);
  const top = candidateList[0];
  if (top.confidence >= 0.50) {
    return { name: top.name, confidence: Number(top.confidence.toFixed(3)) };
  }
  return {
    name: 'neutral',
    confidence: Number((top.name === 'neutral' ? top.confidence : 0.75).toFixed(3)),
  };
}

// -----------------------------------------------------------------------
// 2. HEAD POSE ESTIMATOR
// -----------------------------------------------------------------------
function estimateHeadPose(face) {
  if (!face || !Array.isArray(face.landmarks) || face.landmarks.length === 0) {
    return { pitch: 0, yaw: 0, roll: 0 };
  }
  const lastLm = face.landmarks[face.landmarks.length - 1];
  const points = lastLm?.value || [];
  if (!points[1] || !points[33] || !points[263]) {
    return { pitch: 0, yaw: 0, roll: 0 };
  }

  const eyeMidX = (points[33].x + points[263].x) / 2;
  const eyeMidY = (points[33].y + points[263].y) / 2;
  const eyeDist = Math.max(1, Math.hypot(points[263].x - points[33].x, points[263].y - points[33].y));

  const relNoseX = (points[1].x - eyeMidX) / eyeDist;
  const rawYaw = relNoseX * -65;
  const yaw = Number(Math.max(-45, Math.min(45, rawYaw)).toFixed(2));

  const relNoseY = (points[1].y - eyeMidY) / eyeDist;
  const rawPitch = (relNoseY - 0.35) * -70;
  const pitch = Number(Math.max(-35, Math.min(35, rawPitch)).toFixed(2));

  const rollRad = Math.atan2(points[263].y - points[33].y, points[263].x - points[33].x);
  const roll = Number((rollRad * (180 / Math.PI)).toFixed(2));

  return { pitch, yaw, roll };
}

// -----------------------------------------------------------------------
// 3. ANATOMICAL BLINK DETECTOR (EAR + SDK Hybrid)
// -----------------------------------------------------------------------
let rollingOpenEar = 0.22;
let blinkConsecutiveClosed = 0;
let blinkConsecutiveOpen = 0;
let smoothedBlinkState = false;

function detectBlink(face) {
  if (!face) return smoothedBlinkState;
  let rawClosed = false;

  if (Array.isArray(face.blinking) && face.blinking.length > 0) {
    const lastBlink = face.blinking[face.blinking.length - 1];
    if (lastBlink && lastBlink.detected) rawClosed = true;
  }

  if (Array.isArray(face.landmarks) && face.landmarks.length > 0) {
    const lastLm = face.landmarks[face.landmarks.length - 1];
    const pts = lastLm?.value || [];
    if (pts[159] && pts[145] && pts[33] && pts[133]) {
      const leftH = Math.hypot(pts[159].x - pts[145].x, pts[159].y - pts[145].y);
      const leftW = Math.max(1, Math.hypot(pts[133].x - pts[33].x, pts[133].y - pts[33].y));
      const leftEar = leftH / leftW;

      let avgEar = leftEar;
      if (pts[386] && pts[374] && pts[362] && pts[263]) {
        const rightH = Math.hypot(pts[386].x - pts[374].x, pts[386].y - pts[374].y);
        const rightW = Math.max(1, Math.hypot(pts[263].x - pts[362].x, pts[263].y - pts[362].y));
        avgEar = (leftEar + (rightH / rightW)) / 2;
      }

      if (avgEar > 0.185) {
        rollingOpenEar = rollingOpenEar * 0.96 + avgEar * 0.04;
      }
      const closureThreshold = Math.min(0.170, rollingOpenEar * 0.72);
      if (avgEar < closureThreshold) {
        rawClosed = true;
      }
    }
  }

  if (rawClosed) {
    blinkConsecutiveClosed++;
    blinkConsecutiveOpen = 0;
    smoothedBlinkState = true;
  } else {
    blinkConsecutiveOpen++;
    if (blinkConsecutiveOpen >= 3) {
      smoothedBlinkState = false;
      blinkConsecutiveClosed = 0;
    }
  }
  return smoothedBlinkState;
}

// -----------------------------------------------------------------------
// 4. COORDINATE EXTRACTION & OCULAR GAZE MAPPING
// -----------------------------------------------------------------------
function extractIrisCoordinates(face, headPose) {
  if (!face) return { x: 0.5, y: 0.5 };

  if (Array.isArray(face.landmarks) && face.landmarks.length > 0) {
    const lastLm = face.landmarks[face.landmarks.length - 1];
    const points = lastLm?.value || [];
    if (points[1] && points[33] && points[263]) {
      const eyeMidX = (points[33].x + points[263].x) / 2;
      const eyeMidY = (points[33].y + points[263].y) / 2;
      const eyeDist = Math.max(1, Math.hypot(points[263].x - points[33].x, points[263].y - points[33].y));

      const yaw = headPose?.yaw ?? 0;
      const headX = 0.50 + (yaw / 28) * 0.32;

      const pitch = headPose?.pitch ?? 0;
      const headY = 0.50 - (pitch / 22) * 0.30;

      let irisShiftX = 0;
      let irisShiftY = 0;
      if (points[468] && points[473]) {
        const irisMidX = (points[468].x + points[473].x) / 2;
        const irisMidY = (points[468].y + points[473].y) / 2;
        const relIrisX = (irisMidX - eyeMidX) / eyeDist;
        const relIrisY = (irisMidY - eyeMidY) / eyeDist;
        // Controlled, anti-jitter iris gain
        irisShiftX = -relIrisX * 0.90;
        irisShiftY = relIrisY * 0.75;
      }

      // Balanced blend: 60% head orientation + 40% eye gaze
      const blendedX = headX * 0.60 + (0.50 + irisShiftX) * 0.40;
      const blendedY = headY * 0.60 + (0.50 + irisShiftY) * 0.40;

      const clampedX = Math.max(0.0, Math.min(1.0, blendedX));
      const clampedY = Math.max(0.0, Math.min(1.0, blendedY));

      // Rolling EMA at source to eliminate single-frame camera noise
      const prevX = lastBiometricState.iris.x ?? 0.5;
      const prevY = lastBiometricState.iris.y ?? 0.5;
      const smoothedX = prevX * 0.60 + clampedX * 0.40;
      const smoothedY = prevY * 0.60 + clampedY * 0.40;

      return {
        x: Number(smoothedX.toFixed(4)),
        y: Number(smoothedY.toFixed(4)),
      };
    }
  }

  return { x: 0.5, y: 0.5 };
}

// -----------------------------------------------------------------------
// 5. SMARTSPECTRA SDK INSTANCE & LIFECYCLE
// -----------------------------------------------------------------------
const lastBiometricState = {
  iris: { x: 0.5, y: 0.5 },
  headPose: { pitch: 0, yaw: 0, roll: 0 },
  isBlinking: false,
  isTalking: false,
  dominantExpr: { name: 'neutral', confidence: 1.0 },
  landmarksCount: 0,
  landmarks: null,
  lastFaceTimestamp: 0,
};

let sdk = null;

try {
  const cameras = SmartSpectraSDK.availableCameras();
  if (cameras.length === 0) {
    console.warn('[SDK-Worker] No hardware cameras found.');
    process.exit(2);
  }

  sdk = new SmartSpectraSDK({
    apiKey: API_KEY,
    enableTelemetry: false, // In-memory privacy requirement
    logLevel: SmartSpectraLogLevel.kWarning,
    requestedMetrics: [
      ...faceMetrics,
      ...breathingMetrics,
    ],
  });

  sdk.on('processingStatus', (status) => {
    if (process.send) {
      process.send({ type: 'status', processingStatus: status, timestampUs: Date.now() * 1000 });
    }
  });

  sdk.on('validationStatus', (code, timestampUs, hint) => {
    if (process.send) {
      process.send({
        type: 'validation',
        code,
        hint: hint || 'Optimal alignment',
        ok: code === ValidationCode.kOk,
        timestampUs: timestampUs || (Date.now() * 1000),
      });
    }
  });

  sdk.on('metrics', (buf, timestampUs) => {
    try {
      const decoded = decodeMetrics(buf);
      const nowUs = timestampUs || (Date.now() * 1000);

      if (decoded.face && Array.isArray(decoded.face.landmarks) && decoded.face.landmarks.length > 0) {
        const lastLm = decoded.face.landmarks[decoded.face.landmarks.length - 1];
        if (lastLm && Array.isArray(lastLm.value) && lastLm.value.length >= 468) {
          lastBiometricState.lastFaceTimestamp = Date.now();
          lastBiometricState.landmarksCount = lastLm.value.length;
          lastBiometricState.landmarks = lastLm.value;
          lastBiometricState.isBlinking = detectBlink(decoded.face);
          lastBiometricState.headPose = estimateHeadPose(decoded.face);
          lastBiometricState.iris = extractIrisCoordinates(decoded.face, lastBiometricState.headPose);

          if (Array.isArray(decoded.face.talking) && decoded.face.talking.length > 0) {
            lastBiometricState.isTalking = !!decoded.face.talking[decoded.face.talking.length - 1].detected;
          }

          const rawExpr = decoded.face.expression ||
            decoded.face.expressions ||
            decoded.face.facialExpressions ||
            decoded.metrics?.faceMetrics?.expressions ||
            decoded.metrics?.faceMetrics?.facialExpressions;
          if (rawExpr) {
            lastBiometricState.dominantExpr = getDominantExpression(rawExpr);
          }
        }
      }

      const faceIsFresh = (Date.now() - lastBiometricState.lastFaceTimestamp) < 1500;
      const currentIris = faceIsFresh ? lastBiometricState.iris : { x: 0.5, y: 0.5 };
      const currentHeadPose = faceIsFresh ? lastBiometricState.headPose : { pitch: 0, yaw: 0, roll: 0 };
      const currentBlinking = faceIsFresh ? lastBiometricState.isBlinking : false;
      const currentTalking = faceIsFresh ? lastBiometricState.isTalking : false;
      const currentExpr = faceIsFresh ? lastBiometricState.dominantExpr : { name: 'neutral', confidence: 1.0 };
      const currentLandmarksCount = faceIsFresh ? lastBiometricState.landmarksCount : 0;

      let respRate = 16;
      let respConfidence = 85;
      let respStable = true;
      let respTrace = 0.5;
      if (decoded.breathing) {
        if (Array.isArray(decoded.breathing.rate) && decoded.breathing.rate.length > 0) {
          const r = decoded.breathing.rate[decoded.breathing.rate.length - 1];
          if (r.value !== undefined && r.value !== null) respRate = Math.round(r.value);
          if (r.confidence !== undefined && r.confidence !== null) respConfidence = Math.round(r.confidence);
          if (r.stable !== undefined) respStable = !!r.stable;
        }
        if (Array.isArray(decoded.breathing.upperTrace) && decoded.breathing.upperTrace.length > 0) {
          const t = decoded.breathing.upperTrace[decoded.breathing.upperTrace.length - 1];
          if (typeof t.value === 'number') respTrace = Math.max(0.0, Math.min(1.0, t.value));
        }
      }

      let heartRate = 72;
      let pulseConfidence = 90;
      let pulseStable = true;
      let hrv = 50.0;
      if (decoded.cardio) {
        if (Array.isArray(decoded.cardio.pulseRate) && decoded.cardio.pulseRate.length > 0) {
          const pr = decoded.cardio.pulseRate[decoded.cardio.pulseRate.length - 1];
          if (pr.value !== undefined && pr.value !== null) heartRate = Math.round(pr.value);
          if (pr.confidence !== undefined && pr.confidence !== null) pulseConfidence = Math.round(pr.confidence);
          if (pr.stable !== undefined) pulseStable = !!pr.stable;
        }
        if (Array.isArray(decoded.cardio.heartRateVariability) && decoded.cardio.heartRateVariability.length > 0) {
          const hrvMsg = decoded.cardio.heartRateVariability[decoded.cardio.heartRateVariability.length - 1];
          if (hrvMsg.value !== undefined && hrvMsg.value !== null) hrv = Number(hrvMsg.value.toFixed(1));
        }
      }

      const payload = {
        type: 'telemetry',
        timestamp: nowUs,
        timestampUs: nowUs,
        source: 'live-sdk',
        connected: true,
        iris: {
          x: Number(currentIris.x.toFixed(4)),
          y: Number(currentIris.y.toFixed(4)),
        },
        pitch: Number(currentHeadPose.pitch.toFixed(2)),
        yaw: Number(currentHeadPose.yaw.toFixed(2)),
        roll: Number(currentHeadPose.roll.toFixed(2)),
        isBlinking: currentBlinking,
        isTalking: currentTalking,
        respiratoryTrace: Number(respTrace.toFixed(3)),
        validationStatus: faceIsFresh ? 'SDK Tracking Nominal' : 'Searching for subject...',
        dominantExpression: currentExpr,
        validation: {
          code: 0,
          hint: faceIsFresh ? 'SDK Tracking Nominal' : 'Searching for subject...',
          ok: faceIsFresh,
        },
        face: {
          detected: faceIsFresh,
          confidence: faceIsFresh ? 0.99 : 0.0,
          blinking: currentBlinking,
          talking: currentTalking,
          dominantExpression: currentExpr,
          headPose: currentHeadPose,
          gaze: {
            x: Number((currentIris.x * 2 - 1).toFixed(3)),
            y: Number((currentIris.y * 2 - 1).toFixed(3)),
          },
          landmarksCount: currentLandmarksCount,
          landmarks: faceIsFresh ? lastBiometricState.landmarks : null,
        },
        vitals: {
          heartRate: { value: heartRate, confidence: pulseConfidence, stable: pulseStable },
          respiratoryRate: { value: respRate, confidence: respConfidence, stable: respStable },
          respiratoryTrace: respTrace,
          hrvMs: hrv,
          stressIndex: Math.max(10, Math.min(100, Math.round(100 - hrv))),
        },
        talkingLockout: currentTalking,
      };

      if (process.send) {
        process.send({ type: 'telemetry', data: payload });
      }
    } catch (err) {
      console.error('[SDK-Worker] Decoded error:', err.message);
    }
  });

  sdk.on('error', (code, message, retryable) => {
    console.error(`[SDK-Worker] SmartSpectra Error [${code}]: ${message} (retryable=${retryable})`);
    if (!retryable) {
      process.exit(3);
    }
  });

  const primaryCam = CameraSelection.default || CameraSelection.front || (cameras[0]?.id ? CameraSelection.byId(cameras[0].id) : null);
  // Match 1280x720 at 30fps to lock AVFoundation sensor format
  sdk.useCamera(primaryCam, { width: 1280, height: 720, fps: 30 });
  sdk.start();
  console.log('[SDK-Worker] ✅ Native SmartSpectra capture session online (1280x720 @ 30 FPS).');
} catch (err) {
  console.error('[SDK-Worker] Initialization failed:', err.message);
  process.exit(4);
}

process.on('message', async (msg) => {
  if (msg === 'shutdown' || msg?.action === 'shutdown') {
    if (sdk) {
      try {
        await sdk.stopAsync();
        await sdk.destroy();
      } catch {}
    }
    process.exit(0);
  }
});

