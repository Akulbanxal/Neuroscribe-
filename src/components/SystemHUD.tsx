// src/components/SystemHUD.tsx
// Top Navigation Bar (Header) for NeuroScribe Studio BCI Interface
// Left: Brand lockup with neuro wave icon + Subtitle
// Center: Segmented glass pill switcher: [💬 Communicate], [🎯 Calibrate], [📊 Analytics], [⚙️ Settings]
// Right: System Telemetry (● Live • 30 FPS • 2 ms) + WiFi Signal + Partner Mirror

import React, { useState } from 'react';
import {
  Wifi,
  ExternalLink,
  Sliders,
} from 'lucide-react';
import { BiometricTelemetry, BlinkProgress } from '../types/telemetry';

interface SystemHUDProps {
  telemetry: BiometricTelemetry;
  blinkProgress?: BlinkProgress;
  onCalibrate: () => void;
  onResetCalibration?: () => void;
  onInjectBlink?: () => void;
  onToggleTalking?: (talking: boolean) => void;
  onSetExpression?: (expr: string) => void;
  onToggleCameraPiP?: () => void;
  isCameraPiPOpen?: boolean;
  onOpenConsent?: () => void;
  onTogglePartnerView: () => void;
  isPartnerViewActive?: boolean;
  activeTab?: string;
  onSelectTab?: (tab: string) => void;
}

