// ╔══════════════════════════════════════════════════════════════╗
// ║  SCENARIOS — time-based impairment scripts                  ║
// ║                                                              ║
// ║  Each scenario is an array of { at, action } steps.         ║
// ║  `at` is ms from scenario start, `action` is a function     ║
// ║  that receives the state module and applies changes.        ║
// ║                                                              ║
// ║  Phase 2: same scripts, they just call tc netem under the   ║
// ║  hood instead of mutating the in-memory state.              ║
// ╚══════════════════════════════════════════════════════════════╝

import { setLink, resetLink } from './state.js';

export const SCENARIOS = {
  // Slow degradation of wan1 over ~10 seconds, then stabilize bad.
  isp_brownout: {
    label: 'ISP brownout',
    description: 'wan1 latency rises over 10 seconds',
    script: [
      { at: 0,     action: () => setLink('wan1', { latency: 50 }) },
      { at: 2000,  action: () => setLink('wan1', { latency: 120 }) },
      { at: 4000,  action: () => setLink('wan1', { latency: 180, jitter: 15 }) },
      { at: 6000,  action: () => setLink('wan1', { latency: 240, jitter: 25, loss: 1 }) },
      { at: 8000,  action: () => setLink('wan1', { latency: 310, jitter: 40, loss: 3 }) },
      { at: 10000, action: () => setLink('wan1', { latency: 380, jitter: 55, loss: 5 }) },
    ],
  },

  // Immediate hard failure of wan1.
  cable_cut: {
    label: 'Cable cut',
    description: 'wan1 goes down instantly',
    script: [
      { at: 0, action: () => setLink('wan1', { up: false, loss: 100 }) },
    ],
  },

  // Bandwidth saturation — high loss, huge jitter, limited throughput.
  congested_uplink: {
    label: 'Congested uplink',
    description: 'wan1 saturated, high jitter + loss',
    script: [
      { at: 0,    action: () => setLink('wan1', { bandwidth: 10, jitter: 80, loss: 8 }) },
      { at: 3000, action: () => setLink('wan1', { bandwidth: 5, jitter: 120, loss: 15 }) },
    ],
  },

  // Link flap — wan1 goes down/up/down/up.
  link_flap: {
    label: 'Link flap',
    description: 'wan1 intermittent, flapping every 4 seconds',
    script: [
      { at: 0,     action: () => setLink('wan1', { up: false, loss: 100 }) },
      { at: 4000,  action: () => setLink('wan1', { up: true, loss: 0 }) },
      { at: 8000,  action: () => setLink('wan1', { up: false, loss: 100 }) },
      { at: 12000, action: () => setLink('wan1', { up: true, loss: 0 }) },
      { at: 16000, action: () => setLink('wan1', { up: false, loss: 100 }) },
      { at: 20000, action: () => setLink('wan1', { up: true, loss: 0 }) },
    ],
  },
};

// ── scenario runner ──
// Resets all first, then schedules the steps. Returns a cancel function.
export function runScenario(name, { onStep = () => {} } = {}) {
  const scenario = SCENARIOS[name];
  if (!scenario) return null;

  resetLink('all');
  const timers = [];
  for (const step of scenario.script) {
    const t = setTimeout(() => {
      step.action();
      onStep(step);
    }, step.at);
    timers.push(t);
  }
  return () => timers.forEach(clearTimeout);
}
