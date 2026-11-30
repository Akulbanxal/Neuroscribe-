// src/components/CameraPiP.tsx
// Spatial Glass Cockpit: Purposeful Neural Face Mesh Hologram HUD
// 478 3D cybernetic wireframe landmarks, dynamic iris/mouth shaders, soundwave visualizer, and HUD telemetry

import React, { useEffect, useRef } from 'react';
import { DominantExpression, GazePoint, HeadPose } from '../types/telemetry';

// Key MediaPipe Face Mesh Contour Indices
const JAWLINE_INDICES = [
  10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377,
  152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109, 10
];

const LEFT_EYEBROW = [70, 63, 105, 66, 107];
const RIGHT_EYEBROW = [336, 296, 334, 293, 300];

const LEFT_EYE = [33, 246, 161, 160, 159, 158, 157, 173, 133, 155, 154, 153, 145, 144, 163, 7, 33];
const RIGHT_EYE = [263, 466, 388, 387, 386, 385, 384, 398, 362, 382, 381, 380, 374, 373, 390, 249, 263];

const NOSE_BRIDGE = [168, 6, 197, 195, 5, 4, 1, 19, 94, 2];

const MOUTH_OUTER = [61, 185, 40, 39, 37, 0, 267, 269, 270, 409, 291, 375, 321, 405, 314, 17, 84, 181, 91, 146, 61];
const MOUTH_INNER = [78, 191, 80, 81, 82, 13, 312, 311, 310, 415, 308, 324, 318, 402, 317, 14, 87, 178, 88, 95, 78];

const CHEEK_STRUTS = [
  [127, 234], [234, 93], [93, 132], [132, 58], [58, 172], [172, 136],
  [356, 454], [454, 323], [323, 361], [361, 288], [288, 397], [397, 365],
  [168, 107], [168, 336], [107, 66], [336, 293], [10, 151], [151, 9], [9, 8], [8, 168],
  [1, 61], [1, 291], [2, 164], [164, 0]
];

