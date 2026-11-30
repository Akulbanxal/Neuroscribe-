// src/components/PartnerView.tsx
// Dual-Faced Bedside Caregiver Mirror (/partner): Real-Time Cross-Device WebSocket AAC Stream
// Live Typing Preview, Flashing Emergency Chime & Haptics, and Caregiver Acknowledgment

import React, { useEffect, useCallback, useState, useRef, useMemo } from 'react';
import {
  Bell,
  Heart,
  Wind,
  CheckCircle2,
  AlertCircle,
  Volume2,
  Clock,
  ArrowLeft,
  Send,
  ShieldCheck,
  Radio,
  Wifi,
} from 'lucide-react';
import { CaregiverMessage, BiometricTelemetry } from '../types/telemetry';

interface PartnerViewProps {
  messages: CaregiverMessage[];
  telemetry: BiometricTelemetry;
  onAcknowledge: (id: string) => void;
  onSendResponse: (text: string) => void;
  onReturnToDeck: () => void;
  wsUrl?: string;
}

export const PartnerView: React.FC<PartnerViewProps> = ({
  messages: initialMessages,
  telemetry: localTelemetry,
  onAcknowledge,
  onSendResponse,
  onReturnToDeck,
  wsUrl,
}) => {
  const [messages, setMessages] = useState<CaregiverMessage[]>(initialMessages);
  const [liveComposingPhrase, setLiveComposingPhrase] = useState('');
  const [replyText, setReplyText] = useState('');
  const [hapticsEnabled, setHapticsEnabled] = useState(true);
  const [wsConnected, setWsConnected] = useState(false);
  const [remoteVitals, setRemoteVitals] = useState(localTelemetry.vitals);

  // Active full-screen urgent alert state
  const [activeUrgentAlert, setActiveUrgentAlert] = useState<CaregiverMessage | null>(null);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const wsRef = useRef<WebSocket | null>(null);

  // Determine correct WebSocket host (connects to host machine IP when loaded from mobile)
  const resolvedWsUrl = useMemo(() => {
    if (wsUrl) return wsUrl;
    if (typeof window !== 'undefined') {
      const host = window.location.hostname || 'localhost';
      return `ws://${host}:8080`;
    }
    return 'ws://localhost:8080';
  }, [wsUrl]);

  useEffect(() => {
    if (initialMessages.length > 0) {
      setMessages(initialMessages);
      const latestUrgent = initialMessages.find((m) => m.urgent && !m.acknowledged);
      if (latestUrgent) {
        setActiveUrgentAlert(latestUrgent);
      }
    }
  }, [initialMessages]);

  // High-intensity Web Audio chime for nurse / emergency alerts
  const playAlertChime = useCallback((urgent: boolean) => {
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;

      if (!audioCtxRef.current || audioCtxRef.current.state === 'suspended') {
        audioCtxRef.current = new AudioCtx();
      }
      const ctx = audioCtxRef.current;
      const now = ctx.currentTime;

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = urgent ? 'sawtooth' : 'sine';
      osc.frequency.setValueAtTime(urgent ? 880 : 587.33, now);
      osc.frequency.exponentialRampToValueAtTime(urgent ? 440 : 293.66, now + 0.45);

      gain.gain.setValueAtTime(urgent ? 0.4 : 0.25, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now);
      osc.stop(now + 0.45);
    } catch {
      // Audio autoplay policy fallback
    }
  }, []);

  // Trigger Haptic Vibration pattern
  const triggerHaptics = useCallback(
    (urgent: boolean) => {
      if (hapticsEnabled && typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        try {
          navigator.vibrate(urgent ? [200, 100, 200, 100, 200] : [100, 50, 100]);
        } catch {}
      }
    },
    [hapticsEnabled]
  );

  // -------------------------------------------------------------------------
  // Cross-Device WebSocket Connection for True Local Wi-Fi Bedside Mirror
  // -------------------------------------------------------------------------
  useEffect(() => {
    let socket: WebSocket | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let isMounted = true;

    const connectWS = () => {
      try {
        socket = new WebSocket(resolvedWsUrl);
        wsRef.current = socket;

        socket.onopen = () => {
          if (!isMounted) return;
          setWsConnected(true);
          console.log(`✅ PartnerView connected to ${resolvedWsUrl}`);
        };

        socket.onmessage = (event) => {
          if (!isMounted) return;
          try {
            const data = JSON.parse(event.data);

            if (data.type === 'init') {
              if (data.latestPhrase?.text) {
                setLiveComposingPhrase(data.latestPhrase.text);
              }
              if (data.latestAlert && !data.latestAlert.acknowledged) {
                setActiveUrgentAlert(data.latestAlert);
                playAlertChime(true);
                triggerHaptics(true);
              }
            } else if (data.type === 'phrase_update') {
              setLiveComposingPhrase(data.text || '');
            } else if (data.type === 'urgent_alert' && data.alert) {
              const alertMsg: CaregiverMessage = data.alert;
              setActiveUrgentAlert(alertMsg);
              setMessages((prev) => [alertMsg, ...prev.filter((m) => m.id !== alertMsg.id)]);
              playAlertChime(true);
              triggerHaptics(true);
            } else if (data.type === 'caregiver_message' && data.message) {
              const msg: CaregiverMessage = data.message;
              setMessages((prev) => [msg, ...prev.filter((m) => m.id !== msg.id)]);
              if (msg.urgent && !msg.acknowledged) {
                setActiveUrgentAlert(msg);
                playAlertChime(true);
                triggerHaptics(true);
              }
            } else if (data.type === 'caregiver_ack') {
              if (activeUrgentAlert && (!data.id || activeUrgentAlert.id === data.id)) {
                setActiveUrgentAlert(null);
              }
              setMessages((prev) =>
                prev.map((m) => (m.id === data.id ? { ...m, acknowledged: true } : m))
              );
            } else if (data.type === 'telemetry' && data.vitals) {
              setRemoteVitals(data.vitals);
            }
          } catch {
            // ignore non-JSON
          }
        };

        socket.onclose = () => {
          if (!isMounted) return;
          setWsConnected(false);
          wsRef.current = null;
          reconnectTimer = setTimeout(connectWS, 2500);
        };

        socket.onerror = () => {
          if (!isMounted) return;
          setWsConnected(false);
        };
      } catch {
        if (isMounted) {
          reconnectTimer = setTimeout(connectWS, 3000);
        }
      }
    };

    connectWS();

    // BroadcastChannel backup for same-browser testing
    let bc: BroadcastChannel | null = null;
    if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
      bc = new BroadcastChannel('neuroscribe_aac_stream');
      bc.onmessage = (e) => {
        if (e.data?.type === 'live_phrase_update') {
          setLiveComposingPhrase(e.data.text || '');
        }
      };
    }

    return () => {
      isMounted = false;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (socket) socket.close();
      if (bc) bc.close();
    };
  }, [resolvedWsUrl, playAlertChime, triggerHaptics]);

  // Caregiver Acknowledgment Handler (sends back across WebSocket & local handler)
  const handleAcknowledgeAlert = useCallback(
    (alertId?: string) => {
      setActiveUrgentAlert(null);
      if (alertId) {
        onAcknowledge(alertId);
      }

      // Relay acknowledgment & clear alert across WebSocket to patient screen
      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        wsRef.current.send(
          JSON.stringify({
            action: 'caregiver_ack',
            id: alertId,
            ackBy: 'Bedside Caregiver Mobile',
          })
        );
        wsRef.current.send(
          JSON.stringify({
            action: 'clear_alert',
          })
        );
      }
    },
    [onAcknowledge]
  );

  // Send spoken text response to patient
  const handleCustomSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!replyText.trim()) return;
    const text = replyText.trim();
    onSendResponse(text);

    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({
          action: 'caregiver_reply',
          text,
        })
      );
    }

    setReplyText('');
  };

  const quickReplies = [
    'I am right here with you.',
    'Nurse is on the way.',
    'I am adjusting your bed now.',
    'Water is coming right up.',
    'Yes, I understand.',
  ];

  const vitalsToDisplay = remoteVitals || localTelemetry.vitals;

  return (
    <div className="min-h-screen w-full bg-[#070B14] text-slate-100 p-4 sm:p-8 flex flex-col items-center justify-between select-none relative font-sans">
      {/* FULL-SCREEN FLASHING EMERGENCY / NURSE BANNER */}
      {activeUrgentAlert && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center p-6 bg-rose-950/95 backdrop-blur-3xl animate-in zoom-in-95 duration-200">
          <div className="absolute inset-0 bg-red-600/20 animate-pulse pointer-events-none" />

          <div className="relative max-w-xl w-full text-center space-y-6 z-10">
            <div className="w-20 h-20 rounded-full bg-rose-600/30 border-2 border-rose-400 text-rose-300 flex items-center justify-center mx-auto shadow-[0_0_50px_#f43f5e] animate-bounce">
              <Bell className="w-10 h-10 text-rose-200" />
            </div>

            <div>
              <span className="text-sm font-mono uppercase tracking-widest text-rose-300 font-bold block animate-pulse">
                🚨 BEDSIDE EMERGENCY CALL ACTIVE
              </span>
              <h2 className="text-3xl sm:text-4xl font-black text-white mt-2 leading-tight">
                "{activeUrgentAlert.text}"
              </h2>
            </div>

            {/* Caregiver Acknowledged Buttons */}
            <div className="pt-4 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  handleAcknowledgeAlert(activeUrgentAlert.id);
                }}
                className="w-full py-5 rounded-2xl bg-emerald-500 hover:bg-emerald-400 active:scale-95 text-slate-950 font-black text-base sm:text-lg tracking-wider shadow-[0_0_40px_rgba(16,185,129,0.5)] transition-all cursor-pointer flex items-center justify-center gap-2"
              >
                <CheckCircle2 className="w-6 h-6" />
                <span>CAREGIVER ACKNOWLEDGED (DISMISS ALARM)</span>
              </button>

              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  handleAcknowledgeAlert(activeUrgentAlert.id);
                  onReturnToDeck();
                }}
                className="w-full py-3.5 rounded-xl bg-slate-900/90 hover:bg-slate-800 active:scale-95 text-slate-200 border border-slate-700/80 font-bold text-sm tracking-wide transition-all cursor-pointer flex items-center justify-center gap-2"
              >
                <ArrowLeft className="w-4 h-4 text-cyan-400" />
                <span>Dismiss & Return to Patient Communicator</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Top Header Bar */}
      <div className="w-full max-w-2xl flex items-center justify-between pb-4 mb-3 border-b border-slate-800">
        <div className="flex items-center gap-3">
          <button
            onClick={onReturnToDeck}
            className="p-2.5 rounded-2xl bg-slate-800/80 border border-slate-700 text-slate-300 hover:text-white active:scale-95 transition-all cursor-pointer"
            title="Return to primary gaze communicator"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-black tracking-tight text-white font-sans">
                Bedside Caregiver Mirror
              </h2>
              <span className={`text-[10px] font-mono uppercase px-2 py-0.5 rounded-full border font-bold flex items-center gap-1 ${
                wsConnected
                  ? 'bg-emerald-950/80 text-emerald-400 border-emerald-500/40'
                  : 'bg-amber-950/80 text-amber-400 border-amber-500/40'
              }`}>
                <Wifi className="w-3 h-3" />
                <span>{wsConnected ? 'LIVE WI-FI' : 'CONNECTING'}</span>
              </span>
            </div>
            <p className="text-xs text-slate-400 font-mono">Zero-latency bedside companion</p>
          </div>
        </div>

        <button
          onClick={() => setHapticsEnabled((h) => !h)}
          className={`p-2.5 rounded-2xl border text-xs shadow-sm transition-all cursor-pointer ${
            hapticsEnabled
              ? 'bg-blue-600/20 text-blue-300 border-blue-500/40'
              : 'bg-slate-800/60 text-slate-500 border-slate-700'
          }`}
          title={hapticsEnabled ? 'Haptics Enabled' : 'Haptics Muted'}
        >
          <Bell className="w-4 h-4" />
        </button>
      </div>

      {/* Patient Physiological Status Bar */}
      <div className="w-full max-w-2xl grid grid-cols-3 gap-3 mb-4">
        <div className="bg-slate-900/80 backdrop-blur-2xl p-4 rounded-3xl border border-slate-700/80 flex flex-col items-center justify-center text-center shadow-xl">
          <Heart className="w-4 h-4 text-rose-500 mb-1 animate-pulse" />
          <span className="text-2xl font-black font-mono text-white">
            {vitalsToDisplay.heartRate.value}
          </span>
          <span className="text-[10px] font-mono text-slate-400 uppercase tracking-wider">
            Pulse BPM
          </span>
        </div>

        <div className="bg-slate-900/80 backdrop-blur-2xl p-4 rounded-3xl border border-slate-700/80 flex flex-col items-center justify-center text-center shadow-xl">
          <Wind className="w-4 h-4 text-cyan-400 mb-1" />
          <span className="text-2xl font-black font-mono text-white">
            {vitalsToDisplay.respiratoryRate.value}
          </span>
          <span className="text-[10px] font-mono text-slate-400 uppercase tracking-wider">
            Resp Rate
          </span>
        </div>

        <div className="bg-slate-900/80 backdrop-blur-2xl p-4 rounded-3xl border border-slate-700/80 flex flex-col items-center justify-center text-center shadow-xl">
          <ShieldCheck className="w-4 h-4 text-emerald-400 mb-1" />
          <span className="text-2xl font-black font-mono text-emerald-400">
            {wsConnected ? 'ONLINE' : 'SYNCING'}
          </span>
          <span className="text-[10px] font-mono text-slate-400 uppercase tracking-wider">
            Hardware
          </span>
        </div>
      </div>

      {/* Live Composing Mirror Banner */}
      {liveComposingPhrase && (
        <div className="w-full max-w-2xl bg-cyan-950/40 backdrop-blur-2xl rounded-3xl border-2 border-cyan-500/80 p-5 mb-4 shadow-[0_0_30px_rgba(6,182,212,0.25)] animate-in fade-in duration-150">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-xs font-mono uppercase tracking-wider text-cyan-300 font-extrabold flex items-center gap-2">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-cyan-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-cyan-500" />
              </span>
              Patient Live Composing
            </span>
          </div>
          <p className="text-2xl font-black text-white tracking-tight leading-snug">
            "{liveComposingPhrase}"
          </p>
        </div>
      )}

      {/* Message Feed Section with Urgent Highlight */}
      <div className="w-full max-w-2xl flex-1 flex flex-col gap-3 mb-4 overflow-y-auto">
        <div className="flex items-center justify-between px-1">
          <h3 className="text-xs font-mono uppercase tracking-wider text-slate-400 flex items-center gap-1.5 font-bold">
            <Clock className="w-3.5 h-3.5" />
            Bedside Patient Requests
          </h3>
          <span className="text-[11px] font-mono text-slate-500">
            {messages.length} item{messages.length === 1 ? '' : 's'}
          </span>
        </div>

        {messages.length === 0 ? (
          <div className="bg-slate-900/60 backdrop-blur-2xl rounded-3xl border border-slate-800 p-8 text-center text-slate-400 flex flex-col items-center justify-center min-h-[160px] shadow-sm">
            <Radio className="w-7 h-7 text-cyan-400 mb-2 opacity-60 animate-pulse" />
            <p className="text-base font-bold text-white">Awaiting Patient Selection</p>
            <p className="text-xs text-slate-400 mt-1 max-w-xs">
              When the patient selects cards via eye gaze, alerts and spoken phrases appear here immediately.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {messages.map((msg, index) => {
              const isLatest = index === 0;

              return (
                <div
                  key={msg.id}
                  className={`p-5 rounded-3xl border transition-all ${
                    msg.urgent
                      ? msg.acknowledged
                        ? 'bg-rose-950/20 border-rose-900/60 text-rose-300 shadow-sm'
                        : 'bg-rose-950/40 border-2 border-rose-500 text-white shadow-[0_0_30px_rgba(244,63,94,0.3)] ring-1 border-rose-400'
                      : isLatest
                      ? 'bg-slate-900/90 border-2 border-cyan-500/80 text-white shadow-[0_0_25px_rgba(6,182,212,0.2)]'
                      : 'bg-slate-900/60 border border-slate-800 text-slate-200'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3 mb-2">
                    <div className="flex items-center gap-2">
                      {msg.urgent ? (
                        <div className="p-1.5 rounded-lg bg-rose-500/20 text-rose-400">
                          <AlertCircle className="w-4 h-4" />
                        </div>
                      ) : (
                        <div className="p-1.5 rounded-lg bg-cyan-500/20 text-cyan-400">
                          <Volume2 className="w-4 h-4" />
                        </div>
                      )}
                      <span className="text-xs font-mono text-slate-400">
                        {new Date(msg.timestamp).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                          second: '2-digit',
                        })}
                      </span>
                    </div>

                    {msg.urgent && (
                      <span
                        className={`text-[10px] font-mono uppercase px-2.5 py-0.5 rounded-full font-bold ${
                          msg.acknowledged
                            ? 'bg-emerald-950/60 text-emerald-400 border border-emerald-500/40'
                            : 'bg-rose-500 text-white animate-pulse'
                        }`}
                      >
                        {msg.acknowledged ? 'Acknowledged' : 'URGENT'}
                      </span>
                    )}
                  </div>

                  <p className="text-xl font-bold tracking-tight text-white mb-3">
                    {msg.text}
                  </p>

                  {/* Acknowledge Button */}
                  {msg.urgent && !msg.acknowledged && (
                    <button
                      onClick={() => handleAcknowledgeAlert(msg.id)}
                      className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 active:scale-95 text-slate-950 font-black text-xs font-mono tracking-wider shadow-md transition-all cursor-pointer flex items-center justify-center gap-1.5"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>ACKNOWLEDGE PATIENT ALERT</span>
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Caregiver Spoken Response Console */}
      <div className="w-full max-w-2xl bg-slate-900/80 backdrop-blur-2xl rounded-3xl border border-slate-700/80 p-4 shadow-xl">
        <div className="flex items-center gap-1.5 mb-2.5 px-1">
          <Send className="w-3.5 h-3.5 text-cyan-400" />
          <span className="text-xs font-mono uppercase tracking-wider text-slate-300 font-bold">
            Caregiver Spoken Reply (TTS to Patient)
          </span>
        </div>

        {/* Quick responses */}
        <div className="flex flex-wrap gap-2 mb-3">
          {quickReplies.map((text) => (
            <button
              key={text}
              onClick={() => {
                onSendResponse(text);
                if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
                  wsRef.current.send(JSON.stringify({ action: 'caregiver_reply', text }));
                }
              }}
              className="px-3 py-1.5 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-medium cursor-pointer active:scale-95 transition-all"
            >
              "{text}"
            </button>
          ))}
        </div>

        {/* Custom text form */}
        <form onSubmit={handleCustomSubmit} className="flex gap-2">
          <input
            type="text"
            value={replyText}
            onChange={(e) => setReplyText(e.target.value)}
            placeholder="Type soothing response to speak aloud to patient..."
            className="flex-1 px-4 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white placeholder-slate-500 text-xs focus:outline-none focus:border-cyan-400"
          />
          <button
            type="submit"
            className="px-4 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 active:scale-95 text-slate-950 font-bold text-xs tracking-wider cursor-pointer transition-all flex items-center gap-1"
          >
            <span>Speak</span>
          </button>
        </form>
      </div>
    </div>
  );
};
