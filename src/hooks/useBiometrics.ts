// src/hooks/useBiometrics.ts
// WebSocket Telemetry Hook with Double EMA (alpha=0.35), 3x2 Grid Deadzones & Temporal Blink State Machine

import { useState, useEffect, useRef, useCallback } from 'react';
import {
  BiometricPacket,
  BiometricTelemetry,
  InteractionMode,
  CaregiverMessage,
  CalibrationOffset,
  DominantExpression,
  BlinkPhase,
  BlinkProgress,
} from '../types/telemetry';

// -----------------------------------------------------------------------
// DOUBLE EXPONENTIAL MOVING AVERAGE (EMA) FILTER (alpha = 0.30)
// -----------------------------------------------------------------------
class DoubleEMAFilter {
  private alpha: number;
  private e1: number | null = null;
  private e2: number | null = null;

  constructor(alpha = 0.30) {
    this.alpha = alpha;
  }

  public filter(val: number): number {
    if (this.e1 === null || this.e2 === null) {
      this.e1 = val;
      this.e2 = val;
      return val;
    }
    // Stage 1 EMA
    this.e1 = this.alpha * val + (1 - this.alpha) * this.e1;
    // Stage 2 Cascaded EMA
    this.e2 = this.alpha * this.e1 + (1 - this.alpha) * this.e2;
    return this.e2;
  }

  public reset(val?: number) {
    if (typeof val === 'number') {
      this.e1 = val;
      this.e2 = val;
    } else {
      this.e1 = null;
      this.e2 = null;
    }
  }
}

const DEFAULT_EXPRESSION: DominantExpression = {
  name: 'neutral',
  confidence: 1.0,
};

const DEFAULT_PACKET: BiometricPacket = {
  timestamp: Date.now() * 1000,
  iris: { x: 0.5, y: 0.5 },
  pitch: 0,
  yaw: 0,
  roll: 0,
  isBlinking: false,
  isTalking: false,
  respiratoryTrace: 0.5,
  validationStatus: 'INITIALIZING',
  dominantExpression: DEFAULT_EXPRESSION,
};

const DEFAULT_TELEMETRY: BiometricTelemetry = {
  timestampUs: Date.now() * 1000,
  source: 'mock-simulation',
  connected: false,
  mode: 'FOCUS',
  isStandby: false,
  dominantExpression: DEFAULT_EXPRESSION,
  validation: {
    code: 0,
    hint: 'Connecting to NeuroScribe daemon...',
    ok: true,
  },
  face: {
    detected: false,
    confidence: 0,
    blinking: false,
    talking: false,
    headPose: { pitch: 0, yaw: 0, roll: 0 },
    gaze: { x: 0, y: 0 },
    landmarksCount: 0,
  },
  vitals: {
    heartRate: { value: 72, confidence: 90, stable: true },
    respiratoryRate: { value: 16, confidence: 85, stable: true },
    respiratoryTrace: 0.5,
    hrvMs: 50.0,
    stressIndex: 20,
  },
  talkingLockout: false,
  packet: DEFAULT_PACKET,
};

export interface UseBiometricsOptions {
  wsUrl?: string;
  enabled?: boolean;
  onSelectTarget?: (row: number, col: number) => void;
  onBackspaceTrigger?: () => void;
  onCaregiverAck?: (id: string, ackBy: string) => void;
  onCaregiverReply?: (text: string) => void;
}

