const shimmerStyle = {
  background: 'linear-gradient(90deg, var(--border) 25%, var(--bg-sidebar) 50%, var(--border) 75%)',
  backgroundSize: '200% 100%',
  animation: 'shimmer 1.5s infinite',
};

function SkeletonItem({ width, height, rounded }) {
  return (
    <div
      style={{
        ...shimmerStyle,
        width: width ?? '100%',
        height: height ?? '16px',
        borderRadius: rounded ? '100px' : 'var(--radius-sm)',
        flexShrink: 0,
      }}
    />
  );
}

export default function Skeleton({
  width,
  height,
  rounded = false,
  count = 1,
  gap = 'var(--space-sm)',
}) {
  if (count === 1) {
    return <SkeletonItem width={width} height={height} rounded={rounded} />;
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap }}>
      {Array.from({ length: count }).map((_, i) => (
        <SkeletonItem key={i} width={width} height={height} rounded={rounded} />
      ))}
    </div>
  );
}
