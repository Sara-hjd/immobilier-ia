export default function EmptyState({
  icon = null,
  title = 'Aucun résultat',
  subtitle = '',
  action = null,
}) {
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        textAlign: 'center',
        padding: 'var(--space-2xl) var(--space-xl)',
        gap: 'var(--space-md)',
      }}
    >
      {icon && (
        <div
          style={{
            width: '72px',
            height: '72px',
            borderRadius: '50%',
            background: 'var(--primary-light)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: '2rem',
            marginBottom: 'var(--space-xs)',
          }}
        >
          {icon}
        </div>
      )}

      <h3
        style={{
          fontFamily: "'Sora', sans-serif",
          fontSize: '18px',
          fontWeight: 700,
          color: 'var(--text-primary)',
          margin: 0,
        }}
      >
        {title}
      </h3>

      {subtitle && (
        <p
          style={{
            fontSize: '14px',
            color: 'var(--text-secondary)',
            margin: 0,
            maxWidth: '320px',
            lineHeight: 1.6,
          }}
        >
          {subtitle}
        </p>
      )}

      {action && (
        <div style={{ marginTop: 'var(--space-sm)' }}>
          {action}
        </div>
      )}
    </div>
  );
}
