// src/components/SpatialDeck.tsx
// 3x2 Wave-Backdrop Interaction Deck for BCI Communication Interface
// Multi-Board Contextual Hierarchy: 2-Level Drill-Down (Categories -> Sub-Phrases -> Natural Sentence Assembly)
// Silky 60 FPS Spring Transitions, Category Wave Backdrops & Blink Hold Progress

import React, { useMemo, useState, useCallback, useRef } from 'react';
import {
  Droplet,
  Zap,
  Bed,
  Check,
  X,
  Bell,
  Lock,
  ArrowLeft,
  Heart,
  Users,
  Thermometer,
  Coffee,
  Wind,
  Clock,
  Sparkles,
} from 'lucide-react';
import {
  AACCard,
  BoardId,
  HeadPose,
  GazePoint,
  BlinkProgress,
  InteractionMode,
  DominantExpression,
} from '../types/telemetry';

// ---------------------------------------------------------------------------
// 1. ROOT CATEGORIES BOARD DEFINITION (6 Top-Level Categories)
// ---------------------------------------------------------------------------
export const ROOT_CATEGORY_CARDS: AACCard[] = [
  {
    id: 'cat-physical',
    label: 'PHYSICAL NEEDS',
    icon: 'droplet',
    iconName: 'droplet',
    subphrase: 'Water, Food, Pain, Temperature',
    category: 'Physical',
    row: 0,
    col: 0,
    accentColor: '#06b6d4',
    targetBoard: 'physical',
  },
  {
    id: 'cat-comfort',
    label: 'COMFORT & POSITION',
    icon: 'bed',
    iconName: 'bed',
    subphrase: 'Reposition, Elevate Head, Pillow',
    category: 'Comfort',
    row: 0,
    col: 1,
    accentColor: '#8b5cf6',
    targetBoard: 'comfort',
  },
  {
    id: 'cat-people',
    label: 'PEOPLE & CARE',
    icon: 'bell',
    iconName: 'bell',
    subphrase: 'Call Nurse, Family, Doctor',
    category: 'Emergency',
    urgent: true,
    row: 0,
    col: 2,
    accentColor: '#f97316',
    targetBoard: 'people',
  },
  {
    id: 'cat-dialogue',
    label: 'QUICK DIALOGUE',
    icon: 'check',
    iconName: 'check',
    subphrase: 'Yes, No, Thank You, Wait',
    category: 'Dialogue',
    row: 1,
    col: 0,
    accentColor: '#10b981',
    targetBoard: 'dialogue',
  },
  {
    id: 'cat-expressions',
    label: 'EXPRESSIONS',
    icon: 'heart',
    iconName: 'heart',
    subphrase: 'Tired, Cold, Anxious, Better',
    category: 'Dialogue',
    row: 1,
    col: 1,
    accentColor: '#38bdf8',
    targetBoard: 'expressions',
  },
  {
    id: 'cat-emergency',
    label: 'EMERGENCY',
    icon: 'zap',
    iconName: 'zap',
    subphrase: 'Immediate Assistance / Urgent',
    category: 'Emergency',
    urgent: true,
    row: 1,
    col: 2,
    accentColor: '#ef4444',
    targetBoard: 'emergency',
  },
];

// ---------------------------------------------------------------------------
// 2. SUB-BOARD CATALOGS (5 Sub-Phrases + [ ⬅ BACK TO CATEGORIES ] Slot 6)
// ---------------------------------------------------------------------------
export const SUB_BOARDS_CONFIG: Record<
  BoardId,
  { title: string; subtitle: string; cards: AACCard[] }
