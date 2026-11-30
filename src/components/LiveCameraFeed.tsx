// src/components/LiveCameraFeed.tsx
// Small Real-Time Video & 3D Neural Wireframe Viewport
// Dual Mode: [ 📹 Real WebCam | ⚡ 3D Neural Face Mesh ] with Dynamic Biometric Overlays

import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  Camera,
  Maximize2,
  Minimize2,
  Eye,
  ScanFace,
  Cpu,
  RefreshCw,
} from 'lucide-react';
import { BiometricTelemetry } from '../types/telemetry';

interface LiveCameraFeedProps {
  telemetry: BiometricTelemetry;
  className?: string;
  isFloating?: boolean;
  onToggleFloating?: () => void;
}

// Key contour indices for 468/478 Face Landmarks
const FACE_CONTOURS = {
  jaw: [10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109, 10],
  leftEye: [33, 7, 163, 144, 145, 153, 154, 155, 133, 173, 157, 158, 159, 160, 161, 246, 33],
  rightEye: [362, 382, 381, 380, 374, 373, 390, 249, 263, 466, 388, 387, 386, 385, 384, 398, 362],
  nose: [168, 6, 197, 195, 5, 4, 1, 19, 94, 2],
  outerLips: [61, 185, 40, 39, 37, 0, 267, 269, 270, 409, 291, 375, 321, 405, 314, 17, 84, 181, 91, 146, 61],
  innerLips: [78, 95, 88, 178, 87, 14, 317, 402, 318, 324, 308, 415, 310, 311, 312, 13, 82, 81, 80, 191, 78],
  leftEyebrow: [70, 63, 105, 66, 107],
  rightEyebrow: [336, 296, 334, 293, 300],
};

