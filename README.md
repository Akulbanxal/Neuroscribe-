# ⚡ NeuroScribe Studio
### Multimodal Hands-Free Spatial AAC & Dual-Faced Assistive Communicator

[![Presage SmartSpectra SDK](https://img.shields.io/badge/Presage-SmartSpectra_v3.4.0-06b6d4?style=for-the-badge&logo=mediamonks&logoColor=white)](https://presage.io)
[![React 19](https://img.shields.io/badge/React-19.0.0-61dafb?style=for-the-badge&logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178c6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3.4-38bdf8?style=for-the-badge&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Local WebSocket](https://img.shields.io/badge/WebSocket-Local_Daemon_(ws://)-10b981?style=for-the-badge&logo=socketdotio&logoColor=white)](https://github.com/websockets/ws)
[![Zero Cloud Storage](https://img.shields.io/badge/Privacy-100%25_Volatile_RAM-purple?style=for-the-badge&logo=shield&logoColor=white)](#-privacy-consent--non-medical-hci-disclosure)

---

## 🌟 Executive Summary & Value Proposition

**NeuroScribe Studio** is a production-grade, hands-free Augmentative and Alternative Communication (AAC) console and dual-faced bedside communicator built on the **Presage SmartSpectra SDK (v3.4.0)**. 

Engineered for non-verbal individuals living with **Amyotrophic Lateral Sclerosis (ALS/MND)**, **locked-in syndrome**, **high-level cervical spinal injuries (C1–C4)**, or **post-stroke motor speech loss**, NeuroScribe replaces sluggish, fatiguing infrared eye-trackers with high-framerate spatial raycasting, millisecond blink discrimination, and contactless physiological telemetry—running directly on any standard commodity webcam.

---

## 🧠 Clinical Barriers & NeuroScribe's Solutions

| Clinical Barrier in Traditional AAC | Impact on Patients & Caregivers | NeuroScribe Studio Solution |
| :--- | :--- | :--- |
| **Dwell-Time Fatigue & Eye Strain** | Users must stare unblinkingly at static letters for 800–1200ms per character, causing dry eyes, headaches, and mental exhaustion. | **Spatial Raycasting + Intentional Blink:** Rapid eye sweeps target large 3x2 tactile cards; intentional blinks ($350\text{ms}\text{–}850\text{ms}$) confirm selections. Involuntary blinks ($<250\text{ms}$) are completely ignored. |
| **"The Midas Touch" (Accidental Inputs)** | Talking to a nurse or looking up at a family member triggers unintended buttons, causing frustration and communication errors. | **Multimodal Conversational Standby:** The interface automatically pauses and dims when `face.talking === true` or head pitch exceeds $14^\circ$ (chin lift for eye contact). |
| **Target Oscillations & Micro-Saccades** | Involuntary ocular tremors cause gaze cursors to flicker rapidly between adjacent buttons. | **Schmitt-Trigger Hysteresis & 150ms Dwell:** Requires distinct outward gaze shifts to leave a cell and enforces a 150ms temporal stability window before moving focus. |
| **Single-Screen Isolation** | Bedside monitors face the patient; nurses and caregivers cannot see what the patient is composing. | **Cross-Device Bedside Mirror (`/partner`):** Live WebSocket synchronization to any phone, tablet, or secondary monitor with audio alerts, haptics, and two-way acknowledgment feedback. |
| **Prohibitive Hardware Costs** | Proprietary eye-tracking hardware costs between \$12,000 and \$18,000 and requires complex mounts. | **Commodity Hardware Zero-Cost Deployment:** Operates on standard laptop webcams or USB cameras via native `@smartspectra/node-sdk` C++ FFI. |

---

## 🏛️ System Architecture & Signal Pipeline

```
+---------------------------------------------------------------------------------------------------+
|                                  NEUROSCRIBE STUDIO ARCHITECTURE                                  |
+---------------------------------------------------------------------------------------------------+
|                                                                                                   |
|   [ Physical USB / Integrated Webcam ]                                                            |
|                  │ (1280x720 @ 30 FPS)                                                            |
|                  ▼                                                                                |
|   ┌─────────────────────────────────────────────────────────────┐                                 |
|   │ Isolated SDK Worker Process (sdk-worker.mjs)                │                                 |
|   │ ─────────────────────────────────────────────────────────── │                                 |
|   │ • @smartspectra/node-sdk v3.4.0 (Native C++ FFI via Koffi)  │                                 |
|   │ • Requested Metrics: faceMetrics + breathingMetrics         │                                 |
|   │ • Hardware Format Lock: { width: 1280, height: 720, fps: 30}│                                 |
|   │ • Volatile Memory Only (Zero disk caching / Cloud opt-out)  │                                 |
|   │ • Epoch Microsecond Timestamps (Date.now() * 1000)          │                                 |
|   └──────────────────────────────┬──────────────────────────────┘                                 |
|                                  │ Node.js IPC Channel                                            |
|                                  ▼                                                                |
|   ┌─────────────────────────────────────────────────────────────┐                                 |
|   │ Resilient Supervisor Daemon (server.mjs)                    │                                 |
|   │ ─────────────────────────────────────────────────────────── │                                 |
|   │ • Auto-Recovery Supervisor (Restarts worker on camera lock) │                                 |
|   │ • Deterministic 30Hz Synthetic Biometrics Fallback          │                                 |
|   │ • Cross-Device WebSocket Hub (ws://localhost:8080)          │                                 |
|   │ • Broadcast Relays: phrase_update, urgent_alert, caregiver_ack│                               |
|   └──────────────────────────────┬──────────────────────────────┘                                 |
|                                  │ Local WebSocket (ws://)                                        |
|                  ┌───────────────┴────────────────┐                                               |
|                  ▼                                ▼                                               |
|   ┌────────────────────────────────┐ ┌──────────────────────────────────────────────┐             |
|   │ Patient Spatial Cockpit (App)  │ │ Bedside Caregiver Mirror (/partner)          │             |
|   │ ────────────────────────────── │ │ ───────────────────────────────────────────  │             |
|   │ • Double EMA Filter (alpha 0.12)│ │ • Cross-Device Real-Time Mirror (Mobile/Web) │             |
|   │ • Schmitt-Trigger Hysteresis   │ │ • Live Patient Composing Preview             │             |
|   │ • 150ms Temporal Dwell Filter  │ │ • Full-Screen Crimson Emergency Alarm Banner │             |
|   │ • Temporal Blink State Machine │ │ • Web Audio Chimes & Device Haptic Vibrations│             |
|   │ • 2-Level Multi-Board AAC Deck │ │ • Two-Way "Caregiver Acknowledged" Button    │             |
|   │ • Dual-Mode Visual Camera Feed │ │ • Spoken Quick Replies via TTS API           │             |
|   │ • Web Speech Synthesis API     │ └──────────────────────────────────────────────┘             |
|   └────────────────────────────────┘                                                              |
+---------------------------------------------------------------------------------------------------+
```

---

## 📊 SmartSpectra SDK Integration Matrix

NeuroScribe deeply integrates SmartSpectra's biometric and physiological APIs:

| SDK Metric / Message Key | Extraction & Pipeline Logic | Application UI & Assistive Functionality |
| :--- | :--- | :--- |
| **`decoded.face.landmarks`** | 468/478 dense 3D normalized coordinates via MediaPipe topology. Scaled by Inter-Ocular Distance (IOD). | Drives the 3D cybernetic facial wireframe canvas in [`LiveCameraFeed.tsx`](file:///Users/akul/Desktop/Neuroscribe/src/components/LiveCameraFeed.tsx) and computes anatomical eye aspect ratios. |
| **`iris` (Points 468 & 473)** | Relative vector deviation: `(irisMid - eyeMid) / eyeDist` blended with head pose orientation ($60\% \text{head} + 40\% \text{iris}$). | Governs 3x2 spatial raycasting and real-time gaze crosshair reticle overlay. |
| **`headPose` (Yaw, Pitch, Roll)** | Derived geometrically from nose tip (pt 1) and lateral eye corners (pts 33 & 263). | Provides orientation angles: Chin lift ($>14^\circ$) triggers Attentive Standby; head yaw assists horizontal card navigation. |
| **`face.blinking` & EAR** | Dual-detector hybrid: SDK native blink events combined with continuous Eye Aspect Ratio (EAR) drops below $72\%$ of rolling baseline. | Drives intentional selection state machine: $<250\text{ms}$ ignore; $350\text{ms}\text{–}850\text{ms}$ card select; $>1200\text{ms}$ undo word. |
| **`face.talking`** | Analyzes vertical lip mobility and inter-labial contour separation. | Activates Conversational Standby Gating, temporarily locking gaze selection to prevent accidental inputs while speaking. |
| **`dominantExpression`** | Evaluates facial expressions across candidate labels; selects top confidence above a $0.50$ clinical threshold. | Visualized in the HUD pill badge and informs emotional context for caregivers (Neutral, Happiness, Sadness, Surprise). |
| **`breathing.rate` & `upperTrace`** | Optical respiratory rate (breaths/min) and continuous thoracic motion trace. | Displayed as a live cyan harmonic sparkline in [`SensorHUD.tsx`](file:///Users/akul/Desktop/Neuroscribe/src/components/SensorHUD.tsx) for non-invasive respiratory monitoring. |
| **`cardio.pulseRate` & `hrv`** | Facial blood volume pulse (BVP) via optical rPPG: Heart Rate (BPM), Heart Rate Variability (HRV ms), and Stress Index. | Displayed in the HUD telemetry bar and embedded as snapshot telemetry inside emergency nurse alerts. |
| **`validationStatus` & `code`** | Listens to SDK `validationStatus` events (`ValidationCode.kOk`, distance, lighting). | Telemetry health indicator: alerts user to center their head or adjust room lighting for optimal tracking. |
| **Microsecond Timestamps** | Enforces epoch microsecond timestamps (`Date.now() * 1000`) across all SDK event listeners. | Guarantees temporal consistency and prevents native C++ FFI optical flow pipeline stalls. |

---

## 🔒 Privacy, Consent & Non-Medical HCI Disclosure

NeuroScribe Studio has been architected to strictly honor patient privacy, autonomy, and ethical AI standards:

### 1. Mandatory Pre-Capture Consent (`ConsentModal.tsx`)
Hardware access is strictly blocked upon application launch. The user or their authorized caregiver must review and accept the informed consent terms before the webcam hardware is initialized.

### 2. Ephemeral In-Memory Execution (Volatile RAM Only)
- **Zero Video Persistence:** Raw camera frames captured by AVFoundation/OpenCV via native C++ Koffi FFI pointers are decoded in volatile memory, computed for landmarks/rPPG, and **immediately freed**.
- **Zero Disk Writes:** No video frames, audio recordings, or biometric logs are ever written to the local disk, SQLite databases, or temporary cache files.
- **Zero External Egress:** All biometric communication is contained locally via `ws://localhost:8080`.

### 3. Explicit Telemetry Opt-Out
```javascript
// sdk-worker.mjs
const sdk = new SmartSpectraSDK({
  apiKey: API_KEY,
  enableTelemetry: false, // Strict local privacy enforcement: zero cloud telemetry
  logLevel: SmartSpectraLogLevel.kWarning,
  requestedMetrics: [...faceMetrics, ...breathingMetrics],
});
```

### 4. Assistive Non-Medical HCI Disclaimer
> [!IMPORTANT]
> **NeuroScribe Studio is an assistive Human-Computer Interaction (HCI) interface designed solely for alternative communication and comfort monitoring.**
> It is **not** a certified medical device, does not diagnose, treat, or prevent any disease, and its optical vital indicators (heart rate, respiration) must never be utilized as a substitute for certified clinical patient monitors.

---

## 🚀 Quickstart & Testing Guide

Follow these steps to run NeuroScribe Studio locally on macOS, Linux, or Windows.

### Prerequisites
- **Node.js**: v20.0.0 or higher (`node -v`)
- **npm**: v10.0.0 or higher
- **Webcam**: Any built-in laptop camera or external USB webcam

---

### Step 1: Clone & Install Dependencies

```bash
# Clone the repository
git clone https://github.com/Akulbanxal/Neuroscribe-.git
cd Neuroscribe-

# Install verified dependencies
npm install
```

---

### Step 2: Configure Environment

Create a `.env` file in the root directory (or copy from [`.env.example`](file:///Users/akul/Desktop/Neuroscribe/.env.example)):

```bash
cp .env.example .env
```

Open `.env` and add your Presage SmartSpectra API key:
```ini
SMARTSPECTRA_API_KEY=your_api_key_here
PORT=8080
```

> **Offline / Demo Mode:**  
> If you do not have an API key or a physical webcam attached, **leave `.env` empty**. The backend supervisor will automatically activate the deterministic 30 FPS synthetic biometrics generator, allowing you to test the entire spatial interface, card hierarchies, calibration modal, and caregiver mirror without hardware dependencies.

---

### Step 3: Launch Backend & Frontend

Open two terminal windows:

#### Terminal 1: Telemetry Supervisor & WebSocket Hub
```bash
npm run server
```
*Expected Output:*
```
⚡ NeuroScribe Studio Daemon (Resilient Supervisor Mode)
🔒 Privacy Posture: Zero Cloud Persistence | In-Memory Only
🕒 Timestamp Mode: Microsecond Precision (Date.now() * 1000)
🛡️  Process Isolation: Native C++ SDK isolated in Worker Process
🚀 NeuroScribe WebSocket Telemetry Daemon listening on ws://localhost:8080
[SDK-Worker] ✅ Native SmartSpectra capture session online (1280x720 @ 30 FPS).
```

#### Terminal 2: Vite Spatial Cockpit Frontend
```bash
npm run dev
```
*Expected Output:*
```
  VITE v6.1.0  ready in 150 ms
  ➜  Local:   http://localhost:5173/
  ➜  Network: http://192.168.x.x:5173/
```

---

### Step 4: Step-by-Step Walkthrough

#### 1. Patient Spatial Console (`http://localhost:5173`)
1. Open [http://localhost:5173](http://localhost:5173) in your browser.
2. Accept the informed consent modal.
3. Observe the **Live Camera Feed** in the bottom-left corner with your real-time video, dynamic gaze reticle, and targeting brackets. Click **`[3D MESH]`** to see the 478 3D cybernetic landmark wireframe.
4. Move your head or eyes to navigate across the 6 top-level categories. Notice the **Schmitt-trigger hysteresis** preventing boundary jitter.
5. Focus on **`PHYSICAL NEEDS`** and hold an intentional blink for ~400ms (or press `Spacebar`).
6. The deck cascades into the sub-phrases board (`I NEED WATER`, `I AM HUNGRY`, `PAIN RELIEF`, `TOO COLD`, `TOO WARM`).
7. Focus on **`I NEED WATER`** and blink. The phrase is appended to the bottom Sentence Bar.
8. Focus on **`[ ⬅ BACK TO CATEGORIES ]`** (slot 6) and blink to return to root categories.
9. Click or trigger **`Speak Aloud`** (or press `S`) to speak the phrase aloud via Web Speech Synthesis.

#### 2. Multimodal Standby Demonstration
1. While looking at the cards, lift your chin up slightly ($>14^\circ$) as if making eye contact with a bedside nurse, or speak aloud.
2. An amber **`STANDBY: CAREGIVER CONVERSATION ACTIVE`** banner blurs the cards, completely disabling gaze selection to prevent accidental inputs.

#### 3. Cross-Device Bedside Caregiver Mirror (`http://localhost:5173/#partner`)
1. On your smartphone, tablet, or a secondary browser window, open:  
   👉 [**http://localhost:5173/#partner**](http://localhost:5173/#partner)
2. On the patient screen, navigate to **`EMERGENCY`** $\rightarrow$ **`CANNOT BREATHE`**.
3. The Caregiver screen instantly flashes crimson, sounds an audible emergency alarm chime, and vibrates the device.
4. On the caregiver device, tap **`[ ✓ CAREGIVER ACKNOWLEDGED (DISMISS ALARM) ]`**.
5. The alarm dismisses, and the patient's screen immediately receives a calming green confirmation toast:  
   `"✓ Nurse / Caregiver Notified & Acknowledged (Bedside Caregiver)"`.

---

## ⌨️ Universal Keyboard Testing Fallbacks

For headless testing or demonstration without webcam access:

| Key Binding | Target Functionality |
| :--- | :--- |
| **`1` – `6`** | Directly focus on Cards 1 through 6 in the active 3x2 deck |
| **`↑` / `↓` / `←` / `→`** | Step-by-step spatial directional grid navigation |
| **`Spacebar`** | Injects an intentional 400ms blink selection |
| **`Enter`** | Instantly selects the currently targeted card |
| **`T`** | Toggles conversational talking lockout (Amber Standby Banner) |
| **`S`** | Triggers Text-to-Speech playback of the composed sentence |
| **`Escape`** | Navigates back to the root category board |
| **`Backspace`** | Undoes the last word from the composed sentence |
| **`C`** | Opens the interactive 5-second "One-Look" Calibration Modal |
| **`R`** | Resumes automatic gaze raycasting (clears manual keyboard focus) |

---

## 📂 Repository File Tree

```
NeuroScribe/
├── .env.example                   # Template environment variables (SMARTSPECTRA_API_KEY, PORT)
├── package.json                   # ESM configuration, dependencies & verified npm scripts
├── tsconfig.json                  # Strict TypeScript compiler options
├── tailwind.config.js             # Spatial 3D perspective tokens & custom luxury gradients
├── vite.config.ts                 # Vite development & production bundler configuration
├── server.mjs                     # Master Supervisor Daemon: process isolation, WebSocket hub & mock fallback
├── sdk-worker.mjs                 # Native @smartspectra/node-sdk child worker (1280x720 @ 30 FPS)
├── README.md                      # Comprehensive project documentation
├── public/
│   └── hero_opening.jpg           # 16:9 4K presentation hero graphic
└── src/
    ├── main.tsx                   # React 19 application entrypoint
    ├── App.tsx                    # Root state coordinator: multi-board navigation, audio & toasts
    ├── index.css                  # CSS 3D perspective, liquid wave animations & ambient lighting
    ├── types/
    │   └── telemetry.ts           # Protocol interfaces: BiometricPacket, AACCard, BoardId, Calibration
    ├── hooks/
    │   └── useBiometrics.ts       # Double EMA filtering (alpha 0.12), Schmitt hysteresis & blink FSM
    └── components/
        ├── ConsentModal.tsx       # Mandatory pre-capture informed consent gate
        ├── CalibrationModal.tsx   # 5-second 5-point calibration flow & live blink duration tuner
        ├── SpatialDeck.tsx        # 3x2 Wave Deck with 2-level contextual hierarchy & spring transitions
        ├── SensorHUD.tsx          # Real-time gaze reticle, session status checklist & respiratory sparkline
        ├── LiveCameraFeed.tsx     # Dual-mode viewport: real HD webcam vs 3D neural cybernetic mesh
        ├── SentenceBar.tsx        # Composed sentence dock, nurse alert trigger & Web Speech TTS
        ├── SystemHUD.tsx          # Header bar: telemetry status, FPS counter, calibration & partner toggles
        └── PartnerView.tsx        # Cross-device caregiver mirror: live sync, emergency alarms & haptics
```

---

## 📄 License

Distributed under the **MIT License**.
