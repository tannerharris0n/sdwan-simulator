import { useCallback, useRef } from 'react';
import { theme as T, fonts, baseStyles } from './theme';
import { useSimulatorConnection } from './lib/connection';

import ScenarioButtons     from './components/ScenarioButtons';
import TopologyDiagram     from './components/TopologyDiagram';
import TimelineChart       from './components/TimelineChart';
import UserExperiencePanel from './components/UserExperiencePanel';
import ActiveRulesPanel    from './components/ActiveRulesPanel';
import DecisionLogPanel    from './components/DecisionLogPanel';
import WanControls         from './components/WanControls';

/* ════════════════════════════════════════════════════════════
   SD-WAN Simulator
   Real-WAN-emulated Fortinet SD-WAN dashboard for SE demos

   Phase 1: mock backend on localhost:8080/ws
   Phase 2: set VITE_WS_URL to wss://sdwan-sim.tanlab.net/ws

   MIT License — https://github.com/tannerharris0n/sdwan-simulator
   ════════════════════════════════════════════════════════════ */

export default function App() {
  const {
    status, backend,
    telemetry, timeline, logs, rules, activeScenario,
    setImpairment, runScenario, reset,
    manualReconnect,
  } = useSimulatorConnection();

  // Debounce slider-driven impairment updates to ~200ms so we don't flood
  // the backend with a WebSocket message on every pixel of slider movement.
  const debounceTimers = useRef({});
  const debouncedSetImpairment = useCallback((link, changes) => {
    const key = link;
    clearTimeout(debounceTimers.current[key]);
    debounceTimers.current[key] = setTimeout(() => {
      setImpairment(link, changes);
    }, 150);
  }, [setImpairment]);

  return (
    <div style={{
      background: T.bg,
      minHeight: '100vh',
      fontFamily: fonts.body,
      color: T.text,
      padding: '24px',
    }}>
      <style>{baseStyles}</style>

      <div style={{
        maxWidth: 1440,
        margin: '0 auto',
        display: 'flex',
        flexDirection: 'column',
        gap: 14,
      }}>
        {/* Header */}
        <Header
          status={status}
          backend={backend}
          onReset={reset}
          onReconnect={manualReconnect}
        />

        {/* Scenarios row */}
        <ScenarioButtons active={activeScenario} onRun={runScenario} />

        {/* Main two-column grid */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 1fr) 340px',
          gap: 14,
        }}>
          {/* Main column */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14, minWidth: 0 }}>
            <TopologyDiagram telemetry={telemetry} />
            <TimelineChart   timeline={timeline} />

            <div style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: 14,
            }}>
              <UserExperiencePanel telemetry={telemetry} />
              <ActiveRulesPanel    rules={rules} />
            </div>

            <DecisionLogPanel
              logs={logs}
              rules={rules}
              telemetry={telemetry}
            />
          </div>

          {/* Sidebar column: WAN controls */}
          <div style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 14,
          }}>
            <WanControls
              label="wan1 (mpls path)"
              link="wan1"
              state={telemetry?.wan1}
              onChange={debouncedSetImpairment}
              onReset={reset}
            />
            <WanControls
              label="wan2 (broadband path)"
              link="wan2"
              state={telemetry?.wan2}
              onChange={debouncedSetImpairment}
              onReset={reset}
            />
          </div>
        </div>

        {/* Footer */}
        <div style={{
          marginTop: 16,
          paddingTop: 16,
          borderTop: `1px solid ${T.border}`,
          textAlign: 'center',
          fontSize: 11,
          color: T.textFaint,
        }}>
          open-source · mit license · not affiliated with or endorsed by fortinet, inc.
        </div>
      </div>
    </div>
  );
}

function Header({ status, backend, onReset, onReconnect }) {
  const statusColor = status === 'connected' ? T.green
                    : status === 'connecting' ? T.amber
                    : status === 'degraded' ? T.amber
                    : T.red;
  const statusLabel = status === 'connected' ? `live · ${backend}`
                    : status === 'connecting' ? 'connecting…'
                    : status === 'degraded' ? `degraded · ${backend}`
                    : 'disconnected';

  return (
    <div style={{
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingBottom: 12,
      borderBottom: `1px solid ${T.border}`,
    }}>
      <div>
        <div style={{
          fontFamily: fonts.mono,
          fontSize: 11,
          letterSpacing: '0.1em',
          textTransform: 'uppercase',
          color: T.accent,
          marginBottom: 4,
          fontWeight: 500,
        }}>sd-wan simulator</div>
        <div style={{ fontSize: 20, fontWeight: 600 }}>
          Branch (wan1) ↔ hq (wan2)
        </div>
      </div>

      <div style={{
        display: 'flex',
        gap: 8,
        alignItems: 'center',
      }}>
        <button onClick={() => onReset('wan1')} style={btnStyle()}>Reset wan1</button>
        <button onClick={() => onReset('wan2')} style={btnStyle()}>Reset wan2</button>
        <button onClick={() => onReset('all')} style={btnStyle(true)}>Reset all</button>

        <div style={{
          width: 1, height: 20, background: T.border, margin: '0 4px',
        }} />

        <span style={{
          display: 'inline-block', width: 6, height: 6,
          background: statusColor, borderRadius: '50%',
        }} />
        <span style={{
          fontSize: 12, color: T.textDim,
          fontFamily: fonts.mono,
        }}>{statusLabel}</span>

        {status === 'disconnected' && (
          <button onClick={onReconnect} style={{
            ...btnStyle(),
            marginLeft: 4,
            fontSize: 11,
            padding: '6px 10px',
          }}>Reconnect</button>
        )}
      </div>
    </div>
  );
}

function btnStyle(primary = false) {
  return {
    fontSize: 12,
    padding: '7px 14px',
    background: primary ? T.accent : T.surface,
    border: `1px solid ${primary ? T.accent : T.border}`,
    borderRadius: 8,
    color: primary ? T.textInverse : T.textBody,
    cursor: 'pointer',
    fontFamily: fonts.body,
    fontWeight: primary ? 500 : 400,
    transition: 'all 0.15s',
  };
}
