import { theme as T, fonts } from '../theme';

export default function WanControls({ label, sublabel, link, state, onChange, onReset }) {
  if (!state) return null;

  const statusColor = state.up && state.slaMet ? T.green : T.red;

  const Row = ({ field, value, min, max, step, unit, format }) => (
    <div style={{ marginBottom: 14 }}>
      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        fontSize: 12,
        marginBottom: 6,
      }}>
        <span style={{ color: T.textDim, textTransform: 'capitalize' }}>{field}</span>
        <span style={{
          fontFamily: fonts.mono,
          color: statusColor,
          fontWeight: 500,
        }}>{format ? format(value) : value}{unit}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={e => onChange(link, { [field]: +e.target.value })}
        style={{ width: '100%', accentColor: T.accent, cursor: 'pointer' }}
      />
    </div>
  );

  return (
    <div style={{
      background: T.surface,
      border: `1px solid ${T.border}`,
      borderRadius: 12,
      padding: 18,
    }}>
      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 14,
      }}>
        <div>
          <div style={{
            fontFamily: fonts.mono,
            fontSize: 10,
            letterSpacing: '0.08em',
            textTransform: 'uppercase',
            color: T.textFaint,
            fontWeight: 500,
          }}>{label}</div>
          {sublabel && <div style={{
            fontSize: 11,
            color: T.textFaint,
            marginTop: 2,
          }}>{sublabel}</div>}
        </div>
        <button onClick={() => onReset(link)} style={{
          fontSize: 10,
          padding: '4px 8px',
          background: T.surface,
          border: `1px solid ${T.border}`,
          borderRadius: 6,
          color: T.textDim,
          cursor: 'pointer',
          fontFamily: fonts.mono,
        }}>reset</button>
      </div>

      <Row field="latency"   value={state.latency}   min={0} max={500}  step={1} unit="ms" />
      <Row field="jitter"    value={state.jitter}    min={0} max={200}  step={1} unit="ms" />
      <Row field="loss"      value={state.loss}      min={0} max={30}   step={0.1} unit="%"
           format={v => v.toFixed(1)} />
      <Row field="bandwidth" value={state.bandwidth} min={1} max={1000} step={1} unit="mbps" />

      <div style={{
        marginTop: 12,
        paddingTop: 12,
        borderTop: `1px solid ${T.border}`,
        display: 'flex',
        justifyContent: 'space-between',
        fontSize: 11,
        color: T.textFaint,
      }}>
        <span style={{ fontFamily: fonts.mono }}>
          {state.up ? 'link up' : 'link down'}
        </span>
        <span style={{
          fontFamily: fonts.mono,
          color: state.slaMet ? T.green : T.red,
        }}>
          sla {state.slaMet ? 'ok' : 'violation'}
        </span>
      </div>
    </div>
  );
}