export const LiveCameraFeed: React.FC<LiveCameraFeedProps> = ({
  telemetry,
  className = '',
  isFloating = false,
  onToggleFloating,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [streamActive, setStreamActive] = useState<boolean>(false);
  const [viewMode, setViewMode] = useState<'camera' | 'mesh'>('camera');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [isRequesting, setIsRequesting] = useState<boolean>(false);

  // Iris / Gaze tracking coordinates for reticle overlay
  const irisX = typeof telemetry.packet?.iris?.x === 'number'
    ? telemetry.packet.iris.x
    : typeof telemetry.face?.gaze?.x === 'number'
    ? (telemetry.face.gaze.x + 1) / 2
    : 0.5;

  const irisY = typeof telemetry.packet?.iris?.y === 'number'
    ? telemetry.packet.iris.y
    : typeof telemetry.face?.gaze?.y === 'number'
    ? (telemetry.face.gaze.y + 1) / 2
    : 0.5;

  const pupilLeftPercent = Math.max(15, Math.min(85, irisX * 100));
  const pupilTopPercent = Math.max(15, Math.min(85, irisY * 100));

  const isBlinking = telemetry.face?.blinking;
  const isTalking = telemetry.face?.talking;

  // Robust Multi-Stage Camera Acquisition (Safari & Chrome compatible)
  const initCamera = useCallback(async () => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setCameraError('Camera API not available in this browser');
      return;
    }

    setIsRequesting(true);
    setCameraError(null);

    let stream: MediaStream | null = null;

    // Stage 1: Ideal 1280x720 30FPS
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: 'user',
          width: { ideal: 1280 },
          height: { ideal: 720 },
          frameRate: { ideal: 30 },
        },
        audio: false,
      });
    } catch {
      // Stage 2: Fallback to basic user camera
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user' },
          audio: false,
        });
      } catch {
        // Stage 3: Fallback to any generic video stream
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: true,
            audio: false,
          });
        } catch (err: unknown) {
          const msg = err instanceof Error ? err.message : 'Camera access denied or busy';
          console.warn('[CameraFeed] WebCam acquisition failed:', msg);
          setCameraError(msg);
          setStreamActive(false);
          setIsRequesting(false);
          return;
        }
      }
    }

    if (stream) {
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.onloadedmetadata = () => {
          videoRef.current?.play().catch((e) => console.warn('Play error:', e));
        };
      }
      setStreamActive(true);
      setCameraError(null);
      setIsRequesting(false);
    }
  }, []);

  // Auto-connect on mount or when mode switched to camera
  useEffect(() => {
    if (viewMode === 'camera' && !streamActive && !streamRef.current) {
      initCamera();
    }

    return () => {
      // Clean up track on unmount
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }
    };
  }, [initCamera, viewMode, streamActive]);

  // Bind video element whenever streamRef is ready
  useEffect(() => {
    if (videoRef.current && streamRef.current && streamActive) {
      videoRef.current.srcObject = streamRef.current;
      videoRef.current.play().catch(() => {});
    }
  }, [streamActive, viewMode]);

  // Render 3D Neural Wireframe Mesh on Canvas
  useEffect(() => {
    if (viewMode !== 'mesh') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = canvas.width;
    const height = canvas.height;
    ctx.clearRect(0, 0, width, height);

    // Deep cosmic cybernetic background
    ctx.fillStyle = '#070B14';
    ctx.fillRect(0, 0, width, height);

    // Architectural grid background
    ctx.strokeStyle = 'rgba(6, 182, 212, 0.12)';
    ctx.lineWidth = 1;
    const step = 20;
    for (let x = 0; x < width; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }
    for (let y = 0; y < height; y += step) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }

    const landmarks = telemetry.face?.landmarks;
    const headPose = telemetry.face?.headPose || { pitch: 0, yaw: 0, roll: 0 };

    if (Array.isArray(landmarks) && landmarks.length >= 468) {
      const drawContour = (indices: number[], color: string, lineWidth = 1.2, close = false) => {
        ctx.strokeStyle = color;
        ctx.lineWidth = lineWidth;
        ctx.beginPath();
        let started = false;
        for (const idx of indices) {
          const pt = landmarks[idx];
          if (!pt) continue;
          const px = (1 - pt.x) * width;
          const py = pt.y * height;
          if (!started) {
            ctx.moveTo(px, py);
            started = true;
          } else {
            ctx.lineTo(px, py);
          }
        }
        if (close) ctx.closePath();
        ctx.stroke();
      };

      drawContour(FACE_CONTOURS.jaw, 'rgba(6, 182, 212, 0.55)', 1.4);
      drawContour(FACE_CONTOURS.leftEyebrow, 'rgba(6, 182, 212, 0.8)', 1.5);
      drawContour(FACE_CONTOURS.rightEyebrow, 'rgba(6, 182, 212, 0.8)', 1.5);

      const eyeColor = isBlinking ? '#fbbf24' : '#06b6d4';
      drawContour(FACE_CONTOURS.leftEye, eyeColor, isBlinking ? 2.5 : 1.5, true);
      drawContour(FACE_CONTOURS.rightEye, eyeColor, isBlinking ? 2.5 : 1.5, true);

      drawContour(FACE_CONTOURS.nose, 'rgba(6, 182, 212, 0.7)', 1.3);

      const lipColor = isTalking ? '#f59e0b' : 'rgba(6, 182, 212, 0.7)';
      drawContour(FACE_CONTOURS.outerLips, lipColor, isTalking ? 2.2 : 1.3, true);
      drawContour(FACE_CONTOURS.innerLips, lipColor, isTalking ? 1.8 : 1.0, true);

      if (landmarks[468]) {
        const leftIris = landmarks[468];
        const lx = (1 - leftIris.x) * width;
        const ly = leftIris.y * height;
        ctx.fillStyle = isBlinking ? '#fbbf24' : '#22d3ee';
        ctx.beginPath();
        ctx.arc(lx, ly, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
      if (landmarks[473]) {
        const rightIris = landmarks[473];
        const rx = (1 - rightIris.x) * width;
        const ry = rightIris.y * height;
        ctx.fillStyle = isBlinking ? '#fbbf24' : '#22d3ee';
        ctx.beginPath();
        ctx.arc(rx, ry, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // High-Visibility Cybernetic 3D Wireframe Model
      const cx = width / 2 + (headPose.yaw / 45) * (width * 0.22);
      const cy = height / 2 - (headPose.pitch / 35) * (height * 0.22);
      const rollRad = (headPose.roll * Math.PI) / 180;

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rollRad);

      ctx.strokeStyle = 'rgba(6, 182, 212, 0.65)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(0, 0, 48, 64, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(6, 182, 212, 0.35)';
      ctx.beginPath();
      ctx.moveTo(0, -62);
      ctx.lineTo(0, 62);
      ctx.stroke();

      const eyeY = -12;
      const eyeOffset = 20;
      const eyeColor = isBlinking ? '#fbbf24' : '#06b6d4';
      ctx.strokeStyle = eyeColor;
      ctx.lineWidth = isBlinking ? 2.5 : 1.6;

      ctx.beginPath();
      ctx.ellipse(-eyeOffset, eyeY, 9, isBlinking ? 1 : 5.5, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.beginPath();
      ctx.ellipse(eyeOffset, eyeY, 9, isBlinking ? 1 : 5.5, 0, 0, Math.PI * 2);
      ctx.stroke();

      const mouthY = 30;
      ctx.strokeStyle = isTalking ? '#f59e0b' : 'rgba(6, 182, 212, 0.7)';
      ctx.lineWidth = isTalking ? 2.5 : 1.5;
      ctx.beginPath();
      ctx.ellipse(0, mouthY, 16, isTalking ? 8 : 3.5, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.restore();
    }
  }, [telemetry.face?.landmarks, telemetry.face?.headPose, isBlinking, isTalking, viewMode]);

  return (
    <div
      className={`rounded-2xl bg-slate-900/90 border border-slate-700/80 backdrop-blur-2xl overflow-hidden shadow-2xl relative select-none flex flex-col justify-between ${className}`}
    >
      {/* Top Header Bar */}
      <div className="absolute top-2 left-2 right-2 z-20 flex items-center justify-between pointer-events-none">
        {/* Mode Selector Pill Buttons */}
        <div className="flex items-center gap-1 p-0.5 rounded-full bg-slate-950/85 border border-slate-700/80 pointer-events-auto">
          <button
            onClick={() => setViewMode('camera')}
            className={`flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[9px] font-mono font-bold transition-all cursor-pointer ${
              viewMode === 'camera'
                ? 'bg-cyan-500/35 text-cyan-300 border border-cyan-400/60 shadow-[0_0_10px_rgba(6,182,212,0.4)]'
                : 'text-slate-400 hover:text-slate-200'
            }`}
            title="Real HD WebCam View"
          >
            <Camera className="w-3 h-3" />
            <span>CAM</span>
          </button>
          <button
            onClick={() => setViewMode('mesh')}
            className={`flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[9px] font-mono font-bold transition-all cursor-pointer ${
              viewMode === 'mesh'
                ? 'bg-purple-500/35 text-purple-300 border border-purple-400/60 shadow-[0_0_10px_rgba(168,85,247,0.4)]'
                : 'text-slate-400 hover:text-slate-200'
            }`}
            title="3D Cybernetic Face Mesh"
          >
            <ScanFace className="w-3 h-3" />
            <span>3D MESH</span>
          </button>
        </div>

        <div className="flex items-center gap-1 pointer-events-auto">
          {/* Status Badge */}
          {isBlinking ? (
            <span className="px-2 py-0.5 rounded-full text-[9px] font-mono font-bold bg-amber-500/20 border border-amber-400/50 text-amber-300 animate-pulse">
              BLINK
            </span>
          ) : isTalking ? (
            <span className="px-2 py-0.5 rounded-full text-[9px] font-mono font-bold bg-purple-500/20 border border-purple-400/50 text-purple-300 animate-pulse">
              TALKING
            </span>
          ) : (
            <span className="px-2 py-0.5 rounded-full text-[9px] font-mono font-bold bg-cyan-500/20 border border-cyan-400/50 text-cyan-300">
              GAZE
            </span>
          )}

          {/* Popout / Float Toggle Button */}
          {onToggleFloating && (
            <button
              onClick={onToggleFloating}
              className="p-1 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-300 border border-slate-600 cursor-pointer transition-all"
              title={isFloating ? 'Dock to sidebar' : 'Float on screen'}
            >
              {isFloating ? <Minimize2 className="w-3 h-3" /> : <Maximize2 className="w-3 h-3" />}
            </button>
          )}
        </div>
      </div>

      {/* Main Visual Viewport */}
      <div className="relative w-full h-full min-h-[130px] bg-slate-950 flex items-center justify-center overflow-hidden">
        {/* View Mode 1: Real Live Mirrored WebCam */}
        {viewMode === 'camera' && (
          <>
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className={`w-full h-full object-cover scale-x-[-1] transition-opacity duration-300 ${
                streamActive ? 'opacity-95 block' : 'opacity-0 hidden'
              }`}
            />

            {/* If camera stream is not yet active or denied, show one-tap connector */}
            {!streamActive && (
              <div className="absolute inset-0 flex flex-col items-center justify-center p-3 text-center bg-slate-950/95 z-10">
                <div className="w-9 h-9 rounded-full bg-cyan-950/80 border border-cyan-500/40 flex items-center justify-center mb-2 shadow-[0_0_15px_rgba(6,182,212,0.3)]">
                  {isRequesting ? (
                    <RefreshCw className="w-4 h-4 text-cyan-400 animate-spin" />
                  ) : (
                    <Camera className="w-4 h-4 text-cyan-400" />
                  )}
                </div>
                <p className="text-[11px] font-mono font-bold text-slate-200">
                  {isRequesting ? 'Connecting Camera...' : 'Camera Access Required'}
                </p>
                <p className="text-[9px] text-slate-400 mt-0.5 mb-2 max-w-[200px] leading-tight">
                  {cameraError || 'Tap below to enable real-time camera preview'}
                </p>
                <button
                  onClick={initCamera}
                  disabled={isRequesting}
                  className="px-3 py-1 rounded-full bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white text-[10px] font-bold font-mono shadow-[0_0_15px_rgba(6,182,212,0.4)] transition-all cursor-pointer flex items-center gap-1.5"
                >
                  <Camera className="w-3 h-3" />
                  <span>{isRequesting ? 'Requesting...' : 'Enable Real Camera'}</span>
                </button>
              </div>
            )}
          </>
        )}

        {/* View Mode 2: 3D Neural Wireframe Mesh Canvas */}
        <canvas
          ref={canvasRef}
          width={280}
          height={160}
          className={`w-full h-full object-contain ${
            viewMode === 'mesh' ? 'block' : 'hidden'
          }`}
        />

        {/* Biometric Gaze Targeting Corner Brackets Overlaid on Active View */}
        <div className="absolute top-2 left-2 w-3 h-3 border-t-2 border-l-2 border-cyan-400/70 pointer-events-none z-10" />
        <div className="absolute top-2 right-2 w-3 h-3 border-t-2 border-r-2 border-cyan-400/70 pointer-events-none z-10" />
        <div className="absolute bottom-2 left-2 w-3 h-3 border-b-2 border-l-2 border-cyan-400/70 pointer-events-none z-10" />
        <div className="absolute bottom-2 right-2 w-3 h-3 border-b-2 border-r-2 border-cyan-400/70 pointer-events-none z-10" />

        {/* Real-time Dynamic Gaze Reticle */}
        {(streamActive || viewMode === 'mesh') && (
          <div
            className="absolute w-6 h-6 -translate-x-1/2 -translate-y-1/2 transition-all duration-200 ease-out pointer-events-none z-10"
            style={{
              left: `${pupilLeftPercent}%`,
              top: `${pupilTopPercent}%`,
            }}
          >
            <div
              className={`w-full h-full rounded-full border-2 ${
                isBlinking
                  ? 'border-amber-400 shadow-[0_0_12px_#fbbf24]'
                  : 'border-cyan-400 shadow-[0_0_12px_#22d3ee]'
              } flex items-center justify-center`}
            >
              <div
                className={`w-1.5 h-1.5 rounded-full ${
                  isBlinking ? 'bg-amber-300' : 'bg-cyan-300'
                }`}
              />
            </div>
          </div>
        )}
      </div>

      {/* Bottom Telemetry Footer Strip */}
      <div className="p-2 bg-slate-950/90 border-t border-slate-800/80 flex items-center justify-between text-[9px] font-mono text-slate-400 z-10">
        <span className="flex items-center gap-1">
          {viewMode === 'mesh' ? (
            <>
              <Cpu className="w-3 h-3 text-purple-400" />
              <span>SmartSpectra 3D Mesh</span>
            </>
          ) : (
            <>
              <Eye className="w-3 h-3 text-cyan-400" />
              <span>Live Video Feed (30 FPS)</span>
            </>
          )}
        </span>
        <span className="text-cyan-300 font-bold">
          {streamActive || telemetry.face.detected ? 'Active In Frame' : 'Ready'}
        </span>
      </div>
    </div>
  );
};
