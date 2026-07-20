const styles = {
  base: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '8px',
    fontFamily: "'DM Sans', sans-serif",
    fontWeight: 600,
    border: 'none',
    cursor: 'pointer',
    transition: 'var(--transition)',
    borderRadius: 'var(--radius-sm)',
    textDecoration: 'none',
    whiteSpace: 'nowrap',
  },
  sizes: {
    sm: { padding: '6px 14px', fontSize: '13px' },
    md: { padding: '10px 20px', fontSize: '14px' },
    lg: { padding: '14px 28px', fontSize: '16px' },
  },
  variants: {
    primary: {
      background: 'var(--gradient-primary)',
      color: '#ffffff',
      boxShadow: 'var(--shadow-sm)',
    },
    secondary: {
      background: 'var(--bg-card)',
      color: 'var(--text-primary)',
      border: '1px solid var(--border)',
      boxShadow: 'var(--shadow-sm)',
    },
    outline: {
      background: 'transparent',
      color: 'var(--primary)',
      border: '1px solid var(--primary)',
    },
    danger: {
      background: 'var(--danger)',
      color: '#ffffff',
      boxShadow: 'var(--shadow-sm)',
    },
  },
};

export default function Button({
  children,
  variant = 'primary',
  size = 'md',
  loading = false,
  icon = null,
  disabled = false,
  onClick,
  type = 'button',
  className = '',
  style = {},
}) {
  const isDisabled = disabled || loading;

  const combinedStyle = {
    ...styles.base,
    ...styles.sizes[size] ?? styles.sizes.md,
    ...styles.variants[variant] ?? styles.variants.primary,
    opacity: isDisabled ? 0.65 : 1,
    cursor: isDisabled ? 'not-allowed' : 'pointer',
    ...style,
  };

  return (
    <button
      type={type}
      disabled={isDisabled}
      onClick={onClick}
      className={className}
      style={combinedStyle}
    >
      {loading ? (
        <span
          className="spinner-border"
          style={{ width: '1em', height: '1em', borderWidth: '2px' }}
          role="status"
          aria-hidden="true"
        />
      ) : (
        icon && <span style={{ display: 'flex', alignItems: 'center' }}>{icon}</span>
      )}
      {children}
    </button>
  );
}
