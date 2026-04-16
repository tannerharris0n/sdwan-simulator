import { theme as T, fonts } from '../theme';

export default function ActiveRulesPanel({ rules }) {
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
      }}>active sd-wan rules</div>

      {(!rules || rules.length === 0) ? (
        <div style={{
          fontSize: 12,
          color: T.textFaint,
          padding: '16px 10px',
          textAlign: 'center',
          fontFamily: fonts.mono,
        }}>waiting for rule state…</div>
      ) : (
        <div style={{
          display: 'flex',
          flexDirection: 'column',
          gap: 8,
        }}>
          {rules.map(rule => {
            const isDefault = rule.id === 'default';
            return (
              <div key={rule.id} style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                padding: '8px 10px',
                background: isDefault ? T.surfaceAlt : T.greenDim,
                borderRadius: 8,
              }}>
                <div>
                  <div style={{ fontSize: 12, fontWeight: 500 }}>{rule.name}</div>
                  <div style={{ fontSize: 11, color: T.textDim }}>{rule.match}</div>
                </div>
                <span style={{
                  fontFamily: fonts.mono,
                  fontSize: 11,
                  color: isDefault ? T.textDim : T.green,
                  fontWeight: 500,
                }}>→ {rule.activePath}</span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