> = {
  root: {
    title: 'Categories Overview',
    subtitle: 'Select category to expand conversational options',
    cards: ROOT_CATEGORY_CARDS,
  },
  physical: {
    title: 'Physical Needs',
    subtitle: 'Select specific physical request',
    cards: [
      {
        id: 'sub-water',
        label: 'WATER',
        icon: 'droplet',
        iconName: 'droplet',
        subphrase: 'I need water, please',
        phrase: 'I need water, please.',
        category: 'Physical',
        row: 0,
        col: 0,
        accentColor: '#06b6d4',
      },
      {
        id: 'sub-food',
        label: 'FOOD',
        icon: 'coffee',
        iconName: 'coffee',
        subphrase: 'I would like some food',
        phrase: 'I would like something to eat, please.',
        category: 'Physical',
        row: 0,
        col: 1,
        accentColor: '#0284c7',
      },
      {
        id: 'sub-pain',
        label: 'PAIN RELIEF',
        icon: 'zap',
        iconName: 'zap',
        subphrase: 'Experiencing physical pain',
        phrase: 'I am experiencing physical pain, please help.',
        category: 'Emergency',
        urgent: true,
        row: 0,
        col: 2,
        accentColor: '#ef4444',
      },
      {
        id: 'sub-warm',
        label: 'TOO WARM',
        icon: 'thermometer',
        iconName: 'thermometer',
        subphrase: 'Feeling too hot',
        phrase: 'I feel too warm, please help cool the room.',
        category: 'Comfort',
        row: 1,
        col: 0,
        accentColor: '#f59e0b',
      },
      {
        id: 'sub-cold',
        label: 'TOO COLD',
        icon: 'thermometer',
        iconName: 'thermometer',
        subphrase: 'Need a blanket',
        phrase: 'I feel cold, please give me a blanket.',
        category: 'Comfort',
        row: 1,
        col: 1,
        accentColor: '#38bdf8',
      },
      {
        id: 'sub-back-physical',
        label: '⬅ BACK',
        icon: 'back',
        iconName: 'back',
        subphrase: 'Return to categories',
        category: 'Dialogue',
        row: 1,
        col: 2,
        accentColor: '#94a3b8',
        isBackCard: true,
      },
    ],
  },
  comfort: {
    title: 'Comfort & Position',
    subtitle: 'Select bed or posture adjustment',
    cards: [
      {
        id: 'sub-reposition',
        label: 'REPOSITION',
        icon: 'bed',
        iconName: 'bed',
        subphrase: 'Adjust bed position',
        phrase: 'Please adjust my bed position.',
        category: 'Comfort',
        row: 0,
        col: 0,
        accentColor: '#8b5cf6',
      },
      {
        id: 'sub-turn-left',
        label: 'TURN LEFT',
        icon: 'bed',
        iconName: 'bed',
        subphrase: 'Turn onto left side',
        phrase: 'Please help turn me onto my left side.',
        category: 'Comfort',
        row: 0,
        col: 1,
        accentColor: '#a855f7',
      },
      {
        id: 'sub-turn-right',
        label: 'TURN RIGHT',
        icon: 'bed',
        iconName: 'bed',
        subphrase: 'Turn onto right side',
        phrase: 'Please help turn me onto my right side.',
        category: 'Comfort',
        row: 0,
        col: 2,
        accentColor: '#a855f7',
      },
      {
        id: 'sub-elevate',
        label: 'ELEVATE HEAD',
        icon: 'bed',
        iconName: 'bed',
        subphrase: 'Raise head of bed',
        phrase: 'Please raise the head of my bed.',
        category: 'Comfort',
        row: 1,
        col: 0,
        accentColor: '#c084fc',
      },
      {
        id: 'sub-pillow',
        label: 'ADJUST PILLOW',
        icon: 'bed',
        iconName: 'bed',
        subphrase: 'Reposition pillow',
        phrase: 'Please adjust my pillow, thank you.',
        category: 'Comfort',
        row: 1,
        col: 1,
        accentColor: '#818cf8',
      },
      {
        id: 'sub-back-comfort',
        label: '⬅ BACK',
        icon: 'back',
        iconName: 'back',
        subphrase: 'Return to categories',
        category: 'Dialogue',
        row: 1,
        col: 2,
        accentColor: '#94a3b8',
        isBackCard: true,
      },
    ],
  },
  people: {
    title: 'People & Care',
    subtitle: 'Contact staff or family',
    cards: [
      {
        id: 'sub-nurse',
        label: 'CALL NURSE',
        icon: 'bell',
        iconName: 'bell',
        subphrase: 'Call attending nurse',
        phrase: 'Please call the attending nurse.',
        category: 'Emergency',
        urgent: true,
        row: 0,
        col: 0,
        accentColor: '#f97316',
      },
      {
        id: 'sub-doctor',
        label: 'ASK DOCTOR',
        icon: 'users',
        iconName: 'users',
        subphrase: 'Need to see doctor',
        phrase: 'I need to see the doctor when available.',
        category: 'People',
        row: 0,
        col: 1,
        accentColor: '#3b82f6',
      },
      {
        id: 'sub-family',
        label: 'CALL FAMILY',
        icon: 'heart',
        iconName: 'heart',
        subphrase: 'Contact my family',
        phrase: 'Please contact my family for me.',
        category: 'People',
        row: 0,
        col: 2,
        accentColor: '#ec4899',
      },
      {
        id: 'sub-hand',
        label: 'HOLD HAND',
        icon: 'heart',
        iconName: 'heart',
        subphrase: 'Stay with me',
        phrase: 'Please stay with me and hold my hand.',
        category: 'People',
        row: 1,
        col: 0,
        accentColor: '#f43f5e',
      },
      {
        id: 'sub-suction',
        label: 'SUCTION NEEDED',
        icon: 'alert',
        iconName: 'alert',
        subphrase: 'Airway suctioning',
        phrase: 'I need oral suctioning assistance, please.',
        category: 'Emergency',
        urgent: true,
        row: 1,
        col: 1,
        accentColor: '#ef4444',
      },
      {
        id: 'sub-back-people',
        label: '⬅ BACK',
        icon: 'back',
        iconName: 'back',
        subphrase: 'Return to categories',
        category: 'Dialogue',
        row: 1,
        col: 2,
        accentColor: '#94a3b8',
        isBackCard: true,
      },
    ],
  },
  dialogue: {
    title: 'Quick Dialogue',
    subtitle: 'High-frequency conversational responses',
    cards: [
      {
        id: 'sub-yes',
        label: 'YES / AGREE',
        icon: 'check',
        iconName: 'check',
        subphrase: 'Yes, I agree',
        phrase: 'Yes, I agree.',
        category: 'Dialogue',
        row: 0,
        col: 0,
        accentColor: '#10b981',
      },
      {
        id: 'sub-no',
        label: 'NO / DISAGREE',
        icon: 'x',
        iconName: 'x',
        subphrase: 'No, please stop',
        phrase: 'No, please stop.',
        category: 'Dialogue',
        row: 0,
        col: 1,
        accentColor: '#64748b',
      },
      {
        id: 'sub-thankyou',
        label: 'THANK YOU',
        icon: 'heart',
        iconName: 'heart',
        subphrase: 'Thank you very much',
        phrase: 'Thank you very much.',
        category: 'Dialogue',
        row: 0,
        col: 2,
        accentColor: '#06b6d4',
      },
      {
        id: 'sub-wait',
        label: 'WAIT A MOMENT',
        icon: 'clock',
        iconName: 'clock',
        subphrase: 'Please give me a moment',
        phrase: 'Please wait a moment.',
        category: 'Dialogue',
        row: 1,
        col: 0,
        accentColor: '#f59e0b',
      },
      {
        id: 'sub-understand',
        label: 'I UNDERSTAND',
        icon: 'check',
        iconName: 'check',
        subphrase: 'I understand',
        phrase: 'I understand what you are saying.',
        category: 'Dialogue',
        row: 1,
        col: 1,
        accentColor: '#34d399',
      },
      {
        id: 'sub-back-dialogue',
        label: '⬅ BACK',
        icon: 'back',
        iconName: 'back',
        subphrase: 'Return to categories',
        category: 'Dialogue',
        row: 1,
        col: 2,
        accentColor: '#94a3b8',
        isBackCard: true,
      },
    ],
  },
  expressions: {
    title: 'Personal Expressions',
    subtitle: 'Current emotional & somatic state',
    cards: [
      {
        id: 'sub-tired',
        label: 'I AM TIRED',
        icon: 'bed',
        iconName: 'bed',
        subphrase: 'Feeling very tired',
        phrase: 'I am feeling very tired.',
        category: 'Comfort',
        row: 0,
        col: 0,
        accentColor: '#6366f1',
      },
      {
        id: 'sub-better',
        label: 'FEEL BETTER',
        icon: 'heart',
        iconName: 'heart',
        subphrase: 'Feeling improved',
        phrase: 'I am feeling much better now, thank you.',
        category: 'Dialogue',
        row: 0,
        col: 1,
        accentColor: '#10b981',
      },
      {
        id: 'sub-anxious',
        label: 'FEELING ANXIOUS',
        icon: 'alert',
        iconName: 'alert',
        subphrase: 'Feeling uneasy',
        phrase: 'I am feeling anxious right now.',
        category: 'Dialogue',
        row: 0,
        col: 2,
        accentColor: '#f59e0b',
      },
      {
        id: 'sub-breathe',
        label: 'HARD TO BREATHE',
        icon: 'wind',
        iconName: 'wind',
        subphrase: 'Shortness of breath',
        phrase: 'It is difficult for me to breathe right now.',
        category: 'Emergency',
        urgent: true,
        row: 1,
        col: 0,
        accentColor: '#ef4444',
      },
      {
        id: 'sub-spirits',
        label: 'IN GOOD SPIRITS',
        icon: 'sparkles',
        iconName: 'sparkles',
        subphrase: 'Doing okay today',
        phrase: 'I am doing okay and in good spirits.',
        category: 'Dialogue',
        row: 1,
        col: 1,
        accentColor: '#06b6d4',
      },
      {
        id: 'sub-back-expressions',
        label: '⬅ BACK',
        icon: 'back',
        iconName: 'back',
        subphrase: 'Return to categories',
        category: 'Dialogue',
        row: 1,
        col: 2,
        accentColor: '#94a3b8',
        isBackCard: true,
      },
    ],
  },
  emergency: {
    title: 'Immediate Emergency',
    subtitle: 'Critical urgent assistance alerts',
    cards: [
      {
        id: 'sub-urgent-help',
        label: 'URGENT HELP',
        icon: 'zap',
        iconName: 'zap',
        subphrase: 'Immediate help needed',
        phrase: 'I need immediate emergency assistance right now!',
        category: 'Emergency',
        urgent: true,
        row: 0,
        col: 0,
        accentColor: '#ef4444',
      },
      {
        id: 'sub-cant-breathe',
        label: 'CANNOT BREATHE',
        icon: 'wind',
        iconName: 'wind',
        subphrase: 'Severe respiratory distress',
        phrase: 'Emergency: I cannot breathe properly!',
        category: 'Emergency',
        urgent: true,
        row: 0,
        col: 1,
        accentColor: '#dc2626',
      },
      {
        id: 'sub-severe-pain',
        label: 'SEVERE PAIN',
        icon: 'zap',
        iconName: 'zap',
        subphrase: 'Acute severe pain',
        phrase: 'Emergency: I am having severe, acute pain!',
        category: 'Emergency',
        urgent: true,
        row: 0,
        col: 2,
        accentColor: '#e11d48',
      },
      {
        id: 'sub-choking',
        label: 'CHOKING',
        icon: 'alert',
        iconName: 'alert',
        subphrase: 'Airway obstruction',
        phrase: 'Emergency: I have a choking sensation!',
        category: 'Emergency',
        urgent: true,
        row: 1,
        col: 0,
        accentColor: '#b91c1c',
      },
      {
        id: 'sub-fall',
        label: 'FALL ALERT',
        icon: 'alert',
        iconName: 'alert',
        subphrase: 'Slipped or unstable',
        phrase: 'Emergency: I slipped or need immediate stabilizing!',
        category: 'Emergency',
        urgent: true,
        row: 1,
        col: 1,
        accentColor: '#f97316',
      },
      {
        id: 'sub-back-emergency',
        label: '⬅ BACK',
        icon: 'back',
        iconName: 'back',
        subphrase: 'Return to categories',
        category: 'Dialogue',
        row: 1,
        col: 2,
        accentColor: '#94a3b8',
        isBackCard: true,
      },
    ],
  },
};

