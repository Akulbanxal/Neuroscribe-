// src/hooks/useIntentionalBlink.ts
// Client-side Temporal Duration Discriminator (250ms / 350ms-850ms / >1200ms)

import { useState, useEffect, useRef } from 'react';
import { BlinkPhase, BlinkProgress } from '../types/telemetry';

export interface UseIntentionalBlinkOptions {
  isBlinking: boolean;
  isLockedOut: boolean;
  onSelect?: () => void;
  onBackspace?: () => void;
  onTrigger?: () => void; // Backward-compatible alias for onSelect
}

export function useIntentionalBlink({
  isBlinking,
  isLockedOut,
  onSelect,
  onBackspace,
  onTrigger,
}: UseIntentionalBlinkOptions): BlinkProgress {
  const [phase, setPhase] = useState<BlinkPhase>('idle');
  const [elapsedMs, setElapsedMs] = useState(0);
  const [progressRatio, setProgressRatio] = useState(0);
  const [blinkProgress, setBlinkProgress] = useState(0);
  const [lastTriggerTimestamp, setLastTriggerTimestamp] = useState(0);

  const closureStartTimeRef = useRef<number | null>(null);
  const wasBlinkingRef = useRef<boolean>(false);
  const animFrameRef = useRef<number | null>(null);
  const cooldownUntilRef = useRef<number>(0);
  const backspaceFiredRef = useRef<boolean>(false);

  // Keep callback refs up to date
  const onSelectRef = useRef(onSelect || onTrigger);
  const onBackspaceRef = useRef(onBackspace);

  useEffect(() => {
    onSelectRef.current = onSelect || onTrigger;
  }, [onSelect, onTrigger]);

  useEffect(() => {
    onBackspaceRef.current = onBackspace;
  }, [onBackspace]);

  useEffect(() => {
    const now = performance.now();

    // Honor refractory cooldown
    if (now < cooldownUntilRef.current) {
      wasBlinkingRef.current = isBlinking;
      return;
    }

    // -------------------------------------------------------------
    // TRANSITION: Eye Closure Initiated (false -> true)
    // -------------------------------------------------------------
    if (isBlinking && !wasBlinkingRef.current) {
      if (isLockedOut) {
        closureStartTimeRef.current = null;
        backspaceFiredRef.current = false;
        setPhase('idle');
        setProgressRatio(0);
        setBlinkProgress(0);
      } else {
        closureStartTimeRef.current = now;
        backspaceFiredRef.current = false;
        setPhase('closing');
        setProgressRatio(0.05);
        setBlinkProgress(5);
      }
    }

    // -------------------------------------------------------------
    // TRANSITION: Eye Opening Completed (true -> false)
    // -------------------------------------------------------------
    if (!isBlinking && wasBlinkingRef.current) {
      if (closureStartTimeRef.current !== null && !isLockedOut) {
        const duration = now - closureStartTimeRef.current;

        if (duration < 250) {
          // 1. Natural Involuntary Micro-Blink (<250ms) -> Ignored completely
          setPhase('idle');
          setProgressRatio(0);
          setBlinkProgress(0);
        } else if (duration >= 350 && duration <= 850 && !backspaceFiredRef.current) {
          // 2. Intentional Selection Click (350ms <= t <= 850ms) -> Emit onSelect
          setPhase('triggered');
          setProgressRatio(1.0);
          setBlinkProgress(100);
          setLastTriggerTimestamp(Date.now());

          if (onSelectRef.current) {
            onSelectRef.current();
          }

          // 300ms refractory cooldown to prevent double triggering
          cooldownUntilRef.current = performance.now() + 300;

          setTimeout(() => {
            setPhase('idle');
            setProgressRatio(0);
            setBlinkProgress(0);
          }, 300);
        } else if (duration > 850 && duration < 1200) {
          // Deadband zone between intentional click and long hold -> Dismiss cleanly
          setPhase('idle');
          setProgressRatio(0);
          setBlinkProgress(0);
        } else {
          // Reopening after long hold was already processed or rejected
          setPhase('idle');
          setProgressRatio(0);
          setBlinkProgress(0);
        }
      } else {
        setPhase('idle');
        setProgressRatio(0);
        setBlinkProgress(0);
      }

      closureStartTimeRef.current = null;
      backspaceFiredRef.current = false;
    }

    wasBlinkingRef.current = isBlinking;
  }, [isBlinking, isLockedOut]);

  // ---------------------------------------------------------------
  // High-Resolution Frame Loop for Live Progress Accumulation
  // ---------------------------------------------------------------
  useEffect(() => {
    let active = true;

    const tick = () => {
      if (!active) return;

      if (isBlinking && closureStartTimeRef.current !== null && !isLockedOut) {
        const now = performance.now();
        const duration = now - closureStartTimeRef.current;
        setElapsedMs(Math.round(duration));

        if (duration < 350) {
          // Approaching selection threshold (0% to 50%)
          const ratio = Math.min(0.5, (duration / 350) * 0.5);
          setPhase('closing');
          setProgressRatio(ratio);
          setBlinkProgress(Math.round(ratio * 100));
        } else if (duration >= 350 && duration <= 850) {
          // Active Intentional Selection Window (50% to 100%)
          const windowRatio = (duration - 350) / (850 - 350);
          const ratio = 0.5 + windowRatio * 0.5;
          setPhase('intentional_window');
          setProgressRatio(Math.min(1.0, ratio));
          setBlinkProgress(Math.min(100, Math.round(ratio * 100)));
        } else if (duration > 850 && duration < 1200) {
          // Transition into Long Hold zone
          setPhase('resting_rejected');
          setProgressRatio(0.85);
          setBlinkProgress(85);
        } else if (duration >= 1200) {
          // 3. Long Hold / Emergency Clear (t > 1200ms) -> Emit onBackspace once
          setPhase('long_hold');
          setProgressRatio(1.0);
          setBlinkProgress(100);

          if (!backspaceFiredRef.current) {
            backspaceFiredRef.current = true;
            setLastTriggerTimestamp(Date.now());
            if (onBackspaceRef.current) {
              onBackspaceRef.current();
            }
          }
        }
      } else if (!isBlinking && phase !== 'triggered') {
        setElapsedMs(0);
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
  }, [isBlinking, isLockedOut, phase]);

  return {
    phase,
    elapsedMs,
    progressRatio,
    blinkProgress,
    isLockedOut,
    lastTriggerTimestamp,
  };
}
