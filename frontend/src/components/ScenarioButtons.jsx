import { theme as T, fonts } from '../theme';

const SCENARIOS = [
  { id: 'isp_brownout',    name: 'ISP brownout',     desc: 'wan1 latency spike' },
  { id: 'cable_cut',       name: 'Cable cut',        desc: 'wan1 100% loss' },
  { id: 'congested_uplink', name: 'Congested uplink', desc: 'bandwidth saturation' },
  { id: 'link_flap',       name: 'Link flap',        desc: 'intermittent wan1' },
];

export default function ScenarioButtons({ active, onRun }) {
  return (
    <div style={{
      background: T.surface,
      border: `1px solid ${T.border}`,
      borderRadius: 12,
      padding: 14,
    }}>
      <div style={{
        fontFamily: fonts.mono,
        fontSize: 10,
        letterSpacing: '0.08em',
        textTransform: 'uppercase',
        color: T.textFaint,
        marginBottom: 10,
        fontWeight: 500,
      }}>scenarios</div>
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(4, 1fr)',
        gap: 10,
      }}>
        {SCENARIOS.map(s => {
          const isActive = active === s.id;
          return (
            <button key={s.id} onClick={() => onRun(s.id)} style={{
              fontSize: 13,
              padding: 10,
              background: isActive ? T.accentDim : T.surface,
              border: `1px solid ${isActive ? T.accent : T.border}`,
              borderRadius: 8,
              color: isActive ? T.accent : T.textBody,
              cursor: 'pointer',
              textAlign: 'left',
              fontFamily: fonts.body,
              transition: 'all 0.15s',
            }}>
              <div style={{
                fontWeight: 500,
                marginBottom: 2,
              }}>
                {s.name}{isActive && ' ●'}
              </div>
              <div style={{
                fontSize: 11,
                color: isActive ? T.accent : T.textFaint,
                opacity: isActive ? 0.8 : 1,
              }}>{s.desc}</div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
