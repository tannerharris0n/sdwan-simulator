// ╔══════════════════════════════════════════════════════════════╗
// ║  STATE — single source of truth for WAN conditions          ║
// ║                                                              ║
// ║  Holds current link impairment values and computes derived  ║
// ║  metrics (MOS, active path, session count, video quality).  ║
// ║                                                              ║
// ║  Phase 1: state lives in memory, updated by set_impairment  ║
// ║  and scenario modules.                                      ║
// ║                                                              ║
// ║  Phase 2: this module gets wrapped — `setLink()` writes to  ║
// ║  tc netem on the real VM via SSH/API, state reflects the    ║
// ║  ground truth pulled from the VM and the FortiGates.        ║
// ╚══════════════════════════════════════════════════════════════╝

// Healthy baseline — what "reset" returns links to.
const BASELINE = { latency: 20, jitter: 2, loss: 0, bandwidth: 1000, up: true };

// SLA thresholds — replicate Fortinet defaults for a generic voice/video profile.
const SLA = {
  maxLatency: 150,   // ms
  maxJitter: 30,     // ms
  maxLoss: 2,        // percent
};

// In-memory state
const state = {
  wan1: { ...BASELINE },
  wan2: { ...BASELINE },
  activePath: 'wan1',
  previousActivePath: 'wan1',
  activeSessions: 247,
};

export function getState() {
  return JSON.parse(JSON.stringify(state));
}

export function setLink(link, changes) {
  if (link !== 'wan1' && link !== 'wan2') return;
  for (const [key, val] of Object.entries(changes)) {
    if (val === undefined) continue;
    if (['latency', 'jitter', 'loss', 'bandwidth', 'up'].includes(key)) {
      state[link][key] = val;
    }
  }
}

export function resetLink(target) {
  if (target === 'wan1' || target === 'all') state.wan1 = { ...BASELINE };
  if (target === 'wan2' || target === 'all') state.wan2 = { ...BASELINE };
}

// ── derived metrics ──

function slaMet(link) {
  const l = state[link];
  if (!l.up) return false;
  return l.latency <= SLA.maxLatency && l.jitter <= SLA.maxJitter && l.loss <= SLA.maxLoss;
}

function linkScore(link) {
  // Higher is better. Used for path selection.
  const l = state[link];
  if (!l.up) return -Infinity;
  return 100 - l.latency * 0.2 - l.jitter * 0.5 - l.loss * 5;
}

function recomputeActivePath() {
  const s1 = slaMet('wan1');
  const s2 = slaMet('wan2');

  // Both meet SLA → prefer wan1 (simulates "wan1 primary" rule)
  if (s1 && s2) return 'wan1';
  // Only one meets → use that one
  if (s1) return 'wan1';
  if (s2) return 'wan2';
  // Neither meets → pick the better of the two (best-effort mode)
  return linkScore('wan1') >= linkScore('wan2') ? 'wan1' : 'wan2';
}

// MOS calculation — simplified E-model, enough to move the number believably.
// Real E-model is more complex; this is a "good enough for demo" approximation.
function calculateMOS(link) {
  const l = state[link];
  if (!l.up) return 1.0;
  // Start at 4.4 (G.711 ceiling), penalize latency/jitter/loss.
  let r = 93.2;
  // Latency penalty
  r -= 0.024 * l.latency;
  if (l.latency > 177.3) r -= 0.11 * (l.latency - 177.3);
  // Jitter penalty (not in classic E-model but noticeable)
  r -= l.jitter * 0.3;
  // Loss penalty (packet loss hurts a lot)
  r -= l.loss * 2.5;
  // R → MOS mapping
  if (r < 0) return 1.0;
  if (r > 100) return 4.5;
  const mos = 1 + 0.035 * r + 7e-6 * r * (r - 60) * (100 - r);
  return Math.max(1.0, Math.min(4.5, +mos.toFixed(2)));
}

function videoQuality(link) {
  const l = state[link];
  if (!l.up) return 'down';
  if (l.bandwidth < 3 || l.loss > 10) return 'down';
  if (l.bandwidth < 5 || l.loss > 5 || l.latency > 400) return 'degraded';
  if (l.bandwidth < 10 || l.loss > 2 || l.latency > 200) return '480p';
  if (l.bandwidth < 25 || l.loss > 0.5 || l.latency > 100) return '720p';
  return '1080p';
}

// ── path change detection ──
// Called by scheduler; returns { path, changed } so server can emit failover logs.
export function tickActivePath() {
  const newPath = recomputeActivePath();
  const changed = newPath !== state.activePath;
  if (changed) {
    state.previousActivePath = state.activePath;
    state.activePath = newPath;
  }
  return { path: newPath, changed, previous: state.previousActivePath };
}

// ── public telemetry snapshot ──
export function telemetry() {
  const active = state.activePath;
  return {
    wan1: { ...state.wan1, slaMet: slaMet('wan1') },
    wan2: { ...state.wan2, slaMet: slaMet('wan2') },
    mos: calculateMOS(active),
    activeSessions: state.activeSessions,
    activePath: state.activePath,
    videoQuality: videoQuality(active),
  };
}

export { BASELINE, SLA };