export const SystemHUD: React.FC<SystemHUDProps> = ({
  telemetry,
  onCalibrate,
  onTogglePartnerView,
  onOpenConsent,
  activeTab = 'communicate',
  onSelectTab,
}) => {
  const { connected, timestampUs } = telemetry;
  const [internalTab, setInternalTab] = useState(activeTab);
  const [showDevModal, setShowDevModal] = useState(false);

  const currentTab = onSelectTab ? activeTab : internalTab;
  const handleTabClick = (tab: string) => {
    if (tab === 'calibrate') {
      onCalibrate();
    }
    if (onSelectTab) {
      onSelectTab(tab);
    } else {
      setInternalTab(tab);
    }
    if (tab === 'analytics' || tab === 'settings') {
      setShowDevModal(true);
    }
  };

  const nowUs = Date.now() * 1000;
  const latencyMs = timestampUs
    ? Math.max(1, Math.min(99, Math.round((nowUs - timestampUs) / 1000)))
    : 2;

  return (
    <>
      <header className="h-14 w-full flex items-center justify-between border-b border-slate-800/80 px-6 bg-slate-900/60 rounded-2xl backdrop-blur-2xl select-none shadow-lg">
        {/* Left: Brand lockup with stylized brain/neuro wave icon */}
        <div className="flex items-center gap-3">
          {/* Stylized Neuro Wave Icon */}
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-cyan-500/20 via-purple-500/20 to-indigo-500/20 border border-cyan-400/40 flex items-center justify-center shadow-[0_0_15px_rgba(6,182,212,0.25)]">
            <svg className="w-5 h-5 text-cyan-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M2 12h2.5l2-6 3 12 3-8 2 5 2-3h5.5" />
            </svg>
          </div>

          <div>
            <div className="flex items-center gap-2">
              <span className="text-[20px] font-extrabold tracking-tight text-white font-sans">
                NeuroScribe
              </span>
              <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-cyan-950/80 text-cyan-300 border border-cyan-500/40 shadow-sm">
                STUDIO
              </span>
            </div>
            <div className="text-slate-400 text-xs font-mono tracking-wider -mt-0.5">
              BCI Communication Interface
            </div>
          </div>
        </div>

        {/* Center: Segmented Glass Pill Switcher */}
        <nav className="flex items-center p-1 rounded-2xl bg-slate-950/60 border border-slate-800/80 backdrop-blur-xl shadow-inner">
          <button
            onClick={() => handleTabClick('communicate')}
            className={`px-4 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
              currentTab === 'communicate'
                ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-400/50 shadow-[0_0_12px_rgba(6,182,212,0.3)]'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <span>💬</span>
            <span>Communicate</span>
          </button>

          <button
            onClick={() => handleTabClick('calibrate')}
            className={`px-4 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
              currentTab === 'calibrate'
                ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-400/50 shadow-[0_0_12px_rgba(6,182,212,0.3)]'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <span>🎯</span>
            <span>Calibrate</span>
          </button>

          <button
            onClick={() => handleTabClick('analytics')}
            className={`px-4 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
              currentTab === 'analytics'
                ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-400/50 shadow-[0_0_12px_rgba(6,182,212,0.3)]'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <span>📊</span>
            <span>Analytics</span>
          </button>

          <button
            onClick={() => handleTabClick('settings')}
            className={`px-4 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
              currentTab === 'settings'
                ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-400/50 shadow-[0_0_12px_rgba(6,182,212,0.3)]'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <span>⚙️</span>
            <span>Settings</span>
          </button>
        </nav>

        {/* Right: System Telemetry */}
        <div className="flex items-center gap-3">
          {/* ● Live • 30 FPS • 2 ms in slate-800 pill container */}
          <div className="flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-slate-800/90 border border-slate-700/80 text-xs font-mono shadow-sm">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
            </span>
            <span className="text-slate-200 font-semibold tracking-wide">
              Live • 30 FPS • {latencyMs} ms
            </span>
          </div>

          {/* Signal Connectivity icon (WiFi / sensor waves) */}
          <div className="p-2 rounded-xl bg-slate-800/80 border border-slate-700/80 text-emerald-400 shadow-sm" title="Biometric Signal: Connected 100%">
            <Wifi className="w-4 h-4" />
          </div>

          {/* Partner Mirror Quick Action */}
          <button
            onClick={onTogglePartnerView}
            className="px-3.5 py-1.5 rounded-xl bg-blue-600/20 hover:bg-blue-600/30 text-blue-300 border border-blue-500/40 text-xs font-semibold flex items-center gap-1.5 cursor-pointer active:scale-95 transition-all"
            title="Open Caregiver Mirror (/partner)"
          >
            <ExternalLink className="w-3.5 h-3.5 text-blue-400" />
            <span>Partner</span>
          </button>
        </div>
      </header>

      {/* Diagnostics / Analytics modal for Analytics & Settings tabs */}
      {showDevModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-md p-6">
          <div className="w-full max-w-md rounded-3xl bg-slate-900 border border-slate-700 p-6 shadow-2xl animate-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Sliders className="w-4 h-4 text-cyan-400" />
                <span>Diagnostics & System Telemetry</span>
              </h3>
              <button
                onClick={() => setShowDevModal(false)}
                className="text-slate-400 hover:text-white text-xs px-2.5 py-1 rounded-lg bg-slate-800"
              >
                Close
              </button>
            </div>

            <div className="space-y-3 mt-4 text-xs font-mono text-slate-300">
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex justify-between">
                <span className="text-slate-400">Daemon Status:</span>
                <span className="text-emerald-400 font-bold">{connected ? 'ONLINE' : 'OFFLINE'}</span>
              </div>
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex justify-between">
                <span className="text-slate-400">Heart Rate (Cardio):</span>
                <span className="text-cyan-300 font-bold">{telemetry.vitals?.heartRate?.value || 72} BPM</span>
              </div>
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex justify-between">
                <span className="text-slate-400">Respiratory Rate:</span>
                <span className="text-cyan-300 font-bold">{telemetry.vitals?.respiratoryRate?.value || 16} Br/min</span>
              </div>
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex justify-between">
                <span className="text-slate-400">HRV (Stress Index):</span>
                <span className="text-purple-300 font-bold">{telemetry.vitals?.hrvMs || 50} ms ({telemetry.vitals?.stressIndex || 20})</span>
              </div>
            </div>

            {onOpenConsent && (
              <div className="mt-5 pt-3 border-t border-slate-800 flex justify-end">
                <button
                  onClick={() => {
                    setShowDevModal(false);
                    onOpenConsent();
                  }}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium cursor-pointer"
                >
                  Review Informed Consent
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
};
