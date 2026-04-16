// ╔══════════════════════════════════════════════════════════════╗
// ║  SERVER — WebSocket server implementing PROTOCOL.md         ║
// ║                                                              ║
// ║  Phase 1: mock backend driving in-memory state.             ║
// ║  Phase 2: replace setLink/scenario implementations with     ║
// ║  real tc netem calls; everything else stays the same.       ║
// ╚══════════════════════════════════════════════════════════════╝

import { WebSocketServer } from 'ws';
import { getState, telemetry, setLink, resetLink, tickActivePath } from './state.js';
import { SCENARIOS, runScenario } from './scenarios.js';
import { detectSlaViolations, failoverLogs, initialRuleState } from './logs.js';

const PORT = process.env.PORT || 8080;
const BACKEND_MODE = process.env.BACKEND_MODE || 'mock';  // 'mock' | 'real'
const TELEMETRY_HZ = 3;  // ~3 updates/second
const TICK_MS = Math.floor(1000 / TELEMETRY_HZ);

// Mount WebSocket at /ws so Vite's dev-server proxy can forward cleanly.
// Phase 2 will likely add HTTP endpoints on this same server (FGT API bridge,
// health checks, etc.) — the path-scoped mount keeps that clean.
const wss = new WebSocketServer({ port: PORT, path: '/ws' });

// Track per-link previous state so we can detect SLA transitions for logging.
let prevState = { wan1: { ...getState().wan1 }, wan2: { ...getState().wan2 } };
let activeScenarioCancel = null;

function broadcast(obj) {
  const payload = JSON.stringify(obj);
  for (const client of wss.clients) {
    if (client.readyState === 1) client.send(payload);
  }
}

function broadcastLogs(logs) {
  for (const log of logs) broadcast(log);
}

// ── main tick: emit telemetry, detect transitions, handle failovers ──
setInterval(() => {
  const curr = getState();

  // SLA transition detection → log lines
  const allLogs = [
    ...detectSlaViolations('wan1', prevState.wan1, curr.wan1),
    ...detectSlaViolations('wan2', prevState.wan2, curr.wan2),
  ];

  // Path selection + failover detection
  const { path, changed, previous } = tickActivePath();
  if (changed) {
    allLogs.push(...failoverLogs(previous, path, curr.activeSessions));
    // Emit fresh rule_state reflecting the new active path
    broadcast(initialRuleState(path));
  }

  if (allLogs.length) broadcastLogs(allLogs);

  // Emit telemetry snapshot
  broadcast({
    type: 'telemetry',
    ts: Date.now(),
    ...telemetry(),
  });

  prevState.wan1 = { ...curr.wan1 };
  prevState.wan2 = { ...curr.wan2 };
}, TICK_MS);

// ── heartbeat: ping every 15s ──
setInterval(() => broadcast({ type: 'ping', ts: Date.now() }), 15000);

// ── connection handler ──
wss.on('connection', (ws) => {
  console.log(`[${new Date().toISOString()}] client connected · ${wss.clients.size} total`);

  // Greet the client with connection status, initial telemetry, and rule state
  const hello = { type: 'connection', ts: Date.now(), status: 'ready', backend: BACKEND_MODE };
  ws.send(JSON.stringify(hello));
  ws.send(JSON.stringify({ type: 'telemetry', ts: Date.now(), ...telemetry() }));
  ws.send(JSON.stringify(initialRuleState(getState().activePath)));

  ws.on('message', (raw) => {
    let msg;
    try { msg = JSON.parse(raw.toString()); } catch { return; }

    switch (msg.type) {
      case 'set_impairment': {
        const { link, ...changes } = msg;
        if (link === 'wan1' || link === 'wan2') {
          setLink(link, changes);
        }
        break;
      }
      case 'scenario': {
        if (activeScenarioCancel) activeScenarioCancel();
        const cancel = runScenario(msg.name, {
          onStep: () => { /* state changes handled by the script itself */ },
        });
        activeScenarioCancel = cancel;
        ws.send(JSON.stringify({
          type: 'scenario_ack',
          ts: Date.now(),
          scenario: msg.name,
          applied: !!cancel,
          error: cancel ? null : 'unknown scenario',
        }));
        break;
      }
      case 'reset': {
        if (activeScenarioCancel) { activeScenarioCancel(); activeScenarioCancel = null; }
        resetLink(msg.target || 'all');
        break;
      }
      case 'pong': {
        // heartbeat reply — no-op
        break;
      }
      default:
        // unknown message type — ignore
        break;
    }
  });

  ws.on('close', () => {
    console.log(`[${new Date().toISOString()}] client disconnected · ${wss.clients.size} total`);
  });

  ws.on('error', (err) => {
    console.error('[ws error]', err.message);
  });
});

console.log(`[sdwan-simulator backend] mode=${BACKEND_MODE} port=${PORT} hz=${TELEMETRY_HZ}`);
console.log(`[sdwan-simulator backend] available scenarios: ${Object.keys(SCENARIOS).join(', ')}`);
console.log(`[sdwan-simulator backend] waiting for connections on ws://localhost:${PORT}/ws`);
