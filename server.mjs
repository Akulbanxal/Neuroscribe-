// server.mjs - NeuroScribe Studio Master Supervisor & Telemetry Hub
// Architecture: Resilient Supervisor Pattern with Worker Process Isolation
// Presage SmartSpectra SDK v3.4.0 Integration & High-Reliability Telemetry Bridge

import fs from 'node:fs';
import { fork } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { WebSocketServer, WebSocket } from 'ws';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Auto-load .env file if present
try {
  if (typeof process.loadEnvFile === 'function' && fs.existsSync('.env')) {
    process.loadEnvFile();
  }
} catch {
  // Ignore missing or unreadable .env
}

const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 8080;
const API_KEY = process.env.SMARTSPECTRA_API_KEY || null;

console.log('='.repeat(65));
console.log('⚡ NeuroScribe Studio Daemon (Resilient Supervisor Mode)');
console.log('🔒 Privacy Posture: Zero Cloud Persistence | In-Memory Only');
console.log('🕒 Timestamp Mode: Microsecond Precision (Date.now() * 1000)');
console.log('🛡️  Process Isolation: Native C++ SDK isolated in Worker Process');
console.log('='.repeat(65));

// Active WebSocket connections
const clients = new Set();
let workerProcess = null;
let isSDKActive = false;
let mockInterval = null;
let simulatedTalking = false;
let forcedBlinkUntil = 0;
let manualExpression = null;
let respawnTimer = null;
let isShuttingDown = false;

// Cross-device synchronized state
let latestPhraseState = { text: '', tokens: [], timestamp: Date.now() };
let latestUrgentAlert = null;

// Broadcast helper
function broadcast(payload) {
  const json = JSON.stringify(payload);
  for (const client of clients) {
    if (client.readyState === WebSocket.OPEN) {
      client.send(json);
    }
  }
}

// -----------------------------------------------------------------------
// RESILIENT SYNTHETIC MOCK GENERATOR (Smooth 30Hz Fallback)
// -----------------------------------------------------------------------
let mockTick = 0;
function startMockTelemetryStream() {
  if (mockInterval) return;
  console.log('ℹ️  [Supervisor] Activating Resilient Synthetic Biometrics Generator (~30Hz)...');

  mockInterval = setInterval(() => {
    mockTick++;
    const nowUs = Date.now() * 1000;

    const breathPhase = ((mockTick % 120) / 120) * Math.PI * 2;
    const pulsePhase = ((mockTick % 30) / 30) * Math.PI * 2;

    const headYaw = 0.0;
    const headPitch = 0.0;
    const headRoll = 0.0;
    const clampedIrisX = 0.50;
    const clampedIrisY = 0.50;

    const isBlinkingNow = Date.now() < forcedBlinkUntil;
    const currentDominantExpression = manualExpression || { name: 'neutral', confidence: 0.98 };

    const payload = {
      type: 'telemetry',
      timestamp: nowUs,
      timestampUs: nowUs,
      source: 'synthetic-mock',
      connected: true,
      iris: { x: clampedIrisX, y: clampedIrisY },
      pitch: headPitch,
      yaw: headYaw,
      roll: headRoll,
      isBlinking: isBlinkingNow,
      isTalking: simulatedTalking,
      respiratoryTrace: Number((0.5 + Math.sin(breathPhase) * 0.4).toFixed(3)),
      validationStatus: isSDKActive ? 'SDK Tracking Nominal' : 'Standby / Demo Mode (30 FPS)',
      dominantExpression: currentDominantExpression,
      validation: {
        code: 0,
        hint: isSDKActive ? 'SDK Tracking Nominal' : 'Standby / Demo Mode (30 FPS)',
        ok: true,
      },
      face: {
        detected: true,
        confidence: 0.98,
        blinking: isBlinkingNow,
        talking: simulatedTalking,
        dominantExpression: currentDominantExpression,
        headPose: { pitch: headPitch, yaw: headYaw, roll: headRoll },
        gaze: { x: 0.0, y: 0.0 },
        landmarksCount: 468,
      },
      vitals: {
        heartRate: {
          value: Math.round(71 + Math.sin(pulsePhase) * 3),
          confidence: 94,
          stable: true,
        },
        respiratoryRate: {
          value: Math.round(15 + Math.sin(breathPhase) * 2),
          confidence: 89,
          stable: true,
        },
        hrvMs: 52.4,
        stressIndex: 19.8,
      },
      talkingLockout: simulatedTalking,
    };

    broadcast(payload);
  }, 33);
}

