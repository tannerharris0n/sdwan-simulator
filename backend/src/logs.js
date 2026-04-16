// ╔══════════════════════════════════════════════════════════════╗
// ║  LOGS — realistic FGT-style log line generator              ║
// ║                                                              ║
// ║  Phase 1: we synthesize log lines based on state changes.   ║
// ║  Phase 2: this module is replaced with a syslog tailer      ║
// ║  that reads from the real FortiGate via UDP 514 or API.     ║
// ║                                                              ║
// ║  Either way, the output shape is identical (see PROTOCOL).  ║
// ╚══════════════════════════════════════════════════════════════╝

import { SLA } from './state.js';

// Helper for building log objects matching PROTOCOL.md `log` shape
function log(level, source, category, message) {
  return {
    type: 'log',
    ts: Date.now(),
    level,
    source,
    category,
    message,
  };
}

// Detect SLA violations on each tick and emit appropriate log messages.
// Caller is responsible for deduping — we don't track "already logged" here.
export function detectSlaViolations(link, prev, curr) {
  const logs = [];

  // Latency threshold crossings
  if (prev.latency <= SLA.maxLatency && curr.latency > SLA.maxLatency) {
    logs.push(log('warn', link, 'sla',
      `sla violation · latency ${curr.latency.toFixed(0)}ms exceeds ${SLA.maxLatency}ms threshold`));
  }
  // Loss threshold crossings
  if (prev.loss <= SLA.maxLoss && curr.loss > SLA.maxLoss) {
    logs.push(log('warn', link, 'sla',
      `sla violation · packet-loss ${curr.loss.toFixed(1)}% exceeds ${SLA.maxLoss}% threshold`));
  }
  // Jitter threshold crossings
  if (prev.jitter <= SLA.maxJitter && curr.jitter > SLA.maxJitter) {
    logs.push(log('warn', link, 'sla',
      `sla violation · jitter ${curr.jitter.toFixed(0)}ms exceeds ${SLA.maxJitter}ms threshold`));
  }
  // Link up/down transitions
  if (prev.up && !curr.up) {
    logs.push(log('error', link, 'health-check',
      `link down · interface lost carrier`));
  }
  if (!prev.up && curr.up) {
    logs.push(log('info', link, 'health-check',
      `link up · interface recovered · ${curr.latency.toFixed(0)}ms · ${curr.loss.toFixed(1)}% loss`));
  }
  // Recovery — all thresholds met again
  const prevSla = prev.up && prev.latency <= SLA.maxLatency && prev.jitter <= SLA.maxJitter && prev.loss <= SLA.maxLoss;
  const currSla = curr.up && curr.latency <= SLA.maxLatency && curr.jitter <= SLA.maxJitter && curr.loss <= SLA.maxLoss;
  if (!prevSla && currSla) {
    logs.push(log('info', link, 'health-check',
      `sla restored · ${curr.latency.toFixed(0)}ms · ${curr.loss.toFixed(1)}% loss · ${curr.jitter.toFixed(0)}ms jitter`));
  }

  return logs;
}

// Failover log entries
export function failoverLogs(from, to, sessionCount) {
  return [
    log('warn', 'sd-wan', 'failover',
      `failover from ${from} to ${to} · ${sessionCount} sessions migrated`),
    log('info', 'sd-wan', 'rule',
      `rule voice-priority active on ${to}`),
    log('info', 'sd-wan', 'rule',
      `rule critical-apps active on ${to}`),
  ];
}

// Initial rule state (emitted on connect)
export function initialRuleState(activePath) {
  return {
    type: 'rule_state',
    ts: Date.now(),
    rules: [
      { id: 'voice-priority', name: 'voice-priority', match: 'rtp traffic',
        activePath, status: 'active' },
      { id: 'critical-apps', name: 'critical-apps', match: 'm365, salesforce',
        activePath, status: 'active' },
      { id: 'default', name: 'default', match: 'all other',
        activePath, status: 'active' },
    ],
  };
}
