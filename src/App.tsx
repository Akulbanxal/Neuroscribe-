// src/App.tsx
// Root Application Controller: Multi-Board Contextual AAC, Calibration & Bedside Partner Mirror
// Multimodal Hands-Free Spatial AAC Communicator

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useBiometrics } from './hooks/useBiometrics';
import { AACCard, CaregiverMessage, BoardId } from './types/telemetry';
import { SystemHUD } from './components/SystemHUD';
import { SpatialDeck, getCardsForBoard } from './components/SpatialDeck';
import { ConsentModal } from './components/ConsentModal';
import { PartnerView } from './components/PartnerView';
import { SentenceBar } from './components/SentenceBar';
import { SensorHUD } from './components/SensorHUD';
import { CalibrationModal } from './components/CalibrationModal';
import { LiveCameraFeed } from './components/LiveCameraFeed';
import { CheckCircle2 } from 'lucide-react';

export const App: React.FC = () => {
  // 1. Consent State - must be granted before initializing WebSocket / hardware streams
  const [hasConsented, setHasConsented] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem('neuroscribe_consent_accepted') === 'true';
  });
  const [isConsentModalOpen, setIsConsentModalOpen] = useState<boolean>(() => !hasConsented);

  // 2. Client Routing: Primary Spatial Communicator vs. /partner Bedside Mirror
  const [currentPath, setCurrentPath] = useState<string>(() => {
    if (typeof window === 'undefined') return '/';
    return window.location.pathname;
  });
  const [currentHash, setCurrentHash] = useState<string>(() => {
    if (typeof window === 'undefined') return '';
    return window.location.hash;
  });

  const isPartnerRoute = currentPath === '/partner' || currentHash === '#partner';

  useEffect(() => {
    const handleLocationChange = () => {
      setCurrentPath(window.location.pathname);
      setCurrentHash(window.location.hash);
    };

    window.addEventListener('popstate', handleLocationChange);
    window.addEventListener('hashchange', handleLocationChange);
    return () => {
      window.removeEventListener('popstate', handleLocationChange);
      window.removeEventListener('hashchange', handleLocationChange);
    };
  }, []);

  const navigateToPartner = useCallback(() => {
    window.location.hash = 'partner';
    setCurrentHash('#partner');
  }, []);

  const navigateToDeck = useCallback(() => {
    if (window.location.pathname === '/partner') {
      window.history.pushState({}, '', '/');
      setCurrentPath('/');
    }
    window.location.hash = '';
    setCurrentHash('');
  }, []);

  // 3. Multi-Board Contextual Hierarchy & Sentence State
  const [currentBoardId, setCurrentBoardId] = useState<BoardId>('root');
  const [sentence, setSentence] = useState<string[]>([]);
  const [caregiverMessages, setCaregiverMessages] = useState<CaregiverMessage[]>([]);

  // 4. Feature Modals & Interactive Overlays
  const [isCalibrationModalOpen, setIsCalibrationModalOpen] = useState(false);
  const [caregiverAckToast, setCaregiverAckToast] = useState<{ text: string; id: number } | null>(null);
  const [isCameraFloating, setIsCameraFloating] = useState(false);

  // Manual fallback focus overrides (keyboard arrow navigation)
  const [manualFocusRow, setManualFocusRow] = useState<number | null>(null);
  const [manualFocusCol, setManualFocusCol] = useState<number | null>(null);

  // Standby manual override for testing
  const [manualStandbyOverride, setManualStandbyOverride] = useState<boolean>(false);
  const [latestCaregiverReply, setLatestCaregiverReply] = useState<string | null>(null);

  // Play subtle clinical click tone on card selection
  const playClickTone = useCallback((isAck = false) => {
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = isAck ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(isAck ? 659.25 : 540, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(isAck ? 880 : 280, ctx.currentTime + 0.08);

      gain.gain.setValueAtTime(0.2, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.08);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start();
      osc.stop(ctx.currentTime + 0.08);
    } catch {
      // Audio autoplay fallback
    }
  }, []);

  // 5. Biometric Telemetry & Double EMA Filter Bridge (alpha = 0.30)
  const {
    telemetry,
    mode,
    isStandby,
    dominantExpression,
    targetedRow,
    targetedCol,
    blinkProgress,
    calibrateCenter,
    resetCalibration,
    calibration,
    setCustomCalibration,
    injectBlink,
    toggleTalking,
    setExpression,
    broadcastPhraseUpdate,
    broadcastUrgentAlert,
    broadcastCaregiverAck,
    incomingCaregiverMessages,
    isLocalSpeaking,
  } = useBiometrics({
    wsUrl: typeof window !== 'undefined' ? `ws://${window.location.hostname || 'localhost'}:8080` : 'ws://localhost:8080',
    enabled: hasConsented,
    onSelectTarget: (row, col) => {
      if (!effectiveLockout) {
        const r = manualFocusRow !== null ? manualFocusRow : row;
        const c = manualFocusCol !== null ? manualFocusCol : col;
        const currentCards = getCardsForBoard(currentBoardId);
        const target = currentCards.find((card) => card.row === r && card.col === c);
        if (target) {
          handleSelectCard(target);
        }
      }
    },
    onBackspaceTrigger: () => {
      setSentence((prev) => prev.slice(0, -1));
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        const utter = new SpeechSynthesisUtterance('Undo');
        utter.rate = 1.3;
        window.speechSynthesis.speak(utter);
      }
    },
    onCaregiverAck: (_alertId, ackBy) => {
      playClickTone(true);
      setCaregiverAckToast({
        text: `✓ Nurse / Caregiver Notified & Acknowledged (${ackBy})`,
        id: Date.now(),
      });
      setTimeout(() => setCaregiverAckToast(null), 6000);
    },
    onCaregiverReply: (replyText) => {
      setLatestCaregiverReply(replyText);
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(`Caregiver says: ${replyText}`);
        utter.rate = 0.95;
        window.speechSynthesis.speak(utter);
      }
      setTimeout(() => setLatestCaregiverReply(null), 8000);
    },
  });

  const effectiveLockout = isStandby || manualStandbyOverride || telemetry.talkingLockout;

  // Broadcast phrase changes across WebSocket to all connected devices (e.g. mobile caregiver mirror)
  useEffect(() => {
    const plain = sentence.join('. ').trim();
    broadcastPhraseUpdate(plain, sentence);
  }, [sentence, broadcastPhraseUpdate]);

  // Sync external incoming caregiver messages from WebSocket or secondary tabs
  useEffect(() => {
    if (incomingCaregiverMessages.length > 0) {
      setCaregiverMessages(incomingCaregiverMessages);
    }
  }, [incomingCaregiverMessages]);

  // 6. Select Card Action (Drill-Down Category vs Natural Phrase Assembly)
  const handleSelectCard = useCallback(
    (card: AACCard) => {
      playClickTone();

      // Case A: Back Card
      if (card.isBackCard) {
        setCurrentBoardId('root');
        return;
      }

      // Case B: Category Drill-Down
      if (card.targetBoard) {
        setCurrentBoardId(card.targetBoard);
        return;
      }

      // Case C: Sub-Phrase Selection -> Natural Sentence Assembly
      const naturalPhrase = card.phrase || card.subphrase || card.label;
      setSentence((prev) => [...prev, naturalPhrase]);

      // If urgent card (PAIN, NURSE, EMERGENCY), dispatch urgent alert to bedside partner
      if (card.urgent || card.category === 'Emergency') {
        const alertMsg: CaregiverMessage = {
          id: `urgent-${Date.now()}`,
          text: `🚨 URGENT: Patient selected ${card.label} ("${naturalPhrase}")`,
          timestamp: Date.now(),
          urgent: true,
          acknowledged: false,
          vitalsSnapshot: {
            heartRate: telemetry.vitals.heartRate.value,
            respiratoryRate: telemetry.vitals.respiratoryRate.value,
          },
        };
        broadcastUrgentAlert(alertMsg);
      }

      // Immediate auditory speech feedback
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        const utter = new SpeechSynthesisUtterance(naturalPhrase);
        utter.rate = 1.0;
        window.speechSynthesis.speak(utter);
      }

      // Auto-return smoothly to root board
      if (currentBoardId !== 'root') {
        setTimeout(() => {
          setCurrentBoardId('root');
        }, 400);
      }
    },
    [playClickTone, currentBoardId, telemetry.vitals, broadcastUrgentAlert]
  );

  const handleConsentAccept = () => {
    localStorage.setItem('neuroscribe_consent_accepted', 'true');
    setHasConsented(true);
    setIsConsentModalOpen(false);
    calibrateCenter();
  };

  // Determine active targeted row & column (keyboard override or gaze raycast)
  const activeRow = manualFocusRow !== null ? manualFocusRow : targetedRow;
  const activeCol = manualFocusCol !== null ? manualFocusCol : targetedCol;

  // Find currently targeted card from the active board cards
  const activeBoardCards = useMemo(() => getCardsForBoard(currentBoardId), [currentBoardId]);
  const focusedCard = useMemo(() => {
    return activeBoardCards.find((c) => c.row === activeRow && c.col === activeCol) || activeBoardCards[0];
  }, [activeBoardCards, activeRow, activeCol]);

  // 7. Global Keyboard Accessibility & Testing Fallbacks
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;

      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setManualFocusRow((r) => Math.max(0, (r ?? activeRow) - 1));
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setManualFocusRow((r) => Math.min(1, (r ?? activeRow) + 1));
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setManualFocusCol((c) => Math.max(0, (c ?? activeCol) - 1));
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        setManualFocusCol((c) => Math.min(2, (c ?? activeCol) + 1));
      } else if (e.key === ' ') {
        // Spacebar: Trigger 400ms simulated intentional blink
        e.preventDefault();
        injectBlink(400);
      } else if (e.key === 'Enter') {
        // Enter: Direct selection
        e.preventDefault();
        if (focusedCard && !effectiveLockout) {
          handleSelectCard(focusedCard);
        }
      } else if (e.key === 'Escape') {
        // Escape: Toggle Conversational Standby Lockout or Return to Root Board
        e.preventDefault();
        if (currentBoardId !== 'root') {
          setCurrentBoardId('root');
        } else {
          setManualStandbyOverride((s) => !s);
        }
      } else if (e.key === 'c' || e.key === 'C') {
        // C key: Open 5-second calibration modal
        e.preventDefault();
        setIsCalibrationModalOpen(true);
      } else if (e.key === 'r' || e.key === 'R') {
        // R key: Resume automatic gaze targeting (clear manual focus)
        e.preventDefault();
        setManualFocusRow(null);
        setManualFocusCol(null);
      } else if (e.key === '1') {
        e.preventDefault();
        setExpression('neutral');
      } else if (e.key === '2') {
        e.preventDefault();
        setExpression('happiness');
      } else if (e.key === '3') {
        e.preventDefault();
        setExpression('surprise');
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        if (currentBoardId !== 'root') {
          setCurrentBoardId('root');
        } else {
          setSentence((prev) => prev.slice(0, -1));
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeRow, activeCol, focusedCard, effectiveLockout, currentBoardId, handleSelectCard, injectBlink, setExpression]);

  // Bedside Caregiver Actions
  const handleDispatchCaregiver = useCallback(
    (msg: CaregiverMessage) => {
      broadcastUrgentAlert(msg);
      setCaregiverMessages((prev) => [msg, ...prev]);
    },
    [broadcastUrgentAlert]
  );

  const handleAcknowledgeMessage = useCallback((id: string) => {
    broadcastCaregiverAck(id);
    setCaregiverMessages((prev) =>
      prev.map((m) => (m.id === id ? { ...m, acknowledged: true } : m))
    );
  }, [broadcastCaregiverAck]);

  const handleCaregiverSpokenResponse = useCallback((text: string) => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(`Caregiver says: ${text}`);
      utter.rate = 0.95;
      window.speechSynthesis.speak(utter);
    }
  }, []);

  return (
    <div className="w-screen h-screen overflow-hidden bg-[#070B14] text-slate-100 flex flex-col justify-between p-6 select-none font-sans relative">
      {/* Continuous horizontal purple/cyan light horizon glow anchored along bottom third */}
      <div className="horizon-glow" />

      {/* Mandatory Informed Consent Modal */}
      <ConsentModal isOpen={isConsentModalOpen} onAccept={handleConsentAccept} />

      {/* Interactive 5-Second One-Look Calibration Modal */}
      <CalibrationModal
        isOpen={isCalibrationModalOpen}
        onClose={() => setIsCalibrationModalOpen(false)}
        telemetry={telemetry}
        currentCalibration={calibration}
        onSaveCalibration={setCustomCalibration}
      />

      {/* Client Route Switcher */}
      {isPartnerRoute ? (
        <PartnerView
          messages={caregiverMessages}
          telemetry={telemetry}
          onAcknowledge={handleAcknowledgeMessage}
          onSendResponse={handleCaregiverSpokenResponse}
          onReturnToDeck={navigateToDeck}
        />
      ) : (
        <>
          {/* TOP NAVIGATION BAR (HEADER) */}
          <div className="w-full h-14 shrink-0 z-30 mb-4">
            <SystemHUD
              telemetry={{
                ...telemetry,
                talkingLockout: effectiveLockout,
                mode: manualStandbyOverride ? 'STANDBY_TALKING' : (effectiveLockout ? mode : 'FOCUS'),
                dominantExpression,
              }}
              blinkProgress={blinkProgress}
              onCalibrate={() => setIsCalibrationModalOpen(true)}
              onResetCalibration={resetCalibration}
              onInjectBlink={() => injectBlink(400)}
              onToggleTalking={toggleTalking}
              onSetExpression={setExpression}
              onOpenConsent={() => setIsConsentModalOpen(true)}
              onTogglePartnerView={navigateToPartner}
              isPartnerViewActive={isPartnerRoute}
            />
          </div>

          {/* MAIN MULTI-COLUMN INTERACTION AREA */}
          <div className="flex-1 w-full flex gap-6 items-stretch overflow-hidden z-20 min-h-0">
            {/* Left Column (Fixed 280px width): Sensor & Gaze HUD Sidebar + Live Camera Feed at Bottom */}
            <div className="w-[280px] shrink-0 h-full flex flex-col">
              <SensorHUD
                telemetry={telemetry}
                blinkProgress={blinkProgress}
                isCameraFloating={isCameraFloating}
                onToggleCameraFloating={() => setIsCameraFloating((f) => !f)}
              />
            </div>

            {/* Right Column (flex-1): 3x2 Wave-Card AAC Deck + Bottom Sentence Dock */}
            <div className="flex-1 h-full flex flex-col justify-between overflow-hidden relative">
              {/* Floating Camera Mode if user popped it out */}
              {isCameraFloating && (
                <div className="fixed bottom-32 right-8 w-64 h-44 z-40 shadow-[0_0_40px_rgba(6,182,212,0.45)] border-2 border-cyan-400 rounded-2xl overflow-hidden animate-in zoom-in-95 duration-200">
                  <LiveCameraFeed
                    telemetry={telemetry}
                    className="w-full h-full"
                    isFloating={true}
                    onToggleFloating={() => setIsCameraFloating(false)}
                  />
                </div>
              )}
              {/* Caregiver Acknowledgment Confirmation Toast */}
              {caregiverAckToast && (
                <div className="absolute top-2 left-1/2 -translate-x-1/2 z-40 px-6 py-2.5 rounded-full bg-emerald-950/95 border-2 border-emerald-400 text-emerald-200 text-sm font-bold flex items-center gap-2.5 shadow-[0_0_35px_rgba(16,185,129,0.5)] backdrop-blur-md animate-in slide-in-from-top-4 duration-300">
                  <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                  <span>{caregiverAckToast.text}</span>
                </div>
              )}

              {/* Caregiver Speech Notification Banner */}
              {latestCaregiverReply && !caregiverAckToast && (
                <div className="mb-2 px-6 py-2 rounded-full bg-slate-900/95 border border-cyan-500/50 text-cyan-300 text-sm font-semibold flex items-center gap-2.5 shadow-2xl backdrop-blur-md animate-in slide-in-from-top-4 duration-300 w-fit">
                  <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-cyan-400 opacity-75" />
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-cyan-500" />
                  </span>
                  <span>Caregiver: "{latestCaregiverReply}"</span>
                </div>
              )}

              {/* 3x2 Wave Deck Container (Hierarchical Contextual Boards) */}
              <div className="w-full flex-1 flex items-center justify-center min-h-0">
                <SpatialDeck
                  cards={activeBoardCards}
                  focusedCardId={focusedCard.id}
                  onSelectCard={handleSelectCard}
                  headPose={telemetry.face.headPose}
                  blinkProgress={blinkProgress}
                  talkingLockout={effectiveLockout}
                  mode={manualStandbyOverride ? 'STANDBY_TALKING' : (effectiveLockout ? mode : 'FOCUS')}
                  dominantExpression={dominantExpression}
                  currentBoardId={currentBoardId}
                  onBoardChange={setCurrentBoardId}
                />
              </div>

              {/* Bottom Sentence Dock (Full-Width under Main Deck) */}
              <div className="w-full h-24 shrink-0 mt-3">
                <SentenceBar
                  sentence={sentence}
                  onClear={() => setSentence([])}
                  onRemoveWord={(idx) => setSentence((prev) => prev.filter((_, i) => i !== idx))}
                  onDispatchCaregiver={handleDispatchCaregiver}
                  vitals={telemetry.vitals}
                  isSpeaking={isLocalSpeaking}
                />
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default App;