function stopMockTelemetryStream() {
  if (mockInterval) {
    clearInterval(mockInterval);
    mockInterval = null;
    console.log('🛑 [Supervisor] Paused Synthetic Biometrics (Live SDK Streaming)');
  }
}

// -----------------------------------------------------------------------
// WORKER SUPERVISOR LIFECYCLE
// -----------------------------------------------------------------------
function spawnSDKWorker() {
  if (isShuttingDown) return;
  if (!API_KEY) {
    console.log('👉 [Supervisor] No SMARTSPECTRA_API_KEY found. Running in resilient mock stream mode.');
    startMockTelemetryStream();
    return;
  }

  const workerScript = path.join(__dirname, 'sdk-worker.mjs');
  console.log('🔄 [Supervisor] Spawning SmartSpectra SDK Worker Process...');

  workerProcess = fork(workerScript, [], {
    stdio: ['inherit', 'inherit', 'inherit', 'ipc'],
    env: { ...process.env },
  });

  workerProcess.on('message', (msg) => {
    if (msg.type === 'telemetry') {
      if (!isSDKActive) {
        isSDKActive = true;
        stopMockTelemetryStream();
        broadcast({
          type: 'sdk_status',
          active: true,
          source: 'live-sdk',
        });
      }
      broadcast(msg.data);
    } else if (msg.type === 'status' || msg.type === 'validation') {
      broadcast(msg);
    }
  });

  workerProcess.on('exit', (code, signal) => {
    console.warn(`⚠️  [Supervisor] SmartSpectra Worker exited (code: ${code}, signal: ${signal}).`);
    isSDKActive = false;
    workerProcess = null;

    // Immediately keep client stream running with zero visual hitch
    startMockTelemetryStream();

    if (!isShuttingDown) {
      console.log('⏳ [Supervisor] Auto-recovering in 2000ms...');
      if (respawnTimer) clearTimeout(respawnTimer);
      respawnTimer = setTimeout(() => {
        spawnSDKWorker();
      }, 2000);
    }
  });

  workerProcess.on('error', (err) => {
    console.error('[Supervisor] Worker process error:', err.message);
  });
}

// -----------------------------------------------------------------------
// WEBSOCKET SERVER
// -----------------------------------------------------------------------
const wss = new WebSocketServer({ port: PORT });