export function useBiometrics(
  urlOrOptions: string | UseBiometricsOptions = 'ws://localhost:8080',
  legacyEnabled = true
) {
  let wsUrl = 'ws://localhost:8080';
  let enabled = true;
  let onSelectTarget: ((row: number, col: number) => void) | undefined;
  let onBackspaceTrigger: (() => void) | undefined;
  let onCaregiverAck: ((id: string, ackBy: string) => void) | undefined;
  let onCaregiverReply: ((text: string) => void) | undefined;

  if (typeof urlOrOptions === 'string') {
    wsUrl = urlOrOptions;
    enabled = legacyEnabled;
  } else if (typeof urlOrOptions === 'object' && urlOrOptions !== null) {
    wsUrl = urlOrOptions.wsUrl || wsUrl;
    enabled = urlOrOptions.enabled ?? enabled;
    onSelectTarget = urlOrOptions.onSelectTarget;
    onBackspaceTrigger = urlOrOptions.onBackspaceTrigger;
    onCaregiverAck = urlOrOptions.onCaregiverAck;
    onCaregiverReply = urlOrOptions.onCaregiverReply;
  }
  const [telemetry, setTelemetry] = useState<BiometricTelemetry>(DEFAULT_TELEMETRY);
  const [packet, setPacket] = useState<BiometricPacket>(DEFAULT_PACKET);
  const [mode, setMode] = useState<InteractionMode>('FOCUS');
  const [isStandby, setIsStandby] = useState<boolean>(false);
  const [dominantExpression, setDominantExpression] = useState<DominantExpression>(DEFAULT_EXPRESSION);
  const [isConnected, setIsConnected] = useState(false);
  const [calibration, setCalibration] = useState<CalibrationOffset>(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem('neuroscribe_calibration');
        if (saved) return JSON.parse(saved);
      } catch {}
    }
    return { yawOffset: 0, pitchOffset: 0, blinkMinMs: 350, blinkMaxMs: 850 };
  });
  const [incomingCaregiverMessages, setIncomingCaregiverMessages] = useState<CaregiverMessage[]>([]);
  const [isLocalSpeaking, setIsLocalSpeaking] = useState(false);

  // 3x2 Grid Target Mapping
  const [targetedRow, setTargetedRow] = useState<number>(0);
  const [targetedCol, setTargetedCol] = useState<number>(1);

  // Temporal Blink State Machine Progress
  const [blinkPhase, setBlinkPhase] = useState<BlinkPhase>('idle');
  const [blinkElapsedMs, setBlinkElapsedMs] = useState<number>(0);
  const [blinkProgressRatio, setBlinkProgressRatio] = useState<number>(0);
  const [blinkProgressPercent, setBlinkProgressPercent] = useState<number>(0);
  const [lastTriggerTimestamp, setLastTriggerTimestamp] = useState<number>(0);

  const isMountedRef = useRef(true);
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const currentModeRef = useRef<InteractionMode>('FOCUS');

  // Refs to avoid stale closures in WebSocket callback (prevent reconnect loop)
  const calibrationRef = useRef<CalibrationOffset>({ yawOffset: 0, pitchOffset: 0 });
  const isLocalSpeakingRef = useRef<boolean>(false);

  // Double EMA Filters (alpha = 0.12 for silky-smooth medical-grade anti-jitter)
  const irisXFilter = useRef(new DoubleEMAFilter(0.12));
  const irisYFilter = useRef(new DoubleEMAFilter(0.12));
  const pitchFilter = useRef(new DoubleEMAFilter(0.15));
  const yawFilter = useRef(new DoubleEMAFilter(0.15));
  const rollFilter = useRef(new DoubleEMAFilter(0.15));

  // Candidate target state with temporal stability dwell verification (150ms)
  const candidateTargetRef = useRef<{ row: number; col: number; firstSeen: number }>({
    row: 0,
    col: 1,
    firstSeen: 0,
  });

  // Temporal Blink Refs
  const closureStartTimeRef = useRef<number | null>(null);
  const wasBlinkingRef = useRef<boolean>(false);
  const animFrameRef = useRef<number | null>(null);
  const cooldownUntilRef = useRef<number>(0);
  const backspaceFiredRef = useRef<boolean>(false);

  const onSelectRef = useRef(onSelectTarget);
  const onBackspaceRef = useRef(onBackspaceTrigger);
  const onCaregiverAckRef = useRef(onCaregiverAck);
  const onCaregiverReplyRef = useRef(onCaregiverReply);
  const targetedRowRef = useRef(targetedRow);
  const targetedColRef = useRef(targetedCol);
  const isStandbyRef = useRef(isStandby);

  useEffect(() => {
    onSelectRef.current = onSelectTarget;
  }, [onSelectTarget]);

  useEffect(() => {
    onBackspaceRef.current = onBackspaceTrigger;
  }, [onBackspaceTrigger]);

  useEffect(() => {
    onCaregiverAckRef.current = onCaregiverAck;
  }, [onCaregiverAck]);

  useEffect(() => {
    onCaregiverReplyRef.current = onCaregiverReply;
  }, [onCaregiverReply]);

  useEffect(() => {
    targetedRowRef.current = targetedRow;
    targetedColRef.current = targetedCol;
    isStandbyRef.current = isStandby;
  }, [targetedRow, targetedCol, isStandby]);

  // Monitor Web Speech Synthesis speaking state for local speech lockout
  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;

    const interval = setInterval(() => {
      const isSpeaking = window.speechSynthesis.speaking || window.speechSynthesis.pending;
      setIsLocalSpeaking(isSpeaking);
      isLocalSpeakingRef.current = isSpeaking;
    }, 100);

    return () => clearInterval(interval);
  }, []);

  // -----------------------------------------------------------------------
  // 3x2 GRID INDEX MAPPING WITH SCHMITT-TRIGGER HYSTERESIS & 150ms DWELL
  // Prevents sudden/rapid card jitter from eye micro-saccades
  // -----------------------------------------------------------------------
  const mapCoordinatesToGrid = useCallback((x: number, y: number, _yaw?: number, _pitch?: number) => {
    const curCol = targetedColRef.current;
    const curRow = targetedRowRef.current;

    // 1. Schmitt-Trigger Hysteresis for Columns
    let candidateCol = curCol;
    if (curCol === 1) {
      // From Center -> Left or Right requires distinct outward gaze
      if (x < 0.36) candidateCol = 0;
      else if (x > 0.64) candidateCol = 2;
    } else if (curCol === 0) {
      // From Left -> return to Center requires moving past 0.44
      if (x > 0.44) candidateCol = 1;
      if (x > 0.68) candidateCol = 2;
    } else if (curCol === 2) {
      // From Right -> return to Center requires moving past 0.56
      if (x < 0.56) candidateCol = 1;
      if (x < 0.32) candidateCol = 0;
    }

    // 2. Schmitt-Trigger Hysteresis for Rows
    let candidateRow = curRow;
    if (curRow === 0) {
      // From Top -> Bottom requires clear downward shift
      if (y > 0.58) candidateRow = 1;
    } else {
      // From Bottom -> Top requires clear upward shift
      if (y < 0.42) candidateRow = 0;
    }

    // 3. Temporal Stability Dwell Filter (150ms debounce)
    // If the candidate matches current target, clear timer
    if (candidateRow === curRow && candidateCol === curCol) {
      candidateTargetRef.current.firstSeen = 0;
      return;
    }

    const now = Date.now();
    // If candidate target shifted, start new dwell window
    if (
      candidateTargetRef.current.row !== candidateRow ||
      candidateTargetRef.current.col !== candidateCol
    ) {
      candidateTargetRef.current = {
        row: candidateRow,
        col: candidateCol,
        firstSeen: now,
      };
      return;
    }

    // If gaze has stayed stably locked on candidate cell for >= 150ms, confirm target!
    if (now - candidateTargetRef.current.firstSeen >= 150) {
      setTargetedRow(candidateRow);
      setTargetedCol(candidateCol);
      targetedRowRef.current = candidateRow;
      targetedColRef.current = candidateCol;
      candidateTargetRef.current.firstSeen = 0;
    }
  }, []);

  // -----------------------------------------------------------------------
  // MULTIMODAL STANDBY GATING
  // If talking === true OR pitch > 14 (chin raised to look at caregiver)
  // -----------------------------------------------------------------------
  const evaluateStandbyState = useCallback((isTalking: boolean, rawPitch: number): { mode: InteractionMode; standby: boolean } => {
    if (isTalking) {
      return { mode: 'STANDBY_TALKING', standby: true };
    }
    if (rawPitch > 14) {
      return { mode: 'STANDBY_EYE_CONTACT', standby: true };
    }
    return { mode: 'FOCUS', standby: false };
  }, []);

  // Keep calibrationRef in sync with calibration state (no reconnect triggered)
  useEffect(() => {
    calibrationRef.current = calibration;
  }, [calibration]);

  // Connect to WebSocket Daemon
  const connect = useCallback(() => {
    try {
      if (wsRef.current && (wsRef.current.readyState === WebSocket.OPEN || wsRef.current.readyState === WebSocket.CONNECTING)) {
        return;
      }
      const socket = new WebSocket(wsUrl);
      wsRef.current = socket;

      socket.onopen = () => {
        setIsConnected(true);
        console.log('✅ Connected to NeuroScribe WebSocket daemon.');
      };

      socket.onmessage = (event) => {
        try {
          const raw = JSON.parse(event.data);

          if (raw.type === 'telemetry') {
            const rawTimestamp = raw.timestamp || raw.timestampUs || Date.now() * 1000;
            const rawBlinking = !!(raw.isBlinking ?? raw.face?.blinking);
            const rawTalking = !!(raw.isTalking ?? raw.face?.talking);

            const rawPitch = typeof raw.pitch === 'number'
              ? raw.pitch
              : (raw.face?.headPose?.pitch ?? 0);

            const rawYaw = typeof raw.yaw === 'number'
              ? raw.yaw
              : (raw.face?.headPose?.yaw ?? 0);

            const rawRoll = typeof raw.roll === 'number'
              ? raw.roll
              : (raw.face?.headPose?.roll ?? 0);

            // Raw Iris or Landmark Coordinates
            let rawIrisX = 0.5;
            let rawIrisY = 0.5;
            if (raw.iris && typeof raw.iris.x === 'number') {
              rawIrisX = raw.iris.x;
              rawIrisY = raw.iris.y;
            } else if (raw.face?.gaze) {
              rawIrisX = (raw.face.gaze.x + 1) / 2;
              rawIrisY = (raw.face.gaze.y + 1) / 2;
            }

            // Clamp strictly between 0.0 and 1.0
            const clampedRawX = Math.max(0.0, Math.min(1.0, rawIrisX));
            const clampedRawY = Math.max(0.0, Math.min(1.0, rawIrisY));

            const rawRespTrace = typeof raw.respiratoryTrace === 'number'
              ? raw.respiratoryTrace
              : 0.5;

            const validationStatus = raw.validationStatus || raw.validation?.hint || 'SDK Nominal';

            // Dominant Expression extraction
            const parsedExpr: DominantExpression = raw.dominantExpression || {
              name: 'neutral',
              confidence: 1.0,
            };
            setDominantExpression(parsedExpr);

            // Apply Double Exponential Moving Average (EMA, alpha = 0.35)
            const smoothedPitch = pitchFilter.current.filter(rawPitch);
            const smoothedYaw = yawFilter.current.filter(rawYaw);
            const smoothedRoll = rollFilter.current.filter(rawRoll);
            const smoothedIrisX = Math.max(0.0, Math.min(1.0, irisXFilter.current.filter(clampedRawX)));
            const smoothedIrisY = Math.max(0.0, Math.min(1.0, irisYFilter.current.filter(clampedRawY)));

            // Apply User Zero-Calibration & Dynamic Bounding Box Normalization
            const calibratedPitch = smoothedPitch - (calibrationRef.current.pitchOffset || 0);
            const calibratedYaw = smoothedYaw - (calibrationRef.current.yawOffset || 0);

            let calibratedIrisX = smoothedIrisX;
            let calibratedIrisY = smoothedIrisY;

            const minX = calibrationRef.current.minX;
            const maxX = calibrationRef.current.maxX;
            if (typeof minX === 'number' && typeof maxX === 'number' && maxX > minX) {
              calibratedIrisX = (smoothedIrisX - minX) / (maxX - minX);
            } else if (calibrationRef.current.irisXOffset) {
              calibratedIrisX = smoothedIrisX - calibrationRef.current.irisXOffset;
            }

            const minY = calibrationRef.current.minY;
            const maxY = calibrationRef.current.maxY;
            if (typeof minY === 'number' && typeof maxY === 'number' && maxY > minY) {
              calibratedIrisY = (smoothedIrisY - minY) / (maxY - minY);
            } else if (calibrationRef.current.irisYOffset) {
              calibratedIrisY = smoothedIrisY - calibrationRef.current.irisYOffset;
            }

            calibratedIrisX = Math.max(0.0, Math.min(1.0, calibratedIrisX));
            calibratedIrisY = Math.max(0.0, Math.min(1.0, calibratedIrisY));

            // Formulate clean BiometricPacket with microsecond timestamp
            const normalizedPacket: BiometricPacket = {
              timestamp: rawTimestamp,
              iris: {
                x: Number(calibratedIrisX.toFixed(4)),
                y: Number(calibratedIrisY.toFixed(4)),
              },
              pitch: Number(calibratedPitch.toFixed(2)),
              yaw: Number(calibratedYaw.toFixed(2)),
              roll: Number(smoothedRoll.toFixed(2)),
              isBlinking: rawBlinking,
              isTalking: rawTalking,
              respiratoryTrace: Number(rawRespTrace.toFixed(3)),
              validationStatus,
              dominantExpression: parsedExpr,
            };

            setPacket(normalizedPacket);

            // Map smoothed coordinates to 3x2 Grid
            mapCoordinatesToGrid(calibratedIrisX, calibratedIrisY, calibratedYaw, calibratedPitch);

            // Multimodal Standby Gating
            const { mode: targetMode, standby: targetStandby } = evaluateStandbyState(rawTalking, calibratedPitch);

            if (targetStandby) {
              if (debounceTimerRef.current) {
                clearTimeout(debounceTimerRef.current);
                debounceTimerRef.current = null;
              }
              currentModeRef.current = targetMode;
              setMode(targetMode);
              setIsStandby(true);
            } else {
              if (currentModeRef.current !== 'FOCUS') {
                if (!debounceTimerRef.current) {
                  debounceTimerRef.current = setTimeout(() => {
                    currentModeRef.current = 'FOCUS';
                    setMode('FOCUS');
                    setIsStandby(false);
                    debounceTimerRef.current = null;
                  }, 300); // 300ms smooth recovery debounce
                }
              }
            }

            const effectiveLockout = currentModeRef.current !== 'FOCUS' || isLocalSpeakingRef.current;

            // Composite telemetry state
            setTelemetry({
              timestampUs: rawTimestamp,
              source: raw.source || 'live-sdk',
              connected: true,
              mode: currentModeRef.current,
              isStandby: currentModeRef.current !== 'FOCUS',
              dominantExpression: parsedExpr,
              validation: raw.validation || {
                code: 0,
                hint: validationStatus,
                ok: true,
              },
              face: {
                detected: true,
                confidence: raw.face?.confidence ?? 0.98,
                blinking: rawBlinking,
                talking: rawTalking,
                headPose: {
                  pitch: normalizedPacket.pitch,
                  yaw: normalizedPacket.yaw,
                  roll: normalizedPacket.roll,
                },
                gaze: {
                  x: Number((normalizedPacket.iris.x * 2 - 1).toFixed(3)),
                  y: Number((normalizedPacket.iris.y * 2 - 1).toFixed(3)),
                },
                landmarksCount: raw.face?.landmarksCount ?? 468,
                landmarks: raw.face?.landmarks || raw.landmarks,
              },
              vitals: {
                heartRate: raw.vitals?.heartRate ?? { value: 72, confidence: 92, stable: true },
                respiratoryRate: raw.vitals?.respiratoryRate ?? { value: 16, confidence: 88, stable: true },
                respiratoryTrace: normalizedPacket.respiratoryTrace,
                hrvMs: raw.vitals?.hrvMs ?? 52.0,
                stressIndex: raw.vitals?.stressIndex ?? 20,
              },
              talkingLockout: effectiveLockout,
              packet: normalizedPacket,
            });
          } else if (raw.type === 'validation') {
            setTelemetry((prev) => ({
              ...prev,
              validation: {
                code: raw.code ?? 0,
                hint: raw.hint || prev.validation.hint,
                ok: !!raw.ok,
              },
            }));
          } else if (raw.type === 'caregiver_message' && raw.message) {
            setIncomingCaregiverMessages((prev) => [raw.message, ...prev.slice(0, 49)]);
          } else if (raw.type === 'caregiver_ack') {
            if (onCaregiverAckRef.current) {
              onCaregiverAckRef.current(raw.id, raw.ackBy || 'Caregiver');
            }
            setIncomingCaregiverMessages((prev) =>
              prev.map((m) => (m.id === raw.id ? { ...m, acknowledged: true } : m))
            );
          } else if (raw.type === 'caregiver_reply' && raw.text) {
            if (onCaregiverReplyRef.current) {
              onCaregiverReplyRef.current(raw.text);
            }
          }
        } catch {
          // Ignore non-JSON
        }
      };

      socket.onclose = () => {
        if (wsRef.current === socket) {
          wsRef.current = null;
        }
        setIsConnected(false);
        setTelemetry((prev) => ({ ...prev, connected: false }));
        if (isMountedRef.current && enabled) {
          if (reconnectTimeoutRef.current) clearTimeout(reconnectTimeoutRef.current);
          reconnectTimeoutRef.current = setTimeout(() => {
            connect();
          }, 2000);
        }
      };

      socket.onerror = () => {
        setIsConnected(false);
        try {
          socket.close();
        } catch {
          // Ignore
        }
      };
    } catch {
      if (isMountedRef.current && enabled) {
        if (reconnectTimeoutRef.current) clearTimeout(reconnectTimeoutRef.current);
        reconnectTimeoutRef.current = setTimeout(() => {
          connect();
        }, 3000);
      }
    }
  }, [wsUrl, mapCoordinatesToGrid, evaluateStandbyState, enabled]);

  useEffect(() => {
    isMountedRef.current = true;
    if (enabled) {
      connect();
    }

    return () => {
      isMountedRef.current = false;
      if (reconnectTimeoutRef.current) clearTimeout(reconnectTimeoutRef.current);
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
      if (wsRef.current) {
        const s = wsRef.current;
        wsRef.current = null;
        try {
          s.close();
        } catch {
          // Ignore
        }
      }
    };
  }, [connect, enabled]);

  // -----------------------------------------------------------------------
  // TEMPORAL BLINK DURATION DISCRIMINATOR
  // < 250ms: Ignored
  // 350ms - 850ms: Intentional selection click
  // > 1200ms: Extended closure -> Backspace / Undo
  // -----------------------------------------------------------------------
  useEffect(() => {
    const isBlinking = packet.isBlinking;
    const isLockedOut = isStandby || isLocalSpeaking;
    const now = performance.now();

    if (now < cooldownUntilRef.current) {
      wasBlinkingRef.current = isBlinking;
      return;
    }

    // Eye Closure Initiated (false -> true)
    if (isBlinking && !wasBlinkingRef.current) {
      if (isLockedOut) {
        closureStartTimeRef.current = null;
        backspaceFiredRef.current = false;
        setBlinkPhase('idle');
        setBlinkProgressRatio(0);
        setBlinkProgressPercent(0);
      } else {
        closureStartTimeRef.current = now;
        backspaceFiredRef.current = false;
        setBlinkPhase('closing');
        setBlinkProgressRatio(0.05);
        setBlinkProgressPercent(5);
      }
    }

    // Eye Opening Completed (true -> false)
    if (!isBlinking && wasBlinkingRef.current) {
      if (closureStartTimeRef.current !== null && !isLockedOut) {
        const duration = now - closureStartTimeRef.current;

        const minMs = calibrationRef.current.blinkMinMs || 350;
        const maxMs = calibrationRef.current.blinkMaxMs || 850;

        if (duration < minMs - 100) {
          // Involuntary natural lubrication blink -> Ignored
          setBlinkPhase('idle');
          setBlinkProgressRatio(0);
          setBlinkProgressPercent(0);
        } else if (duration >= minMs && duration <= maxMs && !backspaceFiredRef.current) {
          // Intentional selection click (customizable window) -> Trigger selection!
          setBlinkPhase('triggered');
          setBlinkProgressRatio(1.0);
          setBlinkProgressPercent(100);
          setLastTriggerTimestamp(Date.now());

          if (onSelectRef.current) {
            onSelectRef.current(targetedRowRef.current, targetedColRef.current);
          }

          // 300ms refractory cooldown
          cooldownUntilRef.current = performance.now() + 300;

          setTimeout(() => {
            setBlinkPhase('idle');
            setBlinkProgressRatio(0);
            setBlinkProgressPercent(0);
          }, 300);
        } else {
          // Deadband or release after long hold
          setBlinkPhase('idle');
          setBlinkProgressRatio(0);
          setBlinkProgressPercent(0);
        }
      } else {
        setBlinkPhase('idle');
        setBlinkProgressRatio(0);
        setBlinkProgressPercent(0);
      }

      closureStartTimeRef.current = null;
      backspaceFiredRef.current = false;
    }

    wasBlinkingRef.current = isBlinking;
  }, [packet.isBlinking, isStandby, isLocalSpeaking]);

  // High-Resolution Frame Loop for Live Progress Accumulation & >1200ms Long Hold
  useEffect(() => {
    let active = true;

    const tick = () => {
      if (!active) return;

      const isBlinking = packet.isBlinking;
      const isLockedOut = isStandby || isLocalSpeaking;

      if (isBlinking && closureStartTimeRef.current !== null && !isLockedOut) {
        const now = performance.now();
        const duration = now - closureStartTimeRef.current;
        setBlinkElapsedMs(Math.round(duration));

        const minMs = calibrationRef.current.blinkMinMs || 350;
        const maxMs = calibrationRef.current.blinkMaxMs || 850;

        if (duration < minMs) {
          // 0% to 50%
          const ratio = Math.min(0.5, (duration / minMs) * 0.5);
          setBlinkPhase('closing');
          setBlinkProgressRatio(ratio);
          setBlinkProgressPercent(Math.round(ratio * 100));
        } else if (duration >= minMs && duration <= maxMs) {
          // 50% to 100% intentional selection click window
          const windowRatio = (duration - minMs) / Math.max(50, maxMs - minMs);
          const ratio = 0.5 + windowRatio * 0.5;
          setBlinkPhase('intentional_window');
          setBlinkProgressRatio(Math.min(1.0, ratio));
          setBlinkProgressPercent(Math.min(100, Math.round(ratio * 100)));
        } else if (duration > maxMs && duration < 1200) {
          setBlinkPhase('resting_rejected');
          setBlinkProgressRatio(0.85);
          setBlinkProgressPercent(85);
        } else if (duration >= 1200) {
          // Extended closure (> 1200ms) -> Triggers backspace / undo
          setBlinkPhase('long_hold');
          setBlinkProgressRatio(1.0);
          setBlinkProgressPercent(100);

          if (!backspaceFiredRef.current) {
            backspaceFiredRef.current = true;
            setLastTriggerTimestamp(Date.now());
            if (onBackspaceRef.current) {
              onBackspaceRef.current();
            }
          }
        }
      } else if (!isBlinking && blinkPhase !== 'triggered') {
        setBlinkElapsedMs(0);
      }

      animFrameRef.current = requestAnimationFrame(tick);
    };

    animFrameRef.current = requestAnimationFrame(tick);

    return () => {
      active = false;
      if (animFrameRef.current !== null) {
        cancelAnimationFrame(animFrameRef.current);
      }
    };
  }, [packet.isBlinking, isStandby, isLocalSpeaking, blinkPhase]);

  // Calibration action: zero out current position to exact center (0.50, 0.50, yaw 0, pitch 0)
  const calibrateCenter = useCallback(() => {
    setCalibration(prev => {
      const next: CalibrationOffset = {
        yawOffset: telemetry.packet.yaw + (prev.yawOffset || 0),
        pitchOffset: telemetry.packet.pitch + (prev.pitchOffset || 0),
        irisXOffset: (telemetry.packet.iris.x - 0.50) + (prev.irisXOffset || 0),
        irisYOffset: (telemetry.packet.iris.y - 0.50) + (prev.irisYOffset || 0),
      };
      calibrationRef.current = next;
      return next;
    });
  }, [telemetry.packet.yaw, telemetry.packet.pitch, telemetry.packet.iris.x, telemetry.packet.iris.y]);

  const resetCalibration = useCallback(() => {
    const zero: CalibrationOffset = { yawOffset: 0, pitchOffset: 0, irisXOffset: 0, irisYOffset: 0 };
    setCalibration(zero);
    calibrationRef.current = zero;
    pitchFilter.current.reset();
    yawFilter.current.reset();
    rollFilter.current.reset();
    irisXFilter.current.reset();
    irisYFilter.current.reset();
  }, []);

  const injectBlink = useCallback((durationMs = 450) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ action: 'inject_blink', durationMs }));
    }
  }, []);

  const toggleTalking = useCallback((talking: boolean) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ action: 'toggle_talking', talking }));
    }
  }, []);

  const setExpression = useCallback((expression: string) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ action: 'set_expression', expression }));
    }
  }, []);

  const setCustomCalibration = useCallback((newCal: CalibrationOffset) => {
    setCalibration(newCal);
    calibrationRef.current = newCal;
    try {
      localStorage.setItem('neuroscribe_calibration', JSON.stringify(newCal));
    } catch {}
  }, []);

  const broadcastPhraseUpdate = useCallback((text: string, tokens: string[]) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({
        action: 'phrase_update',
        text,
        tokens,
      }));
    }
  }, []);

  const broadcastUrgentAlert = useCallback((alert: CaregiverMessage) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({
        action: 'urgent_alert',
        alert,
      }));
    } else {
      setIncomingCaregiverMessages((prev) => [alert, ...prev]);
    }
  }, []);

  const broadcastCaregiverAck = useCallback((id: string, ackBy = 'Caregiver') => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({
        action: 'caregiver_ack',
        id,
        ackBy,
      }));
    }
  }, []);

  const broadcastCaregiverReply = useCallback((text: string) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({
        action: 'caregiver_reply',
        text,
      }));
    }
  }, []);

  const broadcastCaregiverMessage = useCallback((msg: CaregiverMessage) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({
        action: 'forward_caregiver_message',
        payload: msg,
      }));
    } else {
      setIncomingCaregiverMessages((prev) => [msg, ...prev]);
    }
  }, []);

  const blinkProgress: BlinkProgress = {
    phase: blinkPhase,
    elapsedMs: blinkElapsedMs,
    progressRatio: blinkProgressRatio,
    blinkProgress: blinkProgressPercent,
    isLockedOut: isStandby || isLocalSpeaking,
    lastTriggerTimestamp,
  };

  return {
    telemetry,
    packet,
    mode,
    isStandby,
    dominantExpression,
    gridIndex: { row: targetedRow, col: targetedCol },
    activeRow: targetedRow,
    activeCol: targetedCol,
    targetedRow,
    targetedCol,
    targetedIndex: targetedRow * 3 + targetedCol,
    blinkProgress,
    isConnected,
    isLocalSpeaking,
    calibrateCenter,
    resetCalibration,
    calibration,
    setCustomCalibration,
    injectBlink,
    toggleTalking,
    setExpression,
    broadcastCaregiverMessage,
    broadcastPhraseUpdate,
    broadcastUrgentAlert,
    broadcastCaregiverAck,
    broadcastCaregiverReply,
    incomingCaregiverMessages,
  };
}
