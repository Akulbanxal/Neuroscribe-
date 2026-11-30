// src/components/SensorHUD.tsx
// Sensor & Gaze Telemetry HUD Sidebar (Fixed 280px width)
// High-tech biometric eye camera reticle + Session Status checklist + Live Camera Feed at bottom

import React, { useMemo } from 'react';
import { Eye, Activity, CheckCircle2 } from 'lucide-react';
import { BiometricTelemetry, BlinkProgress } from '../types/telemetry';
import { LiveCameraFeed } from './LiveCameraFeed';

interface SensorHUDProps {
  telemetry: BiometricTelemetry;
  blinkProgress?: BlinkProgress;
  isCameraFloating?: boolean;
  onToggleCameraFloating?: () => void;
}

export const SensorHUD: React.FC<SensorHUDProps> = ({
  telemetry,
  blinkProgress,
  isCameraFloating = false,
  onToggleCameraFloating,
}) => {
  const { connected, face, vitals } = telemetry;

  // Iris / Gaze coordinates clamped to 0.0 - 1.0 (defaults to center 0.5, 0.5)
  const irisX = typeof telemetry.packet?.iris?.x === 'number'
    ? telemetry.packet.iris.x
    : typeof face?.gaze?.x === 'number'
    ? (face.gaze.x + 1) / 2
    : 0.5;

  const irisY = typeof telemetry.packet?.iris?.y === 'number'
    ? telemetry.packet.iris.y
    : typeof face?.gaze?.y === 'number'
    ? (face.gaze.y + 1) / 2
    : 0.5;

  // Calculate reticle dot position in percentage (15% to 85% range)
  const pupilLeftPercent = Math.max(15, Math.min(85, irisX * 100));
  const pupilTopPercent = Math.max(15, Math.min(85, irisY * 100));

  const isBlinking = face?.blinking || (blinkProgress?.blinkProgress ?? 0) > 0.15;
  const confidencePercent = connected && face?.detected ? 98 : connected ? 85 : 0;

  // Generate dynamic sparkline path from vitals / respiratory trace
  const sparklinePath = useMemo(() => {
    const trace = vitals?.respiratoryTrace ?? 0.5;
    const points: [number, number][] = [];
    const width = 230;
    const height = 24;
    const count = 16;
    for (let i = 0; i <= count; i++) {
      const x = (i / count) * width;
      // Synthesize harmonic waveform biased by actual respiratory trace
      const angle = (i / count) * Math.PI * 4;
      const wave = Math.sin(angle) * 0.4 + Math.sin(angle * 2.3) * 0.2;
      const y = height / 2 - wave * (height * 0.4) * (0.8 + trace * 0.4);
      points.push([x, Math.max(2, Math.min(height - 2, y))]);
    }
    return `M ${points.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' L ')}`;
  }, [vitals?.respiratoryTrace, telemetry.timestampUs]);

  return (
    <aside className="w-full h-full flex flex-col gap-3 select-none overflow-hidden">
      {/* 1. "Gaze Tracking" Module */}
      <div className="flex-1 min-h-[190px] rounded-2xl bg-slate-900/80 border border-slate-700/80 backdrop-blur-2xl p-3.5 flex flex-col justify-between shadow-2xl relative overflow-hidden">
        {/* Subtle cyan ambient internal glow */}
        <div className="absolute -top-10 -left-10 w-32 h-32 bg-cyan-500/10 rounded-full blur-2xl pointer-events-none" />

        {/* Header */}
        <div className="flex items-center justify-between pb-2 border-b border-slate-800/80">
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-cyan-950/60 border border-cyan-500/30 text-cyan-400">
              <Eye className="w-4 h-4" />
            </div>
            <span className="text-sm font-bold text-white tracking-wide">Gaze Tracking</span>
          </div>

          <span className="flex items-center gap-1 text-[10px] font-mono font-semibold px-2 py-0.5 rounded-full bg-emerald-950/60 border border-emerald-500/40 text-emerald-400">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
            {isBlinking ? 'BLINK' : 'TRACKING'}
          </span>
        </div>

        {/* Center: High-Tech Biometric Eye Camera Reticle */}
        <div className="my-1.5 flex-1 min-h-[90px] rounded-xl bg-slate-950/90 border border-cyan-500/20 relative flex items-center justify-center overflow-hidden shadow-inner">
          {/* Subtle grid background */}
          <div
            className="absolute inset-0 opacity-15 pointer-events-none"
            style={{
              backgroundImage:
                'linear-gradient(to right, #06b6d4 1px, transparent 1px), linear-gradient(to bottom, #06b6d4 1px, transparent 1px)',
              backgroundSize: '20px 20px',
            }}
          />

          {/* Concentric radar rings */}
          <div className="absolute w-28 h-28 rounded-full border border-cyan-500/15" />
          <div className="absolute w-16 h-16 rounded-full border border-cyan-500/25 border-dashed animate-spin" style={{ animationDuration: '40s' }} />
          <div className="absolute w-8 h-8 rounded-full border border-cyan-400/30" />

          {/* Crosshairs */}
          <div className="absolute inset-x-0 h-[1px] bg-cyan-500/20 pointer-events-none" />
          <div className="absolute inset-y-0 w-[1px] bg-cyan-500/20 pointer-events-none" />

          {/* Corner targeting brackets */}
          <div className="absolute top-2 left-2 w-2.5 h-2.5 border-t-2 border-l-2 border-cyan-400/70" />
          <div className="absolute top-2 right-2 w-2.5 h-2.5 border-t-2 border-r-2 border-cyan-400/70" />
          <div className="absolute bottom-2 left-2 w-2.5 h-2.5 border-b-2 border-l-2 border-cyan-400/70" />
          <div className="absolute bottom-2 right-2 w-2.5 h-2.5 border-b-2 border-r-2 border-cyan-400/70" />

          {/* Live Dynamic Gaze Reticle / Pupil indicator */}
          <div
            className="absolute w-6 h-6 -translate-x-1/2 -translate-y-1/2 transition-all duration-200 ease-out pointer-events-none"
            style={{
              left: `${pupilLeftPercent}%`,
              top: `${pupilTopPercent}%`,
            }}
          >
            <div className={`absolute inset-0 rounded-full ${isBlinking ? 'bg-amber-400/40 animate-ping' : 'bg-cyan-400/30 animate-pulse'}`} />
            <div className={`w-full h-full rounded-full border-2 ${isBlinking ? 'border-amber-400' : 'border-cyan-400'} shadow-[0_0_12px_#22d3ee] flex items-center justify-center`}>
              <div className={`w-1.5 h-1.5 rounded-full ${isBlinking ? 'bg-amber-300' : 'bg-cyan-300'}`} />
            </div>
          </div>

          {/* Real-time coordinate overlay readout */}
          <div className="absolute bottom-1 left-2 right-2 flex items-center justify-between text-[9px] font-mono text-slate-400/80 pointer-events-none">
            <span>X: {irisX.toFixed(2)}</span>
            <span>Y: {irisY.toFixed(2)}</span>
            <span>HR: {vitals?.heartRate?.value || 72}</span>
          </div>
        </div>

        {/* Footer: Sparkline + Gaze Confidence Progress Bar */}
        <div className="space-y-1.5 pt-1.5 border-t border-slate-800/80">
          <div className="h-5 w-full flex items-center justify-center overflow-hidden">
            <svg className="w-full h-5" viewBox="0 0 230 24" fill="none">
              <path d={sparklinePath} stroke="#06b6d4" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>

          <div>
            <div className="flex items-center justify-between text-[10px] font-mono mb-1">
              <span className="text-slate-400">Gaze Confidence</span>
              <span className="font-bold text-emerald-400">{confidencePercent}%</span>
            </div>
            <div className="h-1.5 w-full bg-slate-800/90 rounded-full overflow-hidden p-0.5 border border-white/5">
              <div
                className="h-full bg-gradient-to-r from-emerald-500 via-teal-400 to-cyan-400 rounded-full transition-all duration-300 shadow-[0_0_8px_#10b981]"
                style={{ width: `${confidencePercent}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* 2. "Session Status" Module */}
      <div className="rounded-2xl bg-slate-900/80 border border-slate-700/80 backdrop-blur-2xl p-3 flex flex-col justify-between shadow-2xl relative overflow-hidden shrink-0">
        <div className="flex items-center gap-2 pb-2 border-b border-slate-800/80 mb-2">
          <div className="p-1 rounded-lg bg-emerald-950/60 border border-emerald-500/30 text-emerald-400">
            <Activity className="w-3.5 h-3.5" />
          </div>
          <span className="text-xs font-bold text-white tracking-wide">Session Status</span>
        </div>

        <div className="grid grid-cols-2 gap-1.5 text-[11px] font-medium">
          <div className="flex items-center justify-between p-1.5 rounded-lg bg-slate-950/50 border border-slate-800/70">
            <div className="flex items-center gap-1.5">
              <CheckCircle2 className="w-3 h-3 text-emerald-400 shrink-0" />
              <span className="text-slate-300 text-[10px]">Camera</span>
            </div>
            <span className="text-[9px] font-mono text-emerald-400">30 FPS</span>
          </div>

          <div className="flex items-center justify-between p-1.5 rounded-lg bg-slate-950/50 border border-slate-800/70">
            <div className="flex items-center gap-1.5">
              <CheckCircle2 className="w-3 h-3 text-emerald-400 shrink-0" />
              <span className="text-slate-300 text-[10px]">Gaze</span>
            </div>
            <span className="text-[9px] font-mono text-emerald-400">Locked</span>
          </div>

          <div className="flex items-center justify-between p-1.5 rounded-lg bg-slate-950/50 border border-slate-800/70">
            <div className="flex items-center gap-1.5">
              <CheckCircle2 className="w-3 h-3 text-emerald-400 shrink-0" />
              <span className="text-slate-300 text-[10px]">Target</span>
            </div>
            <span className="text-[9px] font-mono text-cyan-400">Nominal</span>
          </div>

          <div className="flex items-center justify-between p-1.5 rounded-lg bg-slate-950/50 border border-slate-800/70">
            <div className="flex items-center gap-1.5">
              <CheckCircle2 className="w-3 h-3 text-emerald-400 shrink-0" />
              <span className="text-slate-300 text-[10px]">Voice</span>
            </div>
            <span className="text-[9px] font-mono text-purple-400">Ready</span>
          </div>
        </div>
      </div>

      {/* 3. Small Live Real-Time Video Preview (Docked at Bottom of Sidebar) */}
      {!isCameraFloating && (
        <div className="h-40 w-full shrink-0">
          <LiveCameraFeed
            telemetry={telemetry}
            className="w-full h-full"
            isFloating={false}
            onToggleFloating={onToggleCameraFloating}
          />
        </div>
      )}
    </aside>
  );
};