wss.on('connection', (ws, req) => {
  clients.add(ws);
  const clientIp = req.socket.remoteAddress;
  console.log(`🔌 Client connected from ${clientIp}. Total active: ${clients.size}`);

  ws.send(JSON.stringify({
    type: 'init',
    status: 'connected',
    port: PORT,
    sdkConfig: {
      active: isSDKActive,
      mockFallback: !isSDKActive,
      telemetryOptOut: true,
    },
    latestPhrase: latestPhraseState,
    latestAlert: latestUrgentAlert,
  }));

  if (latestPhraseState.text) {
    ws.send(JSON.stringify({
      type: 'phrase_update',
      text: latestPhraseState.text,
      tokens: latestPhraseState.tokens,
      timestamp: latestPhraseState.timestamp,
    }));
  }
  if (latestUrgentAlert) {
    ws.send(JSON.stringify({
      type: 'urgent_alert',
      alert: latestUrgentAlert,
      timestamp: latestUrgentAlert.timestamp,
    }));
  }

  ws.on('message', (data) => {
    try {
      const msg = JSON.parse(data.toString());
      if (msg.action === 'inject_blink') {
        const dur = typeof msg.durationMs === 'number' ? msg.durationMs : 450;
        forcedBlinkUntil = Date.now() + dur;
        console.log(`🎯 Test Intentional Blink injected for ${dur}ms`);
      } else if (msg.action === 'toggle_talking') {
        simulatedTalking = !!msg.talking;
        console.log(`🗣️ Simulated talking state set to: ${simulatedTalking}`);
      } else if (msg.action === 'set_expression') {
        manualExpression = msg.expression || null;
        console.log(`🎭 Dominant expression set to: ${manualExpression}`);
      } else if (msg.action === 'phrase_update') {
        latestPhraseState = {
          text: msg.text || '',
          tokens: msg.tokens || [],
          timestamp: Date.now(),
        };
        broadcast({
          type: 'phrase_update',
          text: latestPhraseState.text,
          tokens: latestPhraseState.tokens,
          timestamp: latestPhraseState.timestamp,
        });
      } else if (msg.action === 'speak_event') {
        broadcast({
          type: 'speak_event',
          text: msg.text || '',
          timestamp: Date.now(),
        });
      } else if (msg.action === 'urgent_alert') {
        latestUrgentAlert = {
          id: msg.alert?.id || `urgent-${Date.now()}`,
          text: msg.alert?.text || msg.text || 'Urgent assistance requested',
          timestamp: Date.now(),
          urgent: true,
          acknowledged: false,
          vitalsSnapshot: msg.alert?.vitalsSnapshot || null,
        };
        broadcast({
          type: 'urgent_alert',
          alert: latestUrgentAlert,
          timestamp: Date.now(),
        });
        broadcast({
          type: 'caregiver_message',
          message: latestUrgentAlert,
        });
        console.log(`🚨 Broadcasted URGENT_ALERT across WebSocket clients: "${latestUrgentAlert.text}"`);
      } else if (msg.action === 'caregiver_ack') {
        const targetId = msg.id || (latestUrgentAlert ? latestUrgentAlert.id : 'unknown');
        latestUrgentAlert = null; // Clear active alert completely on acknowledgment
        broadcast({
          type: 'caregiver_ack',
          id: targetId,
          timestamp: Date.now(),
          ackBy: msg.ackBy || 'Bedside Caregiver',
        });
        broadcast({
          type: 'clear_alert',
          timestamp: Date.now(),
        });
        console.log(`✅ Caregiver Acknowledgment relayed & alert cleared: ${targetId}`);
      } else if (msg.action === 'caregiver_reply') {
        broadcast({
          type: 'caregiver_reply',
          text: msg.text,
          timestamp: Date.now(),
        });
        console.log(`💬 Caregiver Reply relayed: "${msg.text}"`);
      } else if (msg.action === 'clear_alert') {
        latestUrgentAlert = null;
        broadcast({
          type: 'clear_alert',
          timestamp: Date.now(),
        });
      } else if (msg.action === 'forward_caregiver_message') {
        broadcast({
          type: 'caregiver_message',
          message: msg.payload,
        });
      }
    } catch {
      // Ignore invalid JSON
    }
  });

  ws.on('close', () => {
    clients.delete(ws);
    console.log(`🔌 Client disconnected. Remaining: ${clients.size}`);
  });

  ws.on('error', (err) => {
    console.error('WebSocket client error:', err.message);
  });
});

wss.on('listening', () => {
  console.log(`🚀 NeuroScribe WebSocket Telemetry Daemon listening on ws://localhost:${PORT}`);
  // Start with synthetic mock initially, then worker overtakes as soon as it's warm
  startMockTelemetryStream();
  spawnSDKWorker();
});

// -----------------------------------------------------------------------
// CLEAN SHUTDOWN (SIGINT / SIGTERM)
// -----------------------------------------------------------------------
async function cleanShutdown(signal) {
  console.log(`\n🛑 Received ${signal}. Gracefully stopping NeuroScribe Daemon...`);
  isShuttingDown = true;
  if (respawnTimer) clearTimeout(respawnTimer);
  stopMockTelemetryStream();

  if (workerProcess) {
    try {
      workerProcess.send('shutdown');
      setTimeout(() => {
        try { workerProcess.kill('SIGTERM'); } catch {}
      }, 1000);
    } catch {}
  }

  for (const client of clients) {
    client.close(1001, 'Daemon terminating');
  }

  wss.close(() => {
    console.log('✅ WebSocket server closed. Exit 0.');
    process.exit(0);
  });

  setTimeout(() => {
    process.exit(0);
  }, 2500);
}

process.on('SIGINT', () => cleanShutdown('SIGINT'));
process.on('SIGTERM', () => cleanShutdown('SIGTERM'));
