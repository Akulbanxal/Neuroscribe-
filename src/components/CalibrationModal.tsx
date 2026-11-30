// src/components/CalibrationModal.tsx
// Interactive 5-Second "One-Look" Calibration Flow & Live Blink Threshold Tuner
// Vision-OS Deep Frost Design System

import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Target,
  CheckCircle2,
  Sliders,
  Eye,
  X,
  Sparkles,
} from 'lucide-react';
import { BiometricTelemetry, CalibrationOffset } from '../types/telemetry';

interface CalibrationModalProps {
  isOpen: boolean;
  onClose: () => void;
  telemetry: BiometricTelemetry;
  currentCalibration: CalibrationOffset;
  onSaveCalibration: (cal: CalibrationOffset) => void;
}

interface TargetPoint {
  label: string;
  xPercent: number; // 0 to 100
  yPercent: number; // 0 to 100
  durationMs: number;
}

const CALIBRATION_POINTS: TargetPoint[] = [
  { label: 'Look at the Center Target (Resting Neutral)', xPercent: 50, yPercent: 50, durationMs: 1200 },
  { label: 'Look at Top-Left Target', xPercent: 18, yPercent: 20, durationMs: 1000 },
  { label: 'Look at Top-Right Target', xPercent: 82, yPercent: 20, durationMs: 1000 },
  { label: 'Look at Bottom-Left Target', xPercent: 18, yPercent: 80, durationMs: 1000 },
  { label: 'Look at Bottom-Right Target', xPercent: 82, yPercent: 80, durationMs: 1000 },
];

