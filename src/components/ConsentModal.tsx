// src/components/ConsentModal.tsx
// NeuroScribe Studio: Mandatory Consent, Privacy & Data Handling Verification
// Vision-OS Deep Frost: Aero-Glass Modal

import React from 'react';
import {
  ShieldCheck,
  Cpu,
  AlertTriangle,
  CheckCircle2,
  HardDrive,
  FileCheck2,
} from 'lucide-react';

interface ConsentModalProps {
  isOpen: boolean;
  onAccept: () => void;
}

export const ConsentModal: React.FC<ConsentModalProps> = ({ isOpen, onAccept }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/75 backdrop-blur-md animate-in fade-in duration-300 select-none">
      <div className="relative w-full max-w-2xl p-6 sm:p-8 rounded-3xl bg-slate-900/90 backdrop-blur-2xl border border-white/10 shadow-[0_25px_60px_rgba(0,0,0,0.8)] text-slate-100 overflow-hidden">
        {/* Modal Header */}
        <div className="flex items-start justify-between gap-4 pb-5 border-b border-white/10">
          <div className="flex items-center gap-3.5">
            <div className="p-3 rounded-2xl bg-cyan-500/15 border border-cyan-500/30 text-cyan-400 shadow-sm">
              <ShieldCheck className="w-8 h-8" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-xl sm:text-2xl font-black tracking-tight text-white">
                  NEUROSCRIBE STUDIO
                </h2>
                <span className="text-[10px] font-mono uppercase px-2.5 py-0.5 rounded-full bg-emerald-950/60 text-emerald-400 border border-emerald-500/40 font-bold">
                  Privacy Verified
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5 font-mono">
                Mandatory Consent & Local Privacy Ethics Protocol
              </p>
            </div>
          </div>
        </div>

        {/* Core Radical Transparency Notice */}
        <div className="my-6 space-y-3.5 text-sm leading-relaxed text-slate-300 max-h-[58vh] overflow-y-auto pr-1">
          {/* 1. Local In-Memory Execution */}
          <div className="p-4 rounded-2xl bg-slate-950/60 border border-white/5 flex items-start gap-3.5 shadow-sm">
            <div className="p-2 rounded-xl bg-cyan-500/15 border border-cyan-500/30 text-cyan-400 shrink-0 mt-0.5">
              <Cpu className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-white text-sm flex items-center gap-1.5">
                Local In-Memory Execution (Volatile RAM)
              </h3>
              <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                Video frames from your local camera are processed strictly in volatile RAM. Buffers are analyzed for dense facial landmarks/temporal blinks and <strong className="text-white">immediately freed from memory</strong>. No video buffer is ever written to disk or recorded.
              </p>
            </div>
          </div>

          {/* 2. Zero Telemetry Policy */}
          <div className="p-4 rounded-2xl bg-slate-950/60 border border-white/5 flex items-start gap-3.5 shadow-sm">
            <div className="p-2 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 shrink-0 mt-0.5">
              <HardDrive className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-white text-sm flex items-center gap-1.5">
                Zero Cloud Telemetry (<code className="text-emerald-400 font-mono text-[11px]">enableTelemetry: false</code>)
              </h3>
              <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                The SmartSpectra SDK session strictly enforces <span className="font-mono text-emerald-400 font-semibold">enableTelemetry: false</span>. Zero biometric tokens or physiological waveforms leave this device. Telemetry broadcasts solely over local loopback (<span className="font-mono text-slate-300">ws://localhost:8080</span>).
              </p>
            </div>
          </div>

          {/* 3. Non-Medical Clarification */}
          <div className="p-4 rounded-2xl bg-slate-950/60 border border-amber-500/20 flex items-start gap-3.5 shadow-sm">
            <div className="p-2 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-400 shrink-0 mt-0.5">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-white text-sm flex items-center gap-1.5">
                Assistive HCI Communicator Clarification
              </h3>
              <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                NeuroScribe Studio is an <strong className="text-white">assistive Human-Computer Interaction (HCI) controller</strong> designed for non-verbal AAC speech assistance. It makes zero medical or diagnostic claims and is not intended to treat or cure any medical condition.
              </p>
            </div>
          </div>

          {/* Radical Transparency Checklist */}
          <div className="grid grid-cols-2 gap-2 pt-1 font-mono text-[11px] text-slate-300">
            <div className="flex items-center gap-1.5 bg-slate-950/80 border border-white/10 px-3 py-1.5 rounded-xl">
              <CheckCircle2 className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
              <span>Frames: RAM only</span>
            </div>
            <div className="flex items-center gap-1.5 bg-slate-950/80 border border-white/10 px-3 py-1.5 rounded-xl">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>Cloud transmission: 0B</span>
            </div>
            <div className="flex items-center gap-1.5 bg-slate-950/80 border border-white/10 px-3 py-1.5 rounded-xl">
              <CheckCircle2 className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
              <span>Blink filter: 350-850ms</span>
            </div>
            <div className="flex items-center gap-1.5 bg-slate-950/80 border border-white/10 px-3 py-1.5 rounded-xl">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>Bedside sync: Local</span>
            </div>
          </div>
        </div>

        {/* Modal Action Footer */}
        <div className="pt-4 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <FileCheck2 className="w-4 h-4 text-cyan-400" />
            <span>Local In-Memory Processing Verified</span>
          </div>

          {/* High-Contrast Confirmation Button */}
          <button
            onClick={onAccept}
            className="w-full sm:w-auto px-7 py-3 rounded-2xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-slate-950 font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg shadow-cyan-500/25 active:scale-95 transition-all cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4 text-slate-950" />
            <span>Grant Access & Start Gaze AAC</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default ConsentModal;
