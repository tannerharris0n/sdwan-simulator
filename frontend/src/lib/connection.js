// ╔══════════════════════════════════════════════════════════════╗
// ║  CONNECTION — React hook managing the backend WebSocket     ║
// ║                                                              ║
// ║  Responsibilities:                                          ║
// ║    - Connect to backend, auto-reconnect with backoff        ║
// ║    - Collect incoming telemetry + logs + rules into state   ║
// ║    - Expose command senders (setImpairment, scenario, reset)║
// ║    - Maintain a rolling timeline buffer for the chart       ║
// ║                                                              ║
// ║  Phase 1: connects to /ws proxied to localhost:8080         ║
// ║  Phase 2: set VITE_WS_URL to wss://sdwan-sim.tanlab.net/ws  ║
// ║  No other changes needed anywhere.                          ║
// ╚══════════════════════════════════════════════════════════════╝

import { useCallback, useEffect, useRef, useState } from 'react';

const TIMELINE_SECONDS = 120;     // rolling window for the chart
const TIMELINE_HZ = 3;            // matches backend emit rate
const TIMELINE_SAMPLES = TIMELINE_SECONDS * TIMELINE_HZ;
const LOG_MAX = 200;              // keep last 200 log lines

// Default WS URL: same origin, /ws path (Vite proxies to backend in dev).
// Override via VITE_WS_URL env var for Phase 2 (e.g. wss://tanlab.net/ws).
function defaultWsUrl() {
  if (typeof window === 'undefined') return '';
  if (import.meta.env.VITE_WS_URL) return import.meta.env.VITE_WS_URL;
  const proto = window.location.protocol === 'https:' ? 'wss' : 'ws';
  return `${proto}://${window.location.host}/ws`;
}

export function useSimulatorConnection() {
  const [status, setStatus]       = useState('connecting'); // connecting|connected|degraded|disconnected
  const [backend, setBackend]     = useState('unknown');    // 'mock' | 'real'
  const [telemetry, setTelemetry] = useState(null);
  const [timeline, setTimeline]   = useState([]);           // [{ts, wan1Lat, wan2Lat, mos}]
  const [logs, setLogs]           = useState([]);
  const [rules, setRules]         = useState([]);
  const [activeScenario, setActiveScenario] = useState(null);

  const wsRef       = useRef(null);
  const reconnectRef = useRef(0);
  const reconnectTimerRef = useRef(null);

  // ── connect / reconnect ──
  const connect = useCallback(() => {
    const url = defaultWsUrl();
    const ws = new WebSocket(url);
    wsRef.current = ws;
    setStatus('connecting');

    ws.addEventListener('open', () => {
      setStatus('connected');
      reconnectRef.current = 0;
    });

    ws.addEventListener('message', (ev) => {
      let msg;
      try { msg = JSON.parse(ev.data); } catch { return; }
      handleMessage(msg);
    });

    ws.addEventListener('close', () => {
      setStatus('disconnected');
      scheduleReconnect();
    });

    ws.addEventListener('error', () => {
      // 'close' fires immediately after, which triggers reconnect
    });
  }, []);

  const scheduleReconnect = useCallback(() => {
    const attempt = reconnectRef.current;
    if (attempt >= 6) return; // give up after 6 tries (~63s total)
    const delay = Math.min(1000 * Math.pow(2, attempt), 16000);
    reconnectRef.current += 1;
    reconnectTimerRef.current = setTimeout(connect, delay);
  }, [connect]);

  const manualReconnect = useCallback(() => {
    if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current);
    reconnectRef.current = 0;
    connect();
  }, [connect]);

  // ── message routing ──
  const handleMessage = useCallback((msg) => {
    switch (msg.type) {
      case 'connection':
        setBackend(msg.backend || 'unknown');
        if (msg.status === 'ready') setStatus('connected');
        if (msg.status === 'degraded') setStatus('degraded');
        break;

      case 'telemetry':
        setTelemetry(msg);
        setTimeline(prev => {
          const next = [...prev, {
            ts: msg.ts,
            wan1Lat: msg.wan1.latency,
            wan1Loss: msg.wan1.loss,
            wan1Up:  msg.wan1.up,
            wan2Lat: msg.wan2.latency,
            wan2Loss: msg.wan2.loss,
            wan2Up:  msg.wan2.up,
            mos:     msg.mos,
            activePath: msg.activePath,
          }];
          return next.length > TIMELINE_SAMPLES ? next.slice(-TIMELINE_SAMPLES) : next;
        });
        break;

      case 'log':
        setLogs(prev => {
          const next = [...prev, msg];
          return next.length > LOG_MAX ? next.slice(-LOG_MAX) : next;
        });
        break;

      case 'rule_state':
        setRules(msg.rules || []);
        break;

      case 'scenario_ack':
        if (msg.applied) setActiveScenario(msg.scenario);
        break;

      case 'ping':
        // Reply with pong
        if (wsRef.current?.readyState === 1) {
          wsRef.current.send(JSON.stringify({ type: 'pong', ts: Date.now() }));
        }
        break;

      default:
        // unknown message type — ignore
        break;
    }
  }, []);

  // ── command senders ──
  const send = useCallback((obj) => {
    if (wsRef.current?.readyState === 1) {
      wsRef.current.send(JSON.stringify({ ...obj, ts: Date.now() }));
    }
  }, []);

  const setImpairment = useCallback((link, changes) => {
    send({ type: 'set_impairment', link, ...changes });
  }, [send]);

  const runScenario = useCallback((name) => {
    send({ type: 'scenario', name });
    setActiveScenario(name);
  }, [send]);

  const reset = useCallback((target) => {
    send({ type: 'reset', target });
    if (target === 'all') setActiveScenario(null);
  }, [send]);

  // ── initial connect + cleanup ──
  useEffect(() => {
    connect();
    return () => {
      if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current);
      if (wsRef.current) wsRef.current.close();
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return {
    status, backend,
    telemetry, timeline, logs, rules, activeScenario,
    setImpairment, runScenario, reset,
    manualReconnect,
  };
}
