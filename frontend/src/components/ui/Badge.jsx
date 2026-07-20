const typeMap = {
  success: { color: 'var(--success)', bg: 'var(--success-light)' },
  danger:  { color: 'var(--danger)',  bg: 'var(--danger-light)' },
  warning: { color: 'var(--warning)', bg: 'var(--warning-light)' },
  info:    { color: 'var(--primary)', bg: 'var(--primary-light)' },
  primary: { color: 'var(--primary)', bg: 'var(--primary-light)' },
  accent:  { color: 'var(--accent)',  bg: 'var(--accent-light)' },
  muted:   { color: 'var(--text-muted)', bg: 'var(--bg-main)' },
};

const sizeMap = {
  sm: { fontSize: '11px', padding: '2px 8px' },
  md: { fontSize: '12px', padding: '4px 10px' },
  lg: { fontSize: '14px', padding: '6px 14px' },
};

export default function Badge({
  children,
  type = 'info',
  size = 'md',
  style = {},
}) {
  const colors = typeMap[type] ?? typeMap.info;
  const sizing = sizeMap[size] ?? sizeMap.md;

  const badgeStyle = {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '4px',
    fontFamily: "'DM Sans', sans-serif",
    fontWeight: 600,
    borderRadius: '100px',
    lineHeight: 1,
    whiteSpace: 'nowrap',
    color: colors.color,
    background: colors.bg,
    ...sizing,
    ...style,
  };

  return <span style={badgeStyle}>{children}</span>;
}
