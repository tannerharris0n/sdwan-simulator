import { theme as T, fonts } from '../theme';

export default function TopologyDiagram({ telemetry }) {
  if (!telemetry) {
    return (
      <div style={{
        background: T.surface,
        border: `1px solid ${T.border}`,
        borderRadius: 12,
        padding: 18,
      }}>
        <SectionHeader />
        <div style={{
          height: 280,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: T.textFaint,
          fontSize: 13,
          fontFamily: fonts.mono,
        }}>waiting for telemetry…</div>
      </div>
    );
  }

  const wan1Active = telemetry.activePath === 'wan1';
  const wan2Active = telemetry.activePath === 'wan2';

  // Path styling based on active state and link health
  const wan1Stroke = !telemetry.wan1.up ? T.red
                   : wan1Active && telemetry.wan1.slaMet ? T.green
                   : telemetry.wan1.slaMet ? '#9B9B9B'
                   : T.red;
  const wan2Stroke = !telemetry.wan2.up ? T.red
                   : wan2Active && telemetry.wan2.slaMet ? T.green
                   : telemetry.wan2.slaMet ? '#9B9B9B'
                   : T.red;
  const wan1Dashed = !telemetry.wan1.slaMet || !telemetry.wan1.up;
  const wan2Dashed = !telemetry.wan2.slaMet || !telemetry.wan2.up;

  return (
    <div style={{
      background: T.surface,
      border: `1px solid ${T.border}`,
      borderRadius: 12,
      padding: 18,
    }}>
      <SectionHeader activePath={telemetry.activePath} />

      <svg viewBox="0 0 700 280" style={{ width: '100%', height: 'auto' }}>
        <defs>
          <style>
            {`.dot-wan1 { animation: flowWan1 2s linear infinite; }
              .dot-wan2 { animation: flowWan2 2s linear infinite; }
              @keyframes flowWan1 { from { offset-distance: 0%; } to { offset-distance: 100%; } }
              @keyframes flowWan2 { from { offset-distance: 0%; } to { offset-distance: 100%; } }`}
          </style>
        </defs>

        {/* FortiGate-1 */}
        <rect x="20" y="110" width="130" height="60" rx="8"
              fill="#E6F1FB" stroke="#185FA5" strokeWidth="1" />
        <text x="85" y="135" textAnchor="middle" fontSize="13" fill="#0C447C"
              fontWeight="500" fontFamily={fonts.body}>FortiGate-1</text>
        <text x="85" y="152" textAnchor="middle" fontSize="11" fill="#185FA5"
              fontFamily={fonts.body}>branch · 10.1.1.1</text>

        {/* FortiGate-2 */}
        <rect x="550" y="110" width="130" height="60" rx="8"
              fill="#E6F1FB" stroke="#185FA5" strokeWidth="1" />
        <text x="615" y="135" textAnchor="middle" fontSize="13" fill="#0C447C"
              fontWeight="500" fontFamily={fonts.body}>FortiGate-2</text>
        <text x="615" y="152" textAnchor="middle" fontSize="11" fill="#185FA5"
              fontFamily={fonts.body}>hq · 10.2.1.1</text>

        {/* WAN1 netem */}
        <rect x="285" y="20" width="130" height="55" rx="8"
              fill={telemetry.wan1.slaMet ? '#EAF3DE' : '#FAEEDA'}
              stroke={telemetry.wan1.slaMet ? '#3B6D11' : '#BA7517'}
              strokeWidth="1" />
        <text x="350" y="42" textAnchor="middle" fontSize="13"
              fill={telemetry.wan1.slaMet ? '#173404' : '#633806'}
              fontWeight="500" fontFamily={fonts.body}>netem vm</text>
        <text x="350" y="59" textAnchor="middle" fontSize="11"
              fill={telemetry.wan1.slaMet ? '#3B6D11' : '#854F0B'}
              fontFamily={fonts.body}>
          wan1 path · {telemetry.wan1.slaMet ? 'healthy' : 'impaired'}
        </text>

        {/* WAN2 netem */}
        <rect x="285" y="205" width="130" height="55" rx="8"
              fill={telemetry.wan2.slaMet ? '#EAF3DE' : '#FAEEDA'}
              stroke={telemetry.wan2.slaMet ? '#3B6D11' : '#BA7517'}
              strokeWidth="1" />
        <text x="350" y="227" textAnchor="middle" fontSize="13"
              fill={telemetry.wan2.slaMet ? '#173404' : '#633806'}
              fontWeight="500" fontFamily={fonts.body}>netem vm</text>
        <text x="350" y="244" textAnchor="middle" fontSize="11"
              fill={telemetry.wan2.slaMet ? '#3B6D11' : '#854F0B'}
              fontFamily={fonts.body}>
          wan2 path · {telemetry.wan2.slaMet ? 'healthy' : 'impaired'}
        </text>

        {/* WAN1 paths (top) */}
        <path id="wan1-path-left" d="M 150 128 Q 220 128 285 50" fill="none"
              stroke={wan1Stroke} strokeWidth={wan1Active ? 3.5 : 2}
              strokeDasharray={wan1Dashed ? '6 4' : 'none'}
              opacity={wan1Active ? 1 : 0.5} />
        <path d="M 415 50 Q 480 50 550 128" fill="none"
              stroke={wan1Stroke} strokeWidth={wan1Active ? 3.5 : 2}
              strokeDasharray={wan1Dashed ? '6 4' : 'none'}
              opacity={wan1Active ? 1 : 0.5} />
        <text x="225" y="95" fontSize="11" fill={telemetry.wan1.slaMet ? '#0F6E56' : '#A32D2D'}
              fontFamily={fonts.mono}>
          {telemetry.wan1.latency.toFixed(0)}ms · {telemetry.wan1.loss.toFixed(1)}% loss
        </text>

        {/* WAN2 paths (bottom) */}
        <path d="M 150 152 Q 220 152 285 232" fill="none"
              stroke={wan2Stroke} strokeWidth={wan2Active ? 3.5 : 2}
              strokeDasharray={wan2Dashed ? '6 4' : 'none'}
              opacity={wan2Active ? 1 : 0.5} />
        <path d="M 415 232 Q 480 232 550 152" fill="none"
              stroke={wan2Stroke} strokeWidth={wan2Active ? 3.5 : 2}
              strokeDasharray={wan2Dashed ? '6 4' : 'none'}
              opacity={wan2Active ? 1 : 0.5} />
        <text x="225" y="280" fontSize="11" fill={telemetry.wan2.slaMet ? '#0F6E56' : '#A32D2D'}
              fontFamily={fonts.mono}>
          {telemetry.wan2.latency.toFixed(0)}ms · {telemetry.wan2.loss.toFixed(1)}% loss · {telemetry.wan2.bandwidth}mbps
        </text>

        {/* Flow dots on active path */}
        {wan2Active && telemetry.wan2.up && (
          <>
            <circle cx="200" cy="188" r="5" fill={T.green}>
              <animate attributeName="cy" values="188;215;232;215;188" dur="2s" repeatCount="indefinite" />
              <animate attributeName="cx" values="200;260;350;440;500" dur="2s" repeatCount="indefinite" />
            </circle>
            <circle cx="350" cy="232" r="5" fill={T.green} opacity="0.6">
              <animate attributeName="cx" values="150;260;350;440;550" dur="2s" begin="0.7s" repeatCount="indefinite" />
              <animate attributeName="cy" values="152;215;232;215;152" dur="2s" begin="0.7s" repeatCount="indefinite" />
            </circle>
          </>
        )}
        {wan1Active && telemetry.wan1.up && (
          <>
            <circle cx="200" cy="92" r="5" fill={T.green}>
              <animate attributeName="cy" values="128;92;50;92;128" dur="2s" repeatCount="indefinite" />
              <animate attributeName="cx" values="150;260;350;440;550" dur="2s" repeatCount="indefinite" />
            </circle>
          </>
        )}

        {/* Active path badge */}
        <g transform="translate(530, 235)">
          <rect x="0" y="0" width="150" height="36" rx="6"
                fill={T.bg} stroke={T.border} />
          <text x="8" y="15" fontSize="10" fill={T.textDim} fontFamily={fonts.mono}>
            active path
          </text>
          <text x="8" y="29" fontSize="12" fontWeight="500"
                fill={telemetry.activePath === 'wan1' && telemetry.wan1.slaMet || telemetry.activePath === 'wan2' && telemetry.wan2.slaMet ? T.green : T.red}
                fontFamily={fonts.body}>
            {telemetry.activePath} · {telemetry.activeSessions} sessions
          </text>
        </g>
      </svg>
    </div>
  );
}

function SectionHeader({ activePath }) {
  return (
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
      }}>topology · real-time</div>
      {activePath && (
        <div style={{ fontSize: 11, color: T.textDim }}>
          packet flow preferring {activePath}
        </div>
      )}
    </div>
  );
}
