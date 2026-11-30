// src/components/SentenceBar.tsx
// Sleek Command Console: Full-Width Bottom Sentence Dock
// Left: Composed Stream with Nurse Alert & Blinking Cursor | Right: [Undo], [Clear], [Speak Aloud]

import React, { useCallback, useEffect, useRef } from 'react';
import { Volume2, Trash2, Undo2, AlertCircle, PenLine } from 'lucide-react';
import { CaregiverMessage, VitalsMetric } from '../types/telemetry';

interface SentenceBarProps {
  sentence: string[];
  onClear: () => void;
  onRemoveWord: (index: number) => void;
  onDispatchCaregiver?: (msg: CaregiverMessage) => void;
  vitals?: {
    heartRate: VitalsMetric;
    respiratoryRate: VitalsMetric;
  };
  isSpeaking: boolean;
}

export const SentenceBar: React.FC<SentenceBarProps> = ({
  sentence,
  onClear,
  onRemoveWord,
  onDispatchCaregiver,
  vitals,
  isSpeaking,
}) => {
  const broadcastChannelRef = useRef<BroadcastChannel | null>(null);

  // Initialize BroadcastChannel for zero-latency bedside caregiver sync
  useEffect(() => {
    if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
      const bc = new BroadcastChannel('neuroscribe_aac_stream');
      broadcastChannelRef.current = bc;

      return () => {
        bc.close();
      };
    }
  }, []);

  const plainSpokenSentence = sentence.join('. ').trim();
  const displaySentence = sentence.length > 0 ? sentence.join('  •  ') : '';

  // Emit updates to BroadcastChannel & localStorage
  useEffect(() => {
    if (typeof window === 'undefined') return;

    try {
      localStorage.setItem('neuroscribe_live_phrase', plainSpokenSentence);
      localStorage.setItem('neuroscribe_live_tokens', JSON.stringify(sentence));
      localStorage.setItem('neuroscribe_last_update', Date.now().toString());

      if (broadcastChannelRef.current) {
        broadcastChannelRef.current.postMessage({
          type: 'live_phrase_update',
          text: plainSpokenSentence,
          tokens: sentence,
          timestamp: Date.now(),
        });
      }
    } catch {
      // Storage quota or sandboxing
    }
  }, [sentence, plainSpokenSentence]);

  // Invokes Web Speech Synthesis
  const speakAloud = useCallback(() => {
    const textToSpeak = plainSpokenSentence || (sentence.length > 0 ? sentence[sentence.length - 1] : 'Yes, I agree');
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(textToSpeak);

    utterance.rate = 0.95;
    utterance.pitch = 1.0;
    utterance.volume = 1.0;

    const voices = window.speechSynthesis.getVoices();
    const naturalVoice = voices.find(
      (v) => v.lang.startsWith('en') && (v.name.includes('Natural') || v.name.includes('Enhanced'))
    ) || voices.find((v) => v.lang.startsWith('en')) || voices[0];

    if (naturalVoice) {
      utterance.voice = naturalVoice;
    }

    window.speechSynthesis.speak(utterance);
  }, [plainSpokenSentence, sentence]);

  // Undo last card phrase
  const handleUndo = useCallback(() => {
    if (sentence.length > 0) {
      onRemoveWord(sentence.length - 1);
    }
  }, [sentence.length, onRemoveWord]);

  // Direct Nurse Emergency Call
  const handleEmergencyCall = useCallback(() => {
    const alertText = plainSpokenSentence
      ? `URGENT: ${plainSpokenSentence}`
      : 'URGENT: Attending nurse assistance requested immediately';

    if (onDispatchCaregiver && vitals) {
      onDispatchCaregiver({
        id: `urgent-${Date.now()}`,
        text: alertText,
        timestamp: Date.now(),
        urgent: true,
        acknowledged: false,
        vitalsSnapshot: {
          heartRate: vitals.heartRate.value,
          respiratoryRate: vitals.respiratoryRate.value,
        },
      });
    }

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(alertText);
      utter.rate = 1.0;
      window.speechSynthesis.speak(utter);
    }
  }, [plainSpokenSentence, onDispatchCaregiver, vitals]);

  return (
    <footer className="w-full h-24 rounded-2xl bg-slate-900/80 border border-slate-700/80 backdrop-blur-2xl px-6 flex items-center justify-between shadow-2xl select-none">
      {/* Left: Composed Stream */}
      <div className="flex-1 min-w-0 pr-6 overflow-hidden">
        {/* Header Line */}
        <div className="flex items-center gap-2 mb-1">
          <PenLine className="w-3.5 h-3.5 text-cyan-400" />
          <span className="text-xs font-mono font-bold tracking-wider uppercase text-cyan-400">
            COMPOSED SENTENCE STREAM
          </span>
          <button
            onClick={handleEmergencyCall}
            className="flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-rose-950/70 hover:bg-rose-900 text-rose-300 border border-rose-600/70 text-[10px] font-mono font-bold cursor-pointer transition-all active:scale-95 ml-2 shadow-[0_0_10px_rgba(244,63,94,0.3)] animate-pulse"
            title="Dispatch Urgent Nurse Alert"
          >
            <AlertCircle className="w-3 h-3 text-rose-400" />
            <span>⚠️ NURSE ALERT</span>
          </button>
        </div>

        {/* Text Output: Large, bold, high-contrast white text with blinking cursor */}
        <div className="flex items-center text-2xl font-bold tracking-tight text-white truncate drop-shadow-sm font-sans">
          {displaySentence ? (
            <span>{displaySentence}</span>
          ) : (
            <span className="text-slate-400 font-normal">
              Select cards with gaze & blink...
            </span>
          )}
          {/* Blinking cursor */}
          <span className="inline-block w-2.5 h-6 ml-2 bg-cyan-400 animate-pulse rounded-sm" />
        </div>
      </div>

      {/* Right: Action Buttons */}
      <div className="flex items-center gap-3 shrink-0">
        {/* [↶ Undo] sleek slate-800 pill */}
        <button
          onClick={handleUndo}
          disabled={sentence.length === 0}
          className="flex items-center gap-1.5 px-4 py-3 rounded-xl bg-slate-800/90 hover:bg-slate-700/90 disabled:opacity-30 disabled:pointer-events-none text-white border border-slate-700 shadow-sm text-xs font-semibold cursor-pointer transition-all active:scale-95"
          title="Undo last token"
        >
          <Undo2 className="w-3.5 h-3.5 text-slate-300" />
          <span>↶ Undo</span>
        </button>

        {/* [🗑 Clear] sleek slate-800 pill */}
        <button
          onClick={onClear}
          disabled={sentence.length === 0}
          className="flex items-center gap-1.5 px-4 py-3 rounded-xl bg-slate-800/90 hover:bg-slate-700/90 disabled:opacity-30 disabled:pointer-events-none text-slate-300 hover:text-white border border-slate-700 shadow-sm text-xs font-semibold cursor-pointer transition-all active:scale-95"
          title="Clear sentence buffer"
        >
          <Trash2 className="w-3.5 h-3.5 text-slate-400" />
          <span>🗑 Clear</span>
        </button>

        {/* [🔊 Speak Aloud] radiant cyan-to-blue gradient trigger */}
        <button
          onClick={speakAloud}
          className={`flex items-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-cyan-400 via-blue-500 to-indigo-500 text-white font-bold text-sm tracking-wide shadow-[0_0_25px_rgba(34,211,238,0.4)] hover:brightness-110 active:scale-95 cursor-pointer transition-all ${
            isSpeaking ? 'ring-2 ring-cyan-300 animate-pulse' : ''
          }`}
          title="Speak sentence aloud (Text-to-Speech)"
        >
          <Volume2 className="w-4 h-4 text-white" />
          <span>🔊 Speak Aloud</span>
        </button>
      </div>
    </footer>
  );
};
