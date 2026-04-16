import { useMemo } from 'react';
import { theme as T, fonts } from '../theme';

const WIDTH = 700;
const HEIGHT = 220;
const PAD = { top: 30, right: 20, bottom: 30, left: 50 };
const LATENCY_MAX = 500;  // ms, chart top
const MOS_MAX = 5;        // MOS score scale

function scaleLatency(ms) {
  return PAD.top + (HEIGHT - PAD.top - PAD.bottom) * (1 - Math.min(ms, LATENCY_MAX) / LATENCY_MAX);
}
function scaleMOS(mos) {
  return PAD.top + (HEIGHT - PAD.top - PAD.bottom) * (1 - Math.min(mos, MOS_MAX) / MOS_MAX);
}
function scaleX(i, total) {
  return PAD.left + (WIDTH - PAD.left - PAD.right) * (i / Math.max(1, total - 1));
}

export default function TimelineChart({ timeline }) {
  const { wan1Path, wan2Path, mosPath, failovers } = useMemo(() => {
    if (timeline.length < 2) return { wan1Path: '', wan2Path: '', mosPath: '', failovers: [] };

    const toPath = (fn) => timeline.map((p, i) => {
      const cmd = i === 0 ? 'M' : 'L';
      return `${cmd} ${scaleX(i, timeline.length).toFixed(1)} ${fn(p).toFixed(1)}`;
    }).join(' ');

    const wan1Path = toPath(p => scaleLatency(p.wan1Lat));
    const wan2Path = toPath(p => scaleLatency(p.wan2Lat));
    const mosPath  = toPath(p => scaleMOS(p.mos));

    // Detect failover events by activePath transitions
    const failovers = [];
    for (let i = 1; i < timeline.length; i++) {
      if (timeline[i].activePath !== timeline[i - 1].activePath) {
        failovers.push({
          x: scaleX(i, timeline.length),
          from: timeline[i - 1].activePath,
          to: timeline[i].activePath,
          ts: timeline[i].ts,
        });
      }
    }

    return { wan1Path, wan2Path, mosPath, failovers };
  }, [timeline]);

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
        alignItems: 'baseline',
        marginBottom: 14,
      }}>
        <div style={{
          fontFamily: fonts.mono,
          fontSize: 10,
          letterSpacing: '0.08em',
          textTransform: 'uppercase',
          color: T.textFaint,
          fontWeight: 500,
        }}>timeline · last 120 seconds</div>
        <div style={{
          display: 'flex',
          gap: 16,
          fontSize: 11,
          fontFamily: fonts.mono,
          color: T.textDim,
        }}>
          <LegendItem color="#185FA5" label="wan1 latency" />
          <LegendItem color={T.green} label="wan2 latency" />
          <LegendItem color={T.amber} label="mos score" dashed />
        </div>
      </div>

      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} style={{ width: '100%', height: 'auto' }}>
        {/* Y-axis gridlines + labels */}
        {[0, 0.25, 0.5, 0.75, 1].map(frac => {
          const y = PAD.top + (HEIGHT - PAD.top - PAD.bottom) * frac;
          const latVal = LATENCY_MAX * (1 - frac);
          return (
            <g key={frac}>
              <line x1={PAD.left} y1={y} x2={WIDTH - PAD.right} y2={y}
                    stroke={T.border} strokeWidth="0.5" strokeDasharray="3 4" />
              <text x={PAD.left - 6} y={y + 3} textAnchor="end" fontSize="10"
                    fill={T.textFaint} fontFamily={fonts.mono}>
                {latVal}ms
              </text>
            </g>
          );
        })}
        {/* X-axis baseline */}
        <line x1={PAD.left} y1={HEIGHT - PAD.bottom} x2={WIDTH - PAD.right} y2={HEIGHT - PAD.bottom}
              stroke={T.textFaint} strokeWidth="0.5" />

        {/* Time axis labels */}
        <text x={PAD.left + 4} y={HEIGHT - PAD.bottom + 18} fontSize="10"
              fill={T.textDim} fontFamily={fonts.mono}>-120s</text>
        <text x={WIDTH / 2} y={HEIGHT - PAD.bottom + 18} fontSize="10"
              fill={T.textDim} fontFamily={fonts.mono} textAnchor="middle">-60s</text>
        <text x={WIDTH - PAD.right - 10} y={HEIGHT - PAD.bottom + 18} fontSize="10"
              fill={T.textDim} fontFamily={fonts.mono} textAnchor="end">now</text>

        {/* Failover markers */}
        {failovers.map((f, i) => (
          <g key={i}>
            <line x1={f.x} y1={PAD.top - 10} x2={f.x} y2={HEIGHT - PAD.bottom}
                  stroke={f.from === 'wan1' ? T.red : T.green} strokeWidth="1" strokeDasharray="4 3" />
            <rect x={f.x - 42} y={PAD.top - 20} width="84" height="14" rx="3"
                  fill={f.from === 'wan1' ? T.red : T.green} />
            <text x={f.x} y={PAD.top - 10} fontSize="9" fill="white"
                  textAnchor="middle" fontFamily={fonts.mono}>
              {f.from} → {f.to}
            </text>
          </g>
        ))}

        {/* Lines */}
        {timeline.length >= 2 && (
          <>
            <path d={wan1Path} fill="none" stroke="#185FA5" strokeWidth="2" />
            <path d={wan2Path} fill="none" stroke={T.green} strokeWidth="2" />
            <path d={mosPath}  fill="none" stroke={T.amber} strokeWidth="2" strokeDasharray="4 2" />
          </>
        )}

        {/* Empty state */}
        {timeline.length < 2 && (
          <text x={WIDTH / 2} y={HEIGHT / 2} textAnchor="middle" fontSize="12"
                fill={T.textFaint} fontFamily={fonts.mono}>
            collecting telemetry…
          </text>
        )}
      </svg>
    </div>
  );
}

function LegendItem({ color, label, dashed }) {
  return (
    <span>
      <span style={{
        display: 'inline-block',
        width: 12,
        height: 2,
        background: dashed ? `repeating-linear-gradient(to right, ${color} 0 4px, transparent 4px 6px)` : color,
        marginRight: 6,
        verticalAlign: 'middle',
      }} />
      {label}
    </span>
  );
}