export const CORE_AAC_CARDS = ROOT_CATEGORY_CARDS;

export function getCardsForBoard(boardId: BoardId): AACCard[] {
  return SUB_BOARDS_CONFIG[boardId]?.cards || ROOT_CATEGORY_CARDS;
}

interface SpatialDeckProps {
  cards?: AACCard[];
  focusedCardId: string | null;
  onSelectCard: (card: AACCard) => void;
  headPose: HeadPose;
  gaze?: GazePoint;
  blinkProgress: BlinkProgress;
  talkingLockout: boolean;
  mode?: InteractionMode;
  dominantExpression?: DominantExpression;
  currentBoardId?: BoardId;
  onBoardChange?: (boardId: BoardId) => void;
}

// ---------------------------------------------------------------------------
// 3. ORGANIC SVG LIQUID WAVE GRAPHICS
// ---------------------------------------------------------------------------
const CardWaveBackground: React.FC<{ card: AACCard }> = ({ card }) => {
  const isEmergency = card.category === 'Emergency' || card.urgent;
  const isComfort = card.category === 'Comfort';
  const isPhysical = card.category === 'Physical';
  const isBack = !!card.isBackCard;

  if (isBack) {
    return (
      <svg
        className="absolute inset-0 w-full h-full pointer-events-none opacity-30 group-hover:opacity-50 transition-opacity duration-300"
        preserveAspectRatio="none"
        viewBox="0 0 400 240"
        fill="none"
      >
        <path
          d="M0,135 C85,185 175,95 265,145 C335,190 370,130 400,115 L400,240 L0,240 Z"
          fill="#334155"
          fillOpacity="0.3"
        />
        <path
          d="M0,135 C85,185 175,95 265,145 C335,190 370,130 400,115"
          stroke="#94a3b8"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  if (isEmergency) {
    return (
      <svg
        className="absolute inset-0 w-full h-full pointer-events-none opacity-50 group-hover:opacity-75 transition-opacity duration-300"
        preserveAspectRatio="none"
        viewBox="0 0 400 240"
        fill="none"
      >
        <defs>
          <linearGradient id={`wave-red-${card.id}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#f43f5e" stopOpacity="0.4" />
            <stop offset="50%" stopColor="#be123c" stopOpacity="0.25" />
            <stop offset="100%" stopColor="#4c0519" stopOpacity="0.05" />
          </linearGradient>
          <linearGradient id={`crest-red-${card.id}`} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#fb7185" stopOpacity="0.9" />
            <stop offset="55%" stopColor="#f43f5e" stopOpacity="0.9" />
            <stop offset="100%" stopColor="#f472b6" stopOpacity="0.4" />
          </linearGradient>
        </defs>
        <path
          d="M0,120 C100,70 150,175 240,110 C310,60 360,130 400,100 L400,240 L0,240 Z"
          fill={`url(#wave-red-${card.id})`}
        />
        <path
          d="M0,120 C100,70 150,175 240,110 C310,60 360,130 400,100"
          stroke={`url(#crest-red-${card.id})`}
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        <path
          d="M0,155 C120,110 180,205 280,145 C340,110 380,160 400,140"
          stroke="#fb7185"
          strokeWidth="1"
          strokeOpacity="0.4"
          strokeDasharray="4 4"
        />
      </svg>
    );
  }

  if (isComfort) {
    return (
      <svg
        className="absolute inset-0 w-full h-full pointer-events-none opacity-45 group-hover:opacity-65 transition-opacity duration-300"
        preserveAspectRatio="none"
        viewBox="0 0 400 240"
        fill="none"
      >
        <defs>
          <linearGradient id={`wave-purple-${card.id}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#8b5cf6" stopOpacity="0.4" />
            <stop offset="50%" stopColor="#6d28d9" stopOpacity="0.25" />
            <stop offset="100%" stopColor="#2e1065" stopOpacity="0.05" />
          </linearGradient>
          <linearGradient id={`crest-purple-${card.id}`} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#c084fc" stopOpacity="0.9" />
            <stop offset="60%" stopColor="#a855f7" stopOpacity="0.8" />
            <stop offset="100%" stopColor="#818cf8" stopOpacity="0.3" />
          </linearGradient>
        </defs>
        <path
          d="M0,140 C80,190 170,90 260,145 C330,190 370,125 400,110 L400,240 L0,240 Z"
          fill={`url(#wave-purple-${card.id})`}
        />
        <path
          d="M0,140 C80,190 170,90 260,145 C330,190 370,125 400,110"
          stroke={`url(#crest-purple-${card.id})`}
          strokeWidth="2.5"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  if (isPhysical) {
    return (
      <svg
        className="absolute inset-0 w-full h-full pointer-events-none opacity-45 group-hover:opacity-65 transition-opacity duration-300"
        preserveAspectRatio="none"
        viewBox="0 0 400 240"
        fill="none"
      >
        <defs>
          <linearGradient id={`wave-cyan-${card.id}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#06b6d4" stopOpacity="0.4" />
            <stop offset="50%" stopColor="#0284c7" stopOpacity="0.25" />
            <stop offset="100%" stopColor="#082f49" stopOpacity="0.05" />
          </linearGradient>
          <linearGradient id={`crest-cyan-${card.id}`} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#22d3ee" stopOpacity="0.8" />
            <stop offset="70%" stopColor="#06b6d4" stopOpacity="0.9" />
            <stop offset="100%" stopColor="#38bdf8" stopOpacity="0.3" />
          </linearGradient>
        </defs>
        <path
          d="M0,130 C90,80 160,180 250,120 C320,70 360,110 400,95 L400,240 L0,240 Z"
          fill={`url(#wave-cyan-${card.id})`}
        />
        <path
          d="M0,130 C90,80 160,180 250,120 C320,70 360,110 400,95"
          stroke={`url(#crest-cyan-${card.id})`}
          strokeWidth="2.5"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  // Dialogue / Expressions: Emerald Aurora
  return (
    <svg
      className="absolute inset-0 w-full h-full pointer-events-none opacity-45 group-hover:opacity-65 transition-opacity duration-300"
      preserveAspectRatio="none"
      viewBox="0 0 400 240"
      fill="none"
    >
      <defs>
        <linearGradient id={`wave-emerald-${card.id}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#10b981" stopOpacity="0.4" />
          <stop offset="50%" stopColor="#047857" stopOpacity="0.25" />
          <stop offset="100%" stopColor="#064e3b" stopOpacity="0.05" />
        </linearGradient>
        <linearGradient id={`crest-emerald-${card.id}`} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#6ee7b7" stopOpacity="0.9" />
          <stop offset="60%" stopColor="#34d399" stopOpacity="0.8" />
          <stop offset="100%" stopColor="#2dd4bf" stopOpacity="0.4" />
        </linearGradient>
      </defs>
      <path
        d="M0,125 C95,75 165,175 255,115 C325,70 365,115 400,105 L400,240 L0,240 Z"
        fill={`url(#wave-emerald-${card.id})`}
      />
      <path
        d="M0,125 C95,75 165,175 255,115 C325,70 365,115 400,105"
        stroke={`url(#crest-emerald-${card.id})`}
        strokeWidth="2.5"
        strokeLinecap="round"
      />
    </svg>
  );
};

// ---------------------------------------------------------------------------
// 4. ICON DISPATCHER
// ---------------------------------------------------------------------------
const renderCardIcon = (card: AACCard) => {
  const iconProps = { className: 'w-6 h-6' };

  if (card.isBackCard) {
    return (
      <div className="w-12 h-12 rounded-full bg-slate-800/90 border border-slate-600 text-slate-200 flex items-center justify-center shadow-[0_0_15px_rgba(148,163,184,0.3)]">
        <ArrowLeft className="w-6 h-6 stroke-[2.5]" />
      </div>
    );
  }

  if (card.urgent || card.category === 'Emergency') {
    return (
      <div className="w-12 h-12 rounded-full bg-rose-500/20 border border-rose-400/40 text-rose-300 flex items-center justify-center shadow-[0_0_15px_rgba(244,63,94,0.3)]">
        {card.iconName === 'bell' ? (
          <Bell {...iconProps} />
        ) : card.iconName === 'wind' ? (
          <Wind {...iconProps} />
        ) : (
          <Zap {...iconProps} />
        )}
      </div>
    );
  }

  if (card.category === 'Comfort') {
    return (
      <div className="w-12 h-12 rounded-full bg-indigo-500/20 border border-indigo-400/40 text-indigo-300 flex items-center justify-center shadow-[0_0_15px_rgba(99,102,241,0.3)]">
        {card.iconName === 'thermometer' ? (
          <Thermometer {...iconProps} />
        ) : (
          <Bed {...iconProps} />
        )}
      </div>
    );
  }

  if (card.category === 'Physical') {
    return (
      <div className="w-12 h-12 rounded-full bg-cyan-500/20 border border-cyan-400/40 text-cyan-300 flex items-center justify-center shadow-[0_0_15px_rgba(6,182,212,0.3)]">
        {card.iconName === 'coffee' ? (
          <Coffee {...iconProps} />
        ) : (
          <Droplet {...iconProps} />
        )}
      </div>
    );
  }

  if (card.iconName === 'heart') {
    return (
      <div className="w-12 h-12 rounded-full bg-pink-500/20 border border-pink-400/40 text-pink-300 flex items-center justify-center shadow-[0_0_15px_rgba(236,72,153,0.3)]">
        <Heart {...iconProps} />
      </div>
    );
  }

  if (card.iconName === 'x') {
    return (
      <div className="w-12 h-12 rounded-full bg-slate-700/40 border border-slate-500/40 text-slate-200 flex items-center justify-center shadow-[0_0_15px_rgba(100,116,139,0.3)]">
        <X className="w-6 h-6 stroke-[3]" />
      </div>
    );
  }

  if (card.iconName === 'clock') {
    return (
      <div className="w-12 h-12 rounded-full bg-amber-500/20 border border-amber-400/40 text-amber-300 flex items-center justify-center shadow-[0_0_15px_rgba(245,158,11,0.3)]">
        <Clock {...iconProps} />
      </div>
    );
  }

  if (card.iconName === 'sparkles') {
    return (
      <div className="w-12 h-12 rounded-full bg-cyan-500/20 border border-cyan-400/40 text-cyan-300 flex items-center justify-center shadow-[0_0_15px_rgba(6,182,212,0.3)]">
        <Sparkles {...iconProps} />
      </div>
    );
  }

  if (card.iconName === 'users') {
    return (
      <div className="w-12 h-12 rounded-full bg-blue-500/20 border border-blue-400/40 text-blue-300 flex items-center justify-center shadow-[0_0_15px_rgba(59,130,246,0.3)]">
        <Users {...iconProps} />
      </div>
    );
  }

  // Default: Emerald Check
  return (
    <div className="w-12 h-12 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 flex items-center justify-center shadow-[0_0_15px_rgba(16,185,129,0.3)]">
      <Check className="w-6 h-6 stroke-[3]" />
    </div>
  );
};

export const SpatialDeck: React.FC<SpatialDeckProps> = ({
  focusedCardId,
  onSelectCard,
  headPose,
  blinkProgress,
  talkingLockout,
  mode = 'FOCUS',
  currentBoardId = 'root',
  onBoardChange,
}) => {
  const isStandby = mode !== 'FOCUS' || talkingLockout;
  const [internalBoardId, setInternalBoardId] = useState<BoardId>(currentBoardId);
  const activeBoardId = onBoardChange ? currentBoardId : internalBoardId;

  const [shockwaveCardId, setShockwaveCardId] = useState<string | null>(null);
  const lastSelectTimestampRef = useRef<number>(0);

  const activeBoardConfig = SUB_BOARDS_CONFIG[activeBoardId] || SUB_BOARDS_CONFIG.root;
  const cards = activeBoardConfig.cards;

  // Smooth ±4° 3D Parallax Tilt
  const deckTransform = useMemo(() => {
    const rawRotY = headPose.yaw * 0.16;
    const rawRotX = -headPose.pitch * 0.16;
    const rotY = Number(Math.max(-4, Math.min(4, rawRotY)).toFixed(2));
    const rotX = Number(Math.max(-4, Math.min(4, rawRotX)).toFixed(2));
    return `perspective(1200px) rotateY(${rotY}deg) rotateX(${rotX}deg)`;
  }, [headPose.yaw, headPose.pitch]);

  // Handle Card Click (Drill-Down Category vs Sub-Phrase Selection)
  const handleCardClick = useCallback(
    (card: AACCard) => {
      if (isStandby) return;
      const now = Date.now();
      if (now - lastSelectTimestampRef.current < 300) return;
      lastSelectTimestampRef.current = now;

      setShockwaveCardId(card.id);
      setTimeout(() => setShockwaveCardId(null), 180);

      if (card.isBackCard) {
        // Return to root category board
        if (onBoardChange) onBoardChange('root');
        else setInternalBoardId('root');
        return;
      }

      if (card.targetBoard) {
        // Drill down into category sub-board
        if (onBoardChange) onBoardChange(card.targetBoard);
        else setInternalBoardId(card.targetBoard);
        return;
      }

      // Normal Sub-Phrase selection -> Emit to sentence builder!
      onSelectCard(card);

      // Auto-return smoothly to root board after selection
      if (activeBoardId !== 'root') {
        setTimeout(() => {
          if (onBoardChange) onBoardChange('root');
          else setInternalBoardId('root');
        }, 400);
      }
    },
    [isStandby, activeBoardId, onBoardChange, onSelectCard]
  );

  return (
    <div className="relative w-full h-full flex flex-col items-center justify-center perspective-container overflow-hidden select-none">
      {/* Breadcrumb Navigation Header */}
      {activeBoardId !== 'root' && (
        <div className="absolute top-0 left-2 right-2 z-30 flex items-center justify-between pb-1 pointer-events-none animate-in fade-in duration-200">
          <div className="flex items-center gap-2 text-xs font-mono font-bold text-cyan-300">
            <span className="opacity-60">CATEGORIES</span>
            <span className="text-slate-500">/</span>
            <span className="text-white px-2 py-0.5 rounded-lg bg-cyan-950/80 border border-cyan-500/40">
              {activeBoardConfig.title.toUpperCase()}
            </span>
          </div>

          <div className="text-[11px] font-mono text-slate-400">
            Slot 6 = Back to Categories
          </div>
        </div>
      )}

      {/* Attentive Standby Gating Overlay Banner */}
      {isStandby && (
        <div className="absolute inset-0 z-40 flex items-center justify-center p-6 bg-[#070B14]/80 backdrop-blur-xl animate-in fade-in duration-300 pointer-events-auto">
          <div className="px-8 py-5 rounded-3xl bg-slate-900/95 border border-amber-400/70 shadow-[0_25px_60px_rgba(245,158,11,0.25)] text-center flex items-center gap-4.5 max-w-lg transform animate-in zoom-in-95 duration-200">
            <div className="p-3.5 rounded-2xl bg-amber-500/20 border border-amber-500/40 text-amber-400 shrink-0">
              <Lock className="w-6 h-6 text-amber-400 animate-pulse" />
            </div>

            <div className="text-left">
              <h2 className="text-sm font-bold tracking-wider text-amber-300 uppercase font-sans">
                STANDBY: CAREGIVER CONVERSATION ACTIVE
              </h2>
              <p className="text-xs text-slate-300 mt-0.5 leading-relaxed font-normal">
                Patient is engaged in direct verbal dialogue or looking up at caregiver. Gaze targeting paused.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Main 3x2 Grid Filling the Main Space: grid grid-cols-3 grid-rows-2 gap-5 h-[62vh] */}
      <div
        className="w-full h-[62vh] preserve-3d spatial-transition flex items-center justify-center"
        style={{
          transform: deckTransform,
        }}
      >
        <div className="grid grid-cols-3 grid-rows-2 gap-5 w-full h-full">
          {cards.map((card) => {
            const isFocused = card.id === focusedCardId;
            const isShockwave = card.id === shockwaveCardId;

            // Spatial Elevation & Scale
            const cardZ = isStandby ? -20 : isShockwave ? 10 : isFocused ? 20 : 0;
            const cardScale = isStandby ? 0.96 : isShockwave ? 0.98 : isFocused ? 1.02 : 1.0;
            const cardOpacity = isStandby ? 0.25 : 1.0;

            const progress = isFocused && !isStandby ? blinkProgress.blinkProgress : 0;

            // Card background styling based on category
            let backdropBg = 'bg-gradient-to-b from-[#081b33] via-[#051326] to-[#020b18]';
            if (card.isBackCard) {
              backdropBg = 'bg-gradient-to-b from-[#1e293b] via-[#0f172a] to-[#0a0f1d]';
            } else if (card.urgent || card.category === 'Emergency') {
              backdropBg = 'bg-gradient-to-b from-[#2e0915] via-[#20050d] to-[#120206]';
            } else if (card.category === 'Comfort') {
              backdropBg = 'bg-gradient-to-b from-[#180e30] via-[#100822] to-[#080314]';
            } else if (card.category === 'Dialogue') {
              backdropBg = 'bg-gradient-to-b from-[#092418] via-[#051910] to-[#020d08]';
            } else if (card.category === 'People') {
              backdropBg = 'bg-gradient-to-b from-[#2d111b] via-[#1f0911] to-[#110408]';
            }

            // Active vs Default Border & Halo
            const borderClasses = isFocused
              ? 'border-emerald-400 ring-2 ring-emerald-400/60 shadow-[0_0_35px_rgba(52,211,153,0.35)]'
              : card.isBackCard
              ? 'border-slate-700/90 hover:border-slate-500 shadow-xl'
              : 'border-slate-800/80 hover:border-slate-700/80 shadow-2xl';

            return (
              <div
                key={card.id}
                onClick={() => handleCardClick(card)}
                className={`group relative rounded-3xl p-6 flex flex-col justify-between cursor-pointer preserve-3d spatial-transition backdrop-blur-2xl h-full w-full overflow-hidden border ${backdropBg} ${borderClasses}`}
                style={{
                  transform: `scale(${cardScale}) translateZ(${cardZ}px)`,
                  opacity: cardOpacity,
                }}
              >
                {/* Internal Organic Glowing Liquid Wave Graphic across background */}
                <CardWaveBackground card={card} />

                {/* Tactile Ripple on Confirm */}
                {isShockwave && (
                  <div className="absolute inset-0 pointer-events-none rounded-3xl animate-ping opacity-60 bg-emerald-400/30" />
                )}

                {/* Top Row: Icon & Status / [TARGETED] Pill */}
                <div className="flex items-start justify-between z-10">
                  {renderCardIcon(card)}

                  {/* Active [TARGETED] pill badge */}
                  {isFocused && !isStandby && (
                    <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/60 text-emerald-300 text-[11px] font-mono font-bold tracking-wider animate-pulse shadow-[0_0_12px_rgba(52,211,153,0.4)]">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
                      <span>TARGETED</span>
                    </div>
                  )}

                  {/* Category drill-down indicator */}
                  {!isFocused && card.targetBoard && (
                    <span className="text-[10px] font-mono text-slate-400 bg-slate-900/80 px-2 py-0.5 rounded-full border border-slate-700">
                      SUB-MENU
                    </span>
                  )}
                </div>

                {/* Bottom Row: Large Bold Title & Sub-Phrase */}
                <div className="z-10 mt-auto pt-3">
                  <h3 className="text-2xl font-extrabold tracking-tight text-white mb-1 drop-shadow-md">
                    {card.label}
                  </h3>
                  <p className="text-sm font-medium text-slate-300 drop-shadow-sm leading-snug">
                    {card.subphrase || card.phrase}
                  </p>
                </div>

                {/* Perimeter / Bottom Edge Glowing Blink Hold Progress Bar (0% to 100%) */}
                {isFocused && !isStandby && progress > 0 && (
                  <div className="absolute bottom-0 left-0 right-0 h-2 bg-slate-950/60 overflow-hidden rounded-b-3xl z-20">
                    <div
                      className="h-full bg-gradient-to-r from-emerald-400 via-teal-300 to-cyan-300 shadow-[0_0_20px_#34d399] transition-all duration-75"
                      style={{
                        width: `${Math.min(100, Math.round(progress * 100))}%`,
                      }}
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