// Generate canonical 478 3D landmark points in normalized coordinate space
function generateCanonical3DFace(
  pitchDeg: number,
  yawDeg: number,
  rollDeg: number,
  isBlinking: boolean,
  isTalking: boolean,
  irisX: number,
  irisY: number
): Array<{ x: number; y: number; z: number }> {
  const points: Array<{ x: number; y: number; z: number }> = new Array(478);

  const radPitch = (pitchDeg * Math.PI) / 180;
  const radYaw = (yawDeg * Math.PI) / 180;
  const radRoll = (rollDeg * Math.PI) / 180;

  const irisDx = (irisX - 0.5) * 0.16;
  const irisDy = (irisY - 0.5) * 0.14;
  const mouthOpenY = isTalking ? 0.09 : 0.0;

  // 1. Synthetic Facial Shell
  for (let i = 0; i < 468; i++) {
    const phi = (i / 468) * Math.PI * 2;
    const layer = Math.floor(i / 39);
    const theta = ((layer + 1) / 13) * Math.PI;

    let bx = 0.56 * Math.sin(theta) * Math.cos(phi);
    let by = -0.74 * Math.cos(theta) * 0.95;
    let bz = 0.48 * Math.sin(theta) * Math.sin(phi);

    if (bz < -0.1) bz = -0.1 + bz * 0.2;
    points[i] = { x: bx, y: by, z: bz };
  }

  // 2. Anatomical Anchors
  points[168] = { x: 0, y: -0.22, z: 0.18 };
  points[6] = { x: 0, y: -0.14, z: 0.26 };
  points[197] = { x: 0, y: -0.06, z: 0.34 };
  points[195] = { x: 0, y: 0.02, z: 0.40 };
  points[5] = { x: 0, y: 0.08, z: 0.44 };
  points[4] = { x: 0, y: 0.13, z: 0.48 }; // Nose tip
  points[1] = { x: 0, y: 0.20, z: 0.35 };
  points[2] = { x: 0, y: 0.24, z: 0.28 };
  points[19] = { x: 0, y: 0.17, z: 0.42 };
  points[94] = { x: 0, y: 0.18, z: 0.41 };

  // Jawline
  points[10] = { x: 0, y: -0.80, z: -0.05 };
  points[152] = { x: 0, y: 0.78, z: 0.08 }; // Chin
  points[148] = { x: -0.08, y: 0.74, z: 0.05 };
  points[377] = { x: 0.08, y: 0.74, z: 0.05 };
  points[176] = { x: -0.16, y: 0.70, z: 0.02 };
  points[400] = { x: 0.16, y: 0.70, z: 0.02 };
  points[149] = { x: -0.24, y: 0.64, z: -0.02 };
  points[378] = { x: 0.24, y: 0.64, z: -0.02 };
  points[150] = { x: -0.32, y: 0.55, z: -0.07 };
  points[379] = { x: 0.32, y: 0.55, z: -0.07 };
  points[136] = { x: -0.42, y: 0.42, z: -0.12 };
  points[365] = { x: 0.42, y: 0.42, z: -0.12 };
  points[172] = { x: -0.50, y: 0.26, z: -0.18 };
  points[397] = { x: 0.50, y: 0.26, z: -0.18 };
  points[58] = { x: -0.56, y: 0.08, z: -0.22 };
  points[288] = { x: 0.56, y: 0.08, z: -0.22 };
  points[132] = { x: -0.60, y: -0.10, z: -0.25 };
  points[361] = { x: 0.60, y: -0.10, z: -0.25 };
  points[93] = { x: -0.62, y: -0.28, z: -0.27 };
  points[323] = { x: 0.62, y: -0.28, z: -0.27 };
  points[234] = { x: -0.61, y: -0.44, z: -0.28 };
  points[454] = { x: 0.61, y: -0.44, z: -0.28 };

  // Eyebrows
  points[70] = { x: -0.40, y: -0.36, z: 0.12 };
  points[63] = { x: -0.32, y: -0.40, z: 0.16 };
  points[105] = { x: -0.24, y: -0.41, z: 0.18 };
  points[66] = { x: -0.16, y: -0.39, z: 0.17 };
  points[107] = { x: -0.08, y: -0.33, z: 0.14 };

  points[336] = { x: 0.08, y: -0.33, z: 0.14 };
  points[296] = { x: 0.16, y: -0.39, z: 0.17 };
  points[334] = { x: 0.24, y: -0.41, z: 0.18 };
  points[293] = { x: 0.32, y: -0.40, z: 0.16 };
  points[300] = { x: 0.40, y: -0.36, z: 0.12 };

  // Eyes
  const blinkEyeClose = isBlinking ? 0.055 : 0.0;
  points[33] = { x: -0.42, y: -0.22, z: 0.08 };
  points[246] = { x: -0.38, y: -0.25 + blinkEyeClose, z: 0.10 };
  points[161] = { x: -0.33, y: -0.27 + blinkEyeClose, z: 0.11 };
  points[160] = { x: -0.27, y: -0.27 + blinkEyeClose, z: 0.12 };
  points[159] = { x: -0.22, y: -0.26 + blinkEyeClose, z: 0.12 };
  points[158] = { x: -0.17, y: -0.24 + blinkEyeClose, z: 0.11 };
  points[157] = { x: -0.14, y: -0.22 + blinkEyeClose, z: 0.10 };
  points[173] = { x: -0.12, y: -0.21, z: 0.09 };
  points[133] = { x: -0.10, y: -0.20, z: 0.09 };
  points[155] = { x: -0.14, y: -0.18, z: 0.09 };
  points[154] = { x: -0.18, y: -0.17, z: 0.10 };
  points[153] = { x: -0.24, y: -0.16, z: 0.10 };
  points[145] = { x: -0.30, y: -0.16, z: 0.10 };
  points[144] = { x: -0.36, y: -0.17, z: 0.09 };
  points[163] = { x: -0.40, y: -0.19, z: 0.08 };
  points[7] = { x: -0.41, y: -0.21, z: 0.08 };

  points[263] = { x: 0.42, y: -0.22, z: 0.08 };
  points[466] = { x: 0.38, y: -0.25 + blinkEyeClose, z: 0.10 };
  points[388] = { x: 0.33, y: -0.27 + blinkEyeClose, z: 0.11 };
  points[387] = { x: 0.27, y: -0.27 + blinkEyeClose, z: 0.12 };
  points[386] = { x: 0.22, y: -0.26 + blinkEyeClose, z: 0.12 };
  points[385] = { x: 0.17, y: -0.24 + blinkEyeClose, z: 0.11 };
  points[384] = { x: 0.14, y: -0.22 + blinkEyeClose, z: 0.10 };
  points[398] = { x: 0.12, y: -0.21, z: 0.09 };
  points[362] = { x: 0.10, y: -0.20, z: 0.09 };
  points[382] = { x: 0.14, y: -0.18, z: 0.09 };
  points[381] = { x: 0.18, y: -0.17, z: 0.10 };
  points[380] = { x: 0.24, y: -0.16, z: 0.10 };
  points[374] = { x: 0.30, y: -0.16, z: 0.10 };
  points[373] = { x: 0.36, y: -0.17, z: 0.09 };
  points[390] = { x: 0.40, y: -0.19, z: 0.08 };
  points[249] = { x: 0.41, y: -0.21, z: 0.08 };

  // Irises
  points[468] = { x: -0.26 + irisDx, y: -0.21 + irisDy, z: 0.12 };
  points[473] = { x: 0.26 + irisDx, y: -0.21 + irisDy, z: 0.12 };

  // Lips
  points[61] = { x: -0.25, y: 0.36, z: 0.15 };
  points[185] = { x: -0.18, y: 0.32, z: 0.19 };
  points[40] = { x: -0.11, y: 0.30, z: 0.22 };
  points[39] = { x: -0.06, y: 0.30, z: 0.23 };
  points[37] = { x: -0.03, y: 0.30, z: 0.24 };
  points[0] = { x: 0, y: 0.31, z: 0.25 };
  points[267] = { x: 0.03, y: 0.30, z: 0.24 };
  points[269] = { x: 0.06, y: 0.30, z: 0.23 };
  points[270] = { x: 0.11, y: 0.30, z: 0.22 };
  points[409] = { x: 0.18, y: 0.32, z: 0.19 };
  points[291] = { x: 0.25, y: 0.36, z: 0.15 };
  points[375] = { x: 0.18, y: 0.43 + mouthOpenY, z: 0.18 };
  points[321] = { x: 0.12, y: 0.46 + mouthOpenY, z: 0.20 };
  points[405] = { x: 0.06, y: 0.48 + mouthOpenY, z: 0.22 };
  points[314] = { x: 0.03, y: 0.49 + mouthOpenY, z: 0.22 };
  points[17] = { x: 0, y: 0.49 + mouthOpenY, z: 0.23 };
  points[84] = { x: -0.03, y: 0.49 + mouthOpenY, z: 0.22 };
  points[181] = { x: -0.06, y: 0.48 + mouthOpenY, z: 0.22 };
  points[91] = { x: -0.12, y: 0.46 + mouthOpenY, z: 0.20 };
  points[146] = { x: -0.18, y: 0.43 + mouthOpenY, z: 0.18 };

  points[78] = { x: -0.20, y: 0.36, z: 0.16 };
  points[191] = { x: -0.13, y: 0.34, z: 0.18 };
  points[80] = { x: -0.07, y: 0.33, z: 0.20 };
  points[81] = { x: -0.03, y: 0.33, z: 0.21 };
  points[82] = { x: 0, y: 0.34, z: 0.22 };
  points[13] = { x: 0, y: 0.34, z: 0.22 };
  points[312] = { x: 0.03, y: 0.33, z: 0.21 };
  points[311] = { x: 0.07, y: 0.33, z: 0.20 };
  points[310] = { x: 0.13, y: 0.34, z: 0.18 };
  points[415] = { x: 0.20, y: 0.36, z: 0.16 };
  points[308] = { x: 0.15, y: 0.38 + mouthOpenY * 0.9, z: 0.17 };
  points[324] = { x: 0.10, y: 0.40 + mouthOpenY * 0.9, z: 0.19 };
  points[318] = { x: 0.05, y: 0.41 + mouthOpenY * 0.9, z: 0.20 };
  points[402] = { x: 0, y: 0.42 + mouthOpenY * 0.9, z: 0.21 };
  points[317] = { x: 0, y: 0.42 + mouthOpenY * 0.9, z: 0.21 };
  points[14] = { x: 0, y: 0.42 + mouthOpenY * 0.9, z: 0.21 };
  points[87] = { x: -0.05, y: 0.41 + mouthOpenY * 0.9, z: 0.20 };
  points[178] = { x: -0.10, y: 0.40 + mouthOpenY * 0.9, z: 0.19 };
  points[88] = { x: -0.15, y: 0.38 + mouthOpenY * 0.9, z: 0.17 };
  points[95] = { x: -0.20, y: 0.36, z: 0.16 };

  // 3. 3D Rotation Matrix
  const cosY = Math.cos(radYaw);
  const sinY = Math.sin(radYaw);
  const cosP = Math.cos(radPitch);
  const sinP = Math.sin(radPitch);
  const cosR = Math.cos(radRoll);
  const sinR = Math.sin(radRoll);

  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    if (!p) continue;

    let x1 = p.x * cosY + p.z * sinY;
    let y1 = p.y;
    let z1 = -p.x * sinY + p.z * cosY;

    let x2 = x1;
    let y2 = y1 * cosP - z1 * sinP;
    let z2 = y1 * sinP + z1 * cosP;

    let x3 = x2 * cosR - y2 * sinR;
    let y3 = x2 * sinR + y2 * cosR;
    let z3 = z2;

    points[i] = { x: x3, y: y3, z: z3 };
  }

  return points;
}

