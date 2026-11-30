// src/types/telemetry.ts
// NeuroScribe Studio: Core Telemetry, Biometric Packets & AAC State Types

/**
 * Interaction mode governed by conversational gating
 */
export type InteractionMode = 'FOCUS' | 'STANDBY_TALKING' | 'STANDBY_EYE_CONTACT';

/**
 * Dominant facial expression parsed from SmartSpectra probability distributions
 */
export interface DominantExpression {
  name: 'neutral' | 'happiness' | 'surprise' | 'sadness' | 'anger' | string;
  confidence: number;
}

/**
 * Core normalized telemetry packet emitted from SmartSpectra SDK or fallback daemon
 */
export interface BiometricPacket {
  timestamp: number; // microsecond epoch (Date.now() * 1000)
  iris: {
    x: number; // normalized 0 to 1
    y: number; // normalized 0 to 1
  };
  pitch: number; // degrees (-30 to +30)
  yaw: number;   // degrees (-45 to +45)
  roll: number;  // degrees
  isBlinking: boolean;
  isTalking: boolean;
  respiratoryTrace: number; // normalized chest displacement (0 to 1 or -1 to 1)
  validationStatus: string;
  dominantExpression: DominantExpression;
}

/**
 * AAC Communication Card Category
 */
export type AACCategory = 'Physical' | 'People' | 'Comfort' | 'Dialogue' | 'Emergency';

/**
 * Contextual Hierarchical Board Identifiers
 */
export type BoardId =
  | 'root'
  | 'physical'
  | 'comfort'
  | 'people'
  | 'dialogue'
  | 'expressions'
  | 'emergency';

/**
 * Assistive Augmentative & Alternative Communication (AAC) Card definition
 */
export interface AACCard {
  id: string;
  label: string;
  icon: string;
  subphrase: string;
  category: AACCategory;

  // Extended clinical & UI presentation properties
  phrase?: string;
  iconName?: string;
  urgent?: boolean;
  row?: number;
  col?: number;
  accentColor?: string;
  targetBoard?: BoardId;
  isBackCard?: boolean;
}

/**
 * Bedside caregiver message exchange
 */
export interface CaregiverMessage {
  id: string;
  text: string;
  timestamp: number;
  urgent: boolean;
  acknowledged: boolean;
  vitalsSnapshot?: {
    heartRate: number;
    respiratoryRate: number;
  };
}

/**
 * Spatial calibration offset (zero-point adjustment)
 */
export interface CalibrationOffset {
  yawOffset: number;
  pitchOffset: number;
  irisXOffset?: number;
  irisYOffset?: number;
  minX?: number;
  maxX?: number;
  minY?: number;
  maxY?: number;
  blinkMinMs?: number;
  blinkMaxMs?: number;
}

/**
 * Head pose orientation
 */
export interface HeadPose {
  pitch: number;
  yaw: number;
  roll: number;
}

/**
 * Gaze vector coordinates
 */
export interface GazePoint {
  x: number;
  y: number;
}

/**
 * Single vitals metric item with confidence
 */
export interface VitalsMetric {
  value: number;
  confidence: number;
  stable: boolean;
}

/**
 * Composite biometric telemetry snapshot used across the HUD and dashboard
 */
export interface BiometricTelemetry {
  timestampUs: number;
  source: 'live-sdk' | 'mock-simulation';
  connected: boolean;
  mode: InteractionMode;
  validation: {
    code: number;
    hint: string;
    ok: boolean;
  };
  face: {
    detected: boolean;
    confidence: number;
    blinking: boolean;
    talking: boolean;
    headPose: HeadPose;
    gaze: GazePoint;
    landmarksCount: number;
    landmarks?: Array<{ x: number; y: number; z?: number }>;
  };
  vitals: {
    heartRate: VitalsMetric;
    respiratoryRate: VitalsMetric;
    respiratoryTrace: number;
    hrvMs: number;
    stressIndex: number;
  };
  talkingLockout: boolean;
  isStandby: boolean;
  dominantExpression: DominantExpression;
  packet: BiometricPacket;
}

/**
 * Temporal Blink Phase
 */
export type BlinkPhase =
  | 'idle'
  | 'closing'
  | 'intentional_window'
  | 'long_hold'
  | 'resting_rejected'
  | 'triggered';

/**
 * Live blink accumulator progress
 */
export interface BlinkProgress {
  phase: BlinkPhase;
  elapsedMs: number;
  progressRatio: number; // 0.0 to 1.0 (or 0% to 100%)
  blinkProgress: number; // 0 to 100% integer
  isLockedOut: boolean;
  lastTriggerTimestamp: number;
}
