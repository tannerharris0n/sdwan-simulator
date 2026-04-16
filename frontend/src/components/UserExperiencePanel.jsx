import { theme as T, fonts } from '../theme';

function qualityLabel(mos) {
  if (mos >= 4.3) return 'excellent';
  if (mos >= 4.0) return 'good';
  if (mos >= 3.6) return 'fair';
  if (mos >= 3.1) return 'poor';
  return 'bad';
}

function qualityColor(mos) {
  if (mos >= 4.0) return T.green;
  if (mos >= 3.1) return T.amber;
  return T.red;
}

function videoColor(q) {
  if (q === '1080p' || q === '720p') return T.green;
  if (q === '480p') return T.amber;
  return T.red;
}

function videoPercent(q) {
  return { '1080p': 95, '720p': 75, '480p': 50, 'degraded': 25, 'down': 5 }[q] ?? 50;
}

export default function UserExperiencePanel({ telemetry }) {
  if (!telemetry) return null;

  const activeWan = telemetry[telemetry.activePath] || telemetry.wan1;
  const mos = telemetry.mos;
  const video = telemetry.videoQuality;

  const Bar = ({ label, pct, color, value }) => (
    <>
      <span style={{ color: T.textDim }}>{label}</span>
      <div style={{
        height: 6,
        background: T.surfaceAlt,
        borderRadius: 3,
        overflow: 'hidden',
      }}>
        <div style={{
          width: `${pct}%`,
          height: '100%',
          background: color,
          transition: 'width 0.3s ease, background 0.3s ease',
        }} />
      </div>
      <span style={{ fontFamily: fonts.mono, fontSize: 11 }}>{value}</span>
    </>
  );

  return (
    <div style={{
      background: T.surface,
      border: `1px solid ${T.border}`,
      borderRadius: 12,
      padding: 18,
    }}>
      <div style={{
        fontFamily: fonts.mono,
        fontSize: 10,
        letterSpacing: '0.08em',
        textTransform: 'uppercase',
        color: T.textFaint,
        marginBottom: 12,
        fontWeight: 500,
      }}>user experience</div>

      <div style={{
        display: 'flex',
        alignItems: 'baseline',
        gap: 10,
        marginBottom: 16,
      }}>
        <span style={{
          fontSize: 48,
          fontWeight: 600,
          color: qualityColor(mos),
          lineHeight: 1,
          transition: 'color 0.3s ease',
          fontFamily: fonts.body,
        }}>{mos?.toFixed(1) ?? '—'}</span>
        <div>
          <div style={{ fontSize: 12, color: T.textDim }}>mos score</div>
          <div style={{ fontSize: 11, color: T.textFaint }}>
            {qualityLabel(mos)} · voip
          </div>
        </div>
      </div>

      <div style={{
        display: 'grid',
        gridTemplateColumns: '70px 1fr 60px',
        gap: '10px 12px',
        fontSize: 12,
        alignItems: 'center',
      }}>
        <Bar label="Video"
             pct={videoPercent(video)}
             color={videoColor(video)}
             value={video} />
        <Bar label="Jitter"
             pct={Math.min(100, (activeWan.jitter / 100) * 100)}
             color={activeWan.jitter > 30 ? T.red : T.green}
             value={`${activeWan.jitter.toFixed(0)}ms`} />
        <Bar label="Loss"
             pct={Math.min(100, activeWan.loss * 5)}
             color={activeWan.loss > 2 ? T.red : T.green}
             value={`${activeWan.loss.toFixed(1)}%`} />
      </div>
    </div>
  );
}