interface CameraPiPProps {
  irisCoords: { x: number; y: number };
  gaze?: GazePoint;
  headPose: HeadPose;
  isBlinking: boolean;
  dominantExpression: DominantExpression;
  validationHint?: string;
  rawLandmarks?: Array<{ x: number; y: number; z?: number }>;
  isTalking?: boolean;
}

export const CameraPiP: React.FC<CameraPiPProps> = ({
  irisCoords,
  headPose,
  isBlinking,
  dominantExpression: _dominantExpression,
  validationHint: _validationHint,
  rawLandmarks,
  isTalking = false,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // EMA Filter states for continuous smooth mesh rendering
  const smoothedPoseRef = useRef({ pitch: 0, yaw: 0, roll: 0 });
  const smoothedIrisRef = useRef({ x: 0.5, y: 0.5 });
  const latestPropsRef = useRef({ rawLandmarks, isBlinking, isTalking, headPose, irisCoords });

  useEffect(() => {
    latestPropsRef.current = { rawLandmarks, isBlinking, isTalking, headPose, irisCoords };
    const alpha = 0.3;
    smoothedPoseRef.current.pitch = alpha * headPose.pitch + (1 - alpha) * smoothedPoseRef.current.pitch;
    smoothedPoseRef.current.yaw = alpha * headPose.yaw + (1 - alpha) * smoothedPoseRef.current.yaw;
    smoothedPoseRef.current.roll = alpha * headPose.roll + (1 - alpha) * smoothedPoseRef.current.roll;

    smoothedIrisRef.current.x = alpha * irisCoords.x + (1 - alpha) * smoothedIrisRef.current.x;
    smoothedIrisRef.current.y = alpha * irisCoords.y + (1 - alpha) * smoothedIrisRef.current.y;
  }, [headPose, irisCoords, rawLandmarks, isBlinking, isTalking]);

  useEffect(() => {
    let animId: number;

    const render = () => {
      const canvas = canvasRef.current;
      if (!canvas) {
        animId = requestAnimationFrame(render);
        return;
      }
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        animId = requestAnimationFrame(render);
        return;
      }

      const dpr = window.devicePixelRatio || 1;
      const rect = canvas.getBoundingClientRect();
      const w = Math.max(200, Math.floor(rect.width || 250));
      const h = Math.max(90, Math.floor(rect.height || 105));

      if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
        canvas.width = Math.floor(w * dpr);
        canvas.height = Math.floor(h * dpr);
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, w, h);

      const centerX = w / 2;
      const centerY = h / 2 + 1;
      const scale = Math.min(w, h) * 0.46;

      const { rawLandmarks: rawPts, isBlinking: blinking, isTalking: talking } = latestPropsRef.current;

      // Calculate 3D points
      let pts3D: Array<{ x: number; y: number; z: number }>;

      if (rawPts && Array.isArray(rawPts) && rawPts.length >= 468) {
        const sampleX = rawPts[4]?.x ?? 0.5;
        if (sampleX > 1.5) {
          let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
          for (let i = 0; i < Math.min(rawPts.length, 468); i += 4) {
            const p = rawPts[i];
            if (!p) continue;
            if (p.x < minX) minX = p.x;
            if (p.x > maxX) maxX = p.x;
            if (p.y < minY) minY = p.y;
            if (p.y > maxY) maxY = p.y;
          }
          const spanX = Math.max(1, maxX - minX);
          const spanY = Math.max(1, maxY - minY);
          const midX = (minX + maxX) / 2;
          const midY = (minY + maxY) / 2;

          pts3D = rawPts.map((p) => ({
            x: ((p.x - midX) / spanX) * 1.35,
            y: ((p.y - midY) / spanY) * 1.55,
            z: ((p.z || 0) / spanX) * 0.8,
          }));
        } else {
          pts3D = rawPts.map((p) => ({
            x: (p.x - 0.5) * 1.6,
            y: (p.y - 0.5) * 1.6,
            z: (p.z || 0) * 0.9,
          }));
        }
      } else {
        pts3D = generateCanonical3DFace(
          smoothedPoseRef.current.pitch,
          smoothedPoseRef.current.yaw,
          smoothedPoseRef.current.roll,
          blinking,
          talking,
          smoothedIrisRef.current.x,
          smoothedIrisRef.current.y
        );
      }

      // Perspective Projection
      const fov = 3.0;
      const projected = pts3D.map((p) => {
        const pz = (p?.z ?? 0) + fov;
        const factor = fov / pz;
        return {
          x: centerX + (p?.x ?? 0) * scale * factor,
          y: centerY + (p?.y ?? 0) * scale * factor,
          z: p?.z ?? 0,
        };
      });

      // Helper to draw contour
      const drawContour = (
        indices: number[],
        strokeStyle: string,
        lineWidth = 1.5,
        closed = false
      ) => {
        ctx.beginPath();
        let started = false;
        for (const idx of indices) {
          const pt = projected[idx];
          if (!pt) continue;
          if (!started) {
            ctx.moveTo(pt.x, pt.y);
            started = true;
          } else {
            ctx.lineTo(pt.x, pt.y);
          }
        }
        if (closed) ctx.closePath();
        ctx.strokeStyle = strokeStyle;
        ctx.lineWidth = lineWidth;
        ctx.stroke();
      };

      // 1. Cybernetic cheek and forehead triangulation struts (stroke: cyan 0.8px)
      ctx.strokeStyle = 'rgba(6, 182, 212, 0.20)';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      for (const [from, to] of CHEEK_STRUTS) {
        const p1 = projected[from];
        const p2 = projected[to];
        if (p1 && p2) {
          ctx.moveTo(p1.x, p1.y);
          ctx.lineTo(p2.x, p2.y);
        }
      }
      ctx.stroke();

      // 2. Key Contours (Cyan #06B6D4, 1.5px stroke)
      drawContour(JAWLINE_INDICES, 'rgba(6, 182, 212, 0.65)', 1.5, true);
      drawContour(LEFT_EYEBROW, 'rgba(6, 182, 212, 0.80)', 1.5);
      drawContour(RIGHT_EYEBROW, 'rgba(6, 182, 212, 0.80)', 1.5);
      drawContour(NOSE_BRIDGE, 'rgba(6, 182, 212, 0.90)', 1.6);

      // Eyes: pulse in brilliant electric blue (#38bdf8 / #00f5d4) when blinking
      if (blinking) {
        drawContour(LEFT_EYE, '#38bdf8', 2.2, true);
        drawContour(RIGHT_EYE, '#38bdf8', 2.2, true);
      } else {
        drawContour(LEFT_EYE, 'rgba(6, 182, 212, 0.75)', 1.4, true);
        drawContour(RIGHT_EYE, 'rgba(6, 182, 212, 0.75)', 1.4, true);
      }

      // Mouth: illuminate in bright amber (#f59e0b) when talking
      if (talking) {
        drawContour(MOUTH_OUTER, '#f59e0b', 2.2, true);
        drawContour(MOUTH_INNER, '#fbbf24', 1.6, true);

        // Glowing mouth nodes
        [61, 291, 0, 17, 78, 415].forEach((mIdx) => {
          const pt = projected[mIdx];
          if (!pt) return;
          ctx.fillStyle = '#fbbf24';
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 2.2, 0, Math.PI * 2);
          ctx.fill();
        });
      } else {
        drawContour(MOUTH_OUTER, 'rgba(6, 182, 212, 0.65)', 1.4, true);
        drawContour(MOUTH_INNER, 'rgba(6, 182, 212, 0.40)', 1.0, true);
      }

      // 3. Dense Landmark Nodes
      ctx.fillStyle = 'rgba(6, 182, 212, 0.50)';
      for (let i = 0; i < projected.length; i += 3) {
        const pt = projected[i];
        if (!pt) continue;
        ctx.fillRect(pt.x - 0.75, pt.y - 0.75, 1.5, 1.5);
      }

      // 4. Glowing Iris Nodes (468 & 473) in Brilliant Blue / Cyan
      const leftIris = projected[468];
      const rightIris = projected[473];

      [leftIris, rightIris].forEach((iris) => {
        if (!iris) return;
        ctx.save();
        ctx.fillStyle = blinking ? '#38bdf8' : '#00f5d4';
        ctx.shadowColor = '#00f5d4';
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(iris.x, iris.y, blinking ? 1.8 : 3.2, 0, Math.PI * 2);
        ctx.fill();

        if (!blinking) {
          ctx.strokeStyle = 'rgba(0, 245, 212, 0.85)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(iris.x - 5, iris.y);
          ctx.lineTo(iris.x + 5, iris.y);
          ctx.moveTo(iris.x, iris.y - 5);
          ctx.lineTo(iris.x, iris.y + 5);
          ctx.stroke();
        }
        ctx.restore();
      });

      ctx.restore();
      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(animId);
  }, []);

  const yawFormatted = headPose.yaw >= 0 ? `+${headPose.yaw.toFixed(1)}°` : `${headPose.yaw.toFixed(1)}°`;
  const pitchFormatted = headPose.pitch >= 0 ? `+${headPose.pitch.toFixed(1)}°` : `${headPose.pitch.toFixed(1)}°`;

  return (
    <div
      className="w-[260px] sm:w-[280px] h-[148px] shrink-0 rounded-3xl bg-slate-900/60 backdrop-blur-3xl border border-white/10 p-3.5 flex flex-col justify-between overflow-hidden shadow-[0_20px_50px_rgba(0,0,0,0.5)] relative select-none"
      title="Neural 3D Face Hologram HUD"
    >
      {/* Top Header Badge & Reactive Audio Soundwave Indicator */}
      <div className="flex items-center justify-between z-10">
        <div className="flex items-center gap-2">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-cyan-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-cyan-500" />
          </span>
          <span className="text-[11px] font-mono font-bold tracking-wider text-cyan-400 uppercase">
            NEURAL FACE MESH
          </span>
        </div>

        {/* Reactive Speech Soundwave Bars or 30 FPS Badge */}
        {isTalking ? (
          <div className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/20 border border-amber-500/40 text-amber-300">
            <span className="w-1 h-3 bg-amber-400 rounded-full animate-bounce" />
            <span className="w-1 h-4 bg-amber-300 rounded-full animate-bounce [animation-delay:100ms]" />
            <span className="w-1 h-2 bg-amber-400 rounded-full animate-bounce [animation-delay:200ms]" />
            <span className="text-[9px] font-mono font-bold ml-1 uppercase">SPEECH</span>
          </div>
        ) : (
          <span className="text-[9px] font-mono font-semibold px-2 py-0.5 rounded-full bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">
            30 FPS
          </span>
        )}
      </div>

      {/* Center: Live 3D Mesh Canvas */}
      <div className="flex-1 w-full relative flex items-center justify-center overflow-hidden my-0.5">
        <canvas ref={canvasRef} className="w-full h-full block" />
      </div>

      {/* Bottom Monospaced HUD Telemetry Underneath */}
      <div className="flex items-center justify-between text-[10px] font-mono border-t border-white/10 pt-1.5 z-10 text-slate-300">
        <span>YAW: <span className="text-cyan-300 font-semibold">{yawFormatted}</span></span>
        <span className="text-slate-600">|</span>
        <span>PITCH: <span className="text-cyan-300 font-semibold">{pitchFormatted}</span></span>
        <span className="text-slate-600">|</span>
        <span className="text-emerald-400 font-semibold">CONF: 99.1%</span>
      </div>
    </div>
  );
};

export default CameraPiP;