export const CalibrationModal: React.FC<CalibrationModalProps> = ({
  isOpen,
  onClose,
  telemetry,
  currentCalibration,
  onSaveCalibration,
}) => {
  const [step, setStep] = useState<'intro' | 'calibrating' | 'complete'>('intro');
  const [pointIndex, setPointIndex] = useState<number>(0);

  // Blink Threshold Tuner state
  const [blinkMinMs, setBlinkMinMs] = useState<number>(() => currentCalibration.blinkMinMs || 350);
  const [blinkMaxMs, setBlinkMaxMs] = useState<number>(() => currentCalibration.blinkMaxMs || 850);

  // Live blink test state
  const [testBlinkDuration, setTestBlinkDuration] = useState<number>(0);
  const [testBlinkStatus, setTestBlinkStatus] = useState<string>('Ready for test blink');
  const blinkStartRef = useRef<number | null>(null);

  // Samples collected during calibration
  const collectedSamplesRef = useRef<{
    neutralYaw: number[];
    neutralPitch: number[];
    minX: number[];
    maxX: number[];
    minY: number[];
    maxY: number[];
  }>({
    neutralYaw: [],
    neutralPitch: [],
    minX: [],
    maxX: [],
    minY: [],
    maxY: [],
  });

  // Reset when modal opens
  useEffect(() => {
    if (isOpen) {
      setStep('intro');
      setPointIndex(0);
      setBlinkMinMs(currentCalibration.blinkMinMs || 350);
      setBlinkMaxMs(currentCalibration.blinkMaxMs || 850);
    }
  }, [isOpen, currentCalibration]);

  // Calibration sequence timer
  useEffect(() => {
    if (step !== 'calibrating') return;

    let point = 0;
    setPointIndex(0);
    collectedSamplesRef.current = {
      neutralYaw: [],
      neutralPitch: [],
      minX: [],
      maxX: [],
      minY: [],
      maxY: [],
    };

    const interval = setInterval(() => {
      point++;
      if (point < CALIBRATION_POINTS.length) {
        setPointIndex(point);
      } else {
        clearInterval(interval);
        finishCalibration();
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [step]);

  // Real-time sample recording during calibration
  useEffect(() => {
    if (step !== 'calibrating') return;

    const irisX = telemetry.packet?.iris?.x ?? (telemetry.face?.gaze?.x ? (telemetry.face.gaze.x + 1) / 2 : 0.5);
    const irisY = telemetry.packet?.iris?.y ?? (telemetry.face?.gaze?.y ? (telemetry.face.gaze.y + 1) / 2 : 0.5);
    const yaw = telemetry.face?.headPose?.yaw ?? 0;
    const pitch = telemetry.face?.headPose?.pitch ?? 0;

    const samples = collectedSamplesRef.current;
    if (pointIndex === 0) {
      // Center
      samples.neutralYaw.push(yaw);
      samples.neutralPitch.push(pitch);
    } else if (pointIndex === 1) {
      // Top-Left
      samples.minX.push(irisX);
      samples.minY.push(irisY);
    } else if (pointIndex === 2) {
      // Top-Right
      samples.maxX.push(irisX);
      samples.minY.push(irisY);
    } else if (pointIndex === 3) {
      // Bottom-Left
      samples.minX.push(irisX);
      samples.maxY.push(irisY);
    } else if (pointIndex === 4) {
      // Bottom-Right
      samples.maxX.push(irisX);
      samples.maxY.push(irisY);
    }
  }, [step, pointIndex, telemetry]);

  const finishCalibration = useCallback(() => {
    const samples = collectedSamplesRef.current;
    const avg = (arr: number[], fallback: number) =>
      arr.length > 0 ? arr.reduce((a, b) => a + b, 0) / arr.length : fallback;

    const neutralYaw = avg(samples.neutralYaw, 0);
    const neutralPitch = avg(samples.neutralPitch, 0);

    const minX = Math.max(0.1, Math.min(0.45, avg(samples.minX, 0.35)));
    const maxX = Math.max(0.55, Math.min(0.9, avg(samples.maxX, 0.65)));
    const minY = Math.max(0.1, Math.min(0.45, avg(samples.minY, 0.35)));
    const maxY = Math.max(0.55, Math.min(0.9, avg(samples.maxY, 0.65)));

    const newCalibration: CalibrationOffset = {
      yawOffset: Number(neutralYaw.toFixed(2)),
      pitchOffset: Number(neutralPitch.toFixed(2)),
      minX: Number(minX.toFixed(3)),
      maxX: Number(maxX.toFixed(3)),
      minY: Number(minY.toFixed(3)),
      maxY: Number(maxY.toFixed(3)),
      blinkMinMs,
      blinkMaxMs,
    };

    onSaveCalibration(newCalibration);
    try {
      localStorage.setItem('neuroscribe_calibration', JSON.stringify(newCalibration));
    } catch {
      // ignore
    }

    setStep('complete');
  }, [blinkMinMs, blinkMaxMs, onSaveCalibration]);

  // Live Blink Detection Tester
  useEffect(() => {
    const isBlinking = telemetry.face?.blinking;
    const now = performance.now();

    if (isBlinking) {
      if (blinkStartRef.current === null) {
        blinkStartRef.current = now;
      } else {
        const dur = Math.round(now - blinkStartRef.current);
        setTestBlinkDuration(dur);
      }
    } else {
      if (blinkStartRef.current !== null) {
        const dur = Math.round(now - blinkStartRef.current);
        setTestBlinkDuration(dur);
        blinkStartRef.current = null;

        if (dur < blinkMinMs) {
          setTestBlinkStatus(`Involuntary Blink (${dur}ms < ${blinkMinMs}ms threshold)`);
        } else if (dur >= blinkMinMs && dur <= blinkMaxMs) {
          setTestBlinkStatus(`✓ Valid Intentional Selection Click! (${dur}ms)`);
        } else {
          setTestBlinkStatus(`Long Hold / Rest (${dur}ms > ${blinkMaxMs}ms)`);
        }
      }
    }
  }, [telemetry.face?.blinking, blinkMinMs, blinkMaxMs]);

  if (!isOpen) return null;

  const currentPoint = CALIBRATION_POINTS[pointIndex] || CALIBRATION_POINTS[0];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/80 backdrop-blur-xl animate-in fade-in duration-200 select-none">
      <div className="relative w-full max-w-2xl rounded-3xl bg-slate-900/95 border border-slate-700/80 shadow-[0_30px_90px_rgba(0,0,0,0.85)] p-6 sm:p-8 text-slate-100 overflow-hidden">
        {/* Ambient cyan glow */}
        <div className="absolute -top-16 -right-16 w-48 h-48 bg-cyan-500/10 rounded-full blur-3xl pointer-events-none" />

        {/* Modal Header */}
        <div className="flex items-center justify-between pb-4 mb-5 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-cyan-500/20 border border-cyan-400/40 text-cyan-400 shadow-[0_0_15px_rgba(6,182,212,0.3)]">
              <Target className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-xl font-black tracking-tight text-white flex items-center gap-2">
                <span>Interactive Gaze Calibration</span>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-cyan-950/80 text-cyan-300 border border-cyan-500/40">
                  5-Second Flow
                </span>
              </h2>
              <p className="text-xs text-slate-400 font-mono">
                Adapts spatial AAC deadbands to your exact posture & screen distance
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-400 hover:text-white border border-slate-700 transition-all cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* STEP 1: INTRO & BLINK THRESHOLD TUNER */}
        {step === 'intro' && (
          <div className="space-y-6">
            <div className="p-4 rounded-2xl bg-slate-950/70 border border-slate-800/80 text-xs text-slate-300 space-y-2 leading-relaxed">
              <p className="font-bold text-white text-sm flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-cyan-400" />
                <span>How the 5-Second Calibration Works:</span>
              </p>
              <p>
                A luminous target will guide your eyes across 5 calibration points on the screen (Center, Top-Left, Top-Right, Bottom-Left, Bottom-Right). Keep your head naturally relaxed and track each target for 1 second.
              </p>
            </div>

            {/* Live Blink Threshold Tuner */}
            <div className="p-4 rounded-2xl bg-slate-950/70 border border-slate-800/80 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-bold text-white uppercase tracking-wider font-mono">
                  <Sliders className="w-4 h-4 text-cyan-400" />
                  <span>Blink Duration Tuner (Activation Window)</span>
                </div>
                <span className="text-xs font-mono text-cyan-400 font-bold">
                  {blinkMinMs}ms – {blinkMaxMs}ms
                </span>
              </div>

              {/* Min Threshold Slider */}
              <div>
                <div className="flex justify-between text-[11px] font-mono text-slate-400 mb-1">
                  <span>Minimum Selection Hold (Filters Natural Blinks)</span>
                  <span className="text-slate-200">{blinkMinMs} ms</span>
                </div>
                <input
                  type="range"
                  min="200"
                  max="500"
                  step="25"
                  value={blinkMinMs}
                  onChange={(e) => setBlinkMinMs(Number(e.target.value))}
                  className="w-full accent-cyan-400 cursor-pointer h-1.5 bg-slate-800 rounded-lg"
                />
              </div>

              {/* Max Threshold Slider */}
              <div>
                <div className="flex justify-between text-[11px] font-mono text-slate-400 mb-1">
                  <span>Maximum Selection Hold (Above this = Long Hold / Undo)</span>
                  <span className="text-slate-200">{blinkMaxMs} ms</span>
                </div>
                <input
                  type="range"
                  min="650"
                  max="1200"
                  step="50"
                  value={blinkMaxMs}
                  onChange={(e) => setBlinkMaxMs(Number(e.target.value))}
                  className="w-full accent-cyan-400 cursor-pointer h-1.5 bg-slate-800 rounded-lg"
                />
              </div>

              {/* Live Blink Tester Box */}
              <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <Eye className="w-4 h-4 text-cyan-400" />
                  <div>
                    <div className="text-[11px] font-mono font-bold text-slate-200">
                      {testBlinkStatus}
                    </div>
                    <div className="text-[10px] font-mono text-slate-400">
                      Blink hold: {testBlinkDuration} ms
                    </div>
                  </div>
                </div>

                <div className={`px-2.5 py-1 rounded-full text-[10px] font-mono font-bold border ${
                  testBlinkDuration >= blinkMinMs && testBlinkDuration <= blinkMaxMs
                    ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/50 shadow-[0_0_10px_#10b981]'
                    : 'bg-slate-800 text-slate-400 border-slate-700'
                }`}>
                  {testBlinkDuration >= blinkMinMs && testBlinkDuration <= blinkMaxMs ? 'TRIGGER' : 'IDLE'}
                </div>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex justify-end gap-3 pt-2">
              <button
                onClick={onClose}
                className="px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={() => setStep('calibrating')}
                className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-cyan-400 via-blue-500 to-indigo-500 text-white text-xs font-bold tracking-wide shadow-[0_0_20px_rgba(34,211,238,0.4)] hover:brightness-110 active:scale-95 cursor-pointer flex items-center gap-2"
              >
                <Target className="w-4 h-4" />
                <span>Start 5-Second Calibration</span>
              </button>
            </div>
          </div>
        )}

        {/* STEP 2: ACTIVE 5-SECOND ONE-LOOK CALIBRATION SEQUENCE */}
        {step === 'calibrating' && (
          <div className="relative h-72 w-full rounded-2xl bg-slate-950 border border-slate-800 overflow-hidden flex flex-col items-center justify-between p-4">
            {/* Top Prompt */}
            <div className="text-center z-20">
              <span className="text-xs font-mono font-bold text-cyan-400 uppercase tracking-widest block">
                Point {pointIndex + 1} of 5
              </span>
              <h3 className="text-base font-extrabold text-white mt-0.5">
                {currentPoint.label}
              </h3>
            </div>

            {/* Target Reticle moving smoothly across 5 points */}
            <div
              className="absolute w-12 h-12 -translate-x-1/2 -translate-y-1/2 transition-all duration-700 ease-out z-30 pointer-events-none"
              style={{
                left: `${currentPoint.xPercent}%`,
                top: `${currentPoint.yPercent}%`,
              }}
            >
              <div className="relative w-full h-full flex items-center justify-center">
                <div className="absolute inset-0 rounded-full border-2 border-cyan-400 animate-ping opacity-75" />
                <div className="absolute inset-0 rounded-full border-2 border-cyan-400 shadow-[0_0_25px_#22d3ee]" />
                <div className="w-3 h-3 rounded-full bg-cyan-300 shadow-[0_0_10px_#22d3ee]" />
              </div>
            </div>

            {/* Subtle cross grid */}
            <div className="absolute inset-0 opacity-10 pointer-events-none bg-[radial-gradient(#38bdf8_1px,transparent_1px)] [background-size:16px_16px]" />

            {/* Progress bar at bottom */}
            <div className="w-full z-20">
              <div className="flex justify-between text-[10px] font-mono text-slate-400 mb-1">
                <span>Sampling gaze coordinates...</span>
                <span>{((pointIndex + 1) / 5) * 100}%</span>
              </div>
              <div className="h-1.5 w-full bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-cyan-400 to-blue-500 transition-all duration-300"
                  style={{ width: `${((pointIndex + 1) / 5) * 100}%` }}
                />
              </div>
            </div>
          </div>
        )}

        {/* STEP 3: COMPLETE CONFIRMATION */}
        {step === 'complete' && (
          <div className="text-center py-6 space-y-4">
            <div className="w-16 h-16 rounded-3xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-400 flex items-center justify-center mx-auto shadow-[0_0_25px_rgba(16,185,129,0.35)] animate-bounce">
              <CheckCircle2 className="w-8 h-8" />
            </div>

            <div>
              <h3 className="text-xl font-black text-white">Calibration Successful!</h3>
              <p className="text-xs text-slate-300 mt-1 max-w-md mx-auto leading-relaxed">
                Neutral resting pose and iris bounding box limits normalized. Your 3x2 AAC grid is now customized to your exact posture.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 max-w-md mx-auto text-[11px] font-mono text-slate-300 text-left pt-2">
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                <span className="text-slate-400 block">Pitch Offset:</span>
                <span className="text-cyan-400 font-bold">{telemetry.face?.headPose?.pitch.toFixed(1)}°</span>
              </div>
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                <span className="text-slate-400 block">Yaw Offset:</span>
                <span className="text-cyan-400 font-bold">{telemetry.face?.headPose?.yaw.toFixed(1)}°</span>
              </div>
            </div>

            <div className="pt-4">
              <button
                onClick={onClose}
                className="px-8 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs tracking-wider shadow-[0_0_20px_rgba(16,185,129,0.4)] cursor-pointer active:scale-95 transition-all"
              >
                APPLY & RESUME COMMUNICATOR
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
