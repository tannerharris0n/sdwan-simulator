import { useState, useEffect, useRef } from 'react';
import { theme as T, fonts } from '../theme';
import { usePersistentState } from '../lib/persist';

const TABS = [
  { id: 'decision', label: 'decision log' },
  { id: 'syslog',   label: 'raw syslog' },
  { id: 'iperf',    label: 'iperf output' },
  { id: 'rules',    label: 'sla rules' },
  { id: 'sessions', label: 'session table' },
];

function formatTime(ts) {
  const d = new Date(ts);
  return `${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}:${String(d.getSeconds()).padStart(2,'0')}`;
}

function levelColor(level) {
  if (level === 'error') return T.red;
  if (level === 'warn') return T.amber;
  return T.green;
}

function sourceColor(source, level) {
  if (level === 'error') return T.red;
  if (level === 'warn') return T.amber;
  if (source === 'sd-wan') return T.accent;
  return T.green;
}

export default function DecisionLogPanel({ logs, rules, telemetry }) {
  const [activeTab, setActiveTab] = usePersistentState('log-tab', 'decision');
  const [autoScroll, setAutoScroll] = useState(true);
  const logEndRef = useRef(null);

  useEffect(() => {
    if (autoScroll && logEndRef.current) {
      logEndRef.current.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [logs.length, autoScroll]);

  const panelStyle = {
    background: T.surface,
    border: `1px solid ${T.border}`,
    borderRadius: 12,
    padding: 18,
  };

  return (
    <div style={panelStyle}>
      {/* Tabs */}
      <div style={{
        display: 'flex',
        gap: 20,
        borderBottom: `1px solid ${T.border}`,
        marginBottom: 14,
        paddingBottom: 10,
      }}>
        {TABS.map(tab => {
          const isActive = activeTab === tab.id;
          return (
            <button key={tab.id} onClick={() => setActiveTab(tab.id)} style={{
              fontFamily: fonts.mono,
              fontSize: 12,
              color: isActive ? T.accent : T.textFaint,
              fontWeight: isActive ? 500 : 400,
              borderBottom: isActive ? `2px solid ${T.accent}` : 'none',
              paddingBottom: 10,
              marginBottom: -11,
              cursor: 'pointer',
              background: 'transparent',
              border: 'none',
              borderBottomWidth: isActive ? 2 : 0,
              borderBottomStyle: 'solid',
              borderBottomColor: isActive ? T.accent : 'transparent',
            }}>
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Tab content */}
      <div style={{
        maxHeight: 240,
        overflowY: 'auto',
        fontFamily: fonts.mono,
        fontSize: 12,
        lineHeight: 1.9,
        color: T.textBody,
      }}>
        {activeTab === 'decision' && <DecisionLogTab logs={logs} />}
        {activeTab === 'syslog'   && <SyslogTab logs={logs} />}
        {activeTab === 'iperf'    && <IperfTab telemetry={telemetry} />}
        {activeTab === 'rules'    && <SlaRulesTab rules={rules} />}
        {activeTab === 'sessions' && <SessionsTab telemetry={telemetry} />}
        <div ref={logEndRef} />
      </div>

      {/* Footer */}
      <div style={{
        marginTop: 10,
        paddingTop: 10,
        borderTop: `1px solid ${T.border}`,
        display: 'flex',
        justifyContent: 'space-between',
        fontSize: 11,
        color: T.textFaint,
      }}>
        <span style={{ fontFamily: fonts.mono }}>
          {logs.length} entries · showing last {Math.min(logs.length, 100)}
        </span>
        <label style={{
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          cursor: 'pointer',
        }}>
          <input type="checkbox" checked={autoScroll}
                 onChange={e => setAutoScroll(e.target.checked)} />
          auto-scroll
        </label>
      </div>
    </div>
  );
}

// ── Tab implementations ──

function DecisionLogTab({ logs }) {
  const filtered = logs.slice(-100);
  if (filtered.length === 0) {
    return <div style={{ color: '#9B9B9B' }}>no events yet — trigger a scenario to see the decision log</div>;
  }
  return filtered.map((log, i) => (
    <div key={i}>
      <span style={{ color: '#9B9B9B' }}>{formatTime(log.ts)}</span>
      {' '}
      <span style={{ color: sourceColor(log.source, log.level), fontWeight: 500 }}>{log.source}</span>
      {' '}
      <span style={{ color: levelColor(log.level) }}>{log.message}</span>
    </div>
  ));
}

function SyslogTab({ logs }) {
  const filtered = logs.slice(-100);
  if (filtered.length === 0) {
    return <div style={{ color: '#9B9B9B' }}>no syslog entries yet</div>;
  }
  return filtered.map((log, i) => (
    <div key={i} style={{ color: T.textBody, fontSize: 11 }}>
      {`<${log.level === 'error' ? 3 : log.level === 'warn' ? 4 : 6}>1 ${new Date(log.ts).toISOString()} fortigate-1 ${log.category}: ${log.source} ${log.message}`}
    </div>
  ));
}

function IperfTab({ telemetry }) {
  if (!telemetry) return <div style={{ color: '#9B9B9B' }}>waiting for telemetry…</div>;
  const active = telemetry[telemetry.activePath];
  return (
    <>
      <div style={{ color: '#9B9B9B' }}>Connecting to host 10.2.1.10, port 5201</div>
      <div style={{ color: T.green }}>[ ID] Interval           Transfer     Bitrate</div>
      <div style={{ color: T.textBody }}>[  5] 0.00-1.00   sec  {((active.bandwidth || 0) * 0.9 / 8).toFixed(1)} MBytes  {(active.bandwidth * 0.9).toFixed(1)} Mbits/sec</div>
      <div style={{ color: T.textBody }}>[  5] 1.00-2.00   sec  {((active.bandwidth || 0) * 0.88 / 8).toFixed(1)} MBytes  {(active.bandwidth * 0.88).toFixed(1)} Mbits/sec</div>
      <div style={{ color: T.textBody }}>[  5] 2.00-3.00   sec  {((active.bandwidth || 0) * 0.92 / 8).toFixed(1)} MBytes  {(active.bandwidth * 0.92).toFixed(1)} Mbits/sec</div>
      <div style={{ color: '#9B9B9B', marginTop: 6 }}>path: {telemetry.activePath} · latency ~{active.latency}ms · loss {active.loss.toFixed(1)}%</div>
    </>
  );
}

function SlaRulesTab({ rules }) {
  if (!rules || rules.length === 0) return <div style={{ color: '#9B9B9B' }}>no rules loaded</div>;
  return (
    <>
      <div style={{ color: '#9B9B9B' }}>config system sdwan</div>
      <div style={{ color: T.textBody, marginLeft: 16 }}>config service</div>
      {rules.map((r, i) => (
        <div key={r.id} style={{ marginLeft: 32, color: T.textBody }}>
          edit {i + 1}<br />
          &nbsp;&nbsp;set name "{r.name}"<br />
          &nbsp;&nbsp;set match "{r.match}"<br />
          &nbsp;&nbsp;set priority-members {r.activePath === 'wan1' ? 1 : 2}<br />
          &nbsp;&nbsp;set status <span style={{ color: T.green }}>{r.status}</span><br />
          next
        </div>
      ))}
      <div style={{ color: T.textBody, marginLeft: 16 }}>end</div>
      <div style={{ color: '#9B9B9B' }}>end</div>
    </>
  );
}

function SessionsTab({ telemetry }) {
  if (!telemetry) return <div style={{ color: '#9B9B9B' }}>waiting for telemetry…</div>;
  return (
    <>
      <div style={{ color: '#9B9B9B' }}>
        total: {telemetry.activeSessions} sessions · active path: {telemetry.activePath}
      </div>
      <div style={{ color: T.green, marginTop: 6 }}>
        PROTO  SOURCE            DESTINATION      PATH   STATE
      </div>
      <div style={{ color: T.textBody }}>
        TCP    10.1.2.34:51024   52.96.79.14:443  {telemetry.activePath}   ESTABLISHED
      </div>
      <div style={{ color: T.textBody }}>
        UDP    10.1.2.45:5060    52.96.88.2:5060  {telemetry.activePath}   RTP
      </div>
      <div style={{ color: T.textBody }}>
        TCP    10.1.2.78:52103   40.126.28.17:443 {telemetry.activePath}   ESTABLISHED
      </div>
      <div style={{ color: '#9B9B9B', marginTop: 6 }}>
        {telemetry.activeSessions - 3} more sessions not shown
      </div>
    </>
  );
}
