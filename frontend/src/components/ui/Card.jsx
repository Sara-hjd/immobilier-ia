import { useState } from 'react';

export default function Card({
  children,
  hover = false,
  padding = 'var(--space-lg)',
  className = '',
  style = {},
  onClick,
}) {
  const [isHovered, setIsHovered] = useState(false);

  const cardStyle = {
    background: 'var(--bg-card)',
    borderRadius: 'var(--radius)',
    border: '1px solid var(--border)',
    boxShadow: hover && isHovered ? 'var(--shadow-hover)' : 'var(--shadow-md)',
    transform: hover && isHovered ? 'translateY(-2px)' : 'translateY(0)',
    transition: 'var(--transition)',
    padding,
    cursor: onClick ? 'pointer' : 'default',
    ...style,
  };

  return (
    <div
      className={className}
      style={cardStyle}
      onClick={onClick}
      onMouseEnter={() => hover && setIsHovered(true)}
      onMouseLeave={() => hover && setIsHovered(false)}
    >
      {children}
    </div>
  );
}
