import { useEffect, useRef } from 'react';
import { getScoreColor, getScoreLabel } from '../../utils/formatters';

const RADIUS = 54;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
const CENTER = 70;
const SIZE = 140;

export default function ScoreGauge({ score, size = 140 }) {
  const circleRef = useRef(null);
  const scale = size / SIZE;

  const color = getScoreColor(score);
  const label = getScoreLabel(score);
  const pct = score != null ? Math.min(Math.max(score / 10, 0), 1) : 0;
  const targetOffset = CIRCUMFERENCE * (1 - pct);

  useEffect(() => {
    if (!circleRef.current) return;
    circleRef.current.style.transition = 'none';
    circleRef.current.style.strokeDashoffset = CIRCUMFERENCE;

    const raf = requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        if (!circleRef.current) return;
        circleRef.current.style.transition = 'stroke-dashoffset 1.2s cubic-bezier(0.4, 0, 0.2, 1)';
        circleRef.current.style.strokeDashoffset = targetOffset;
      });
    });
    return () => cancelAnimationFrame(raf);
  }, [score, targetOffset]);

  return (
    <div style={{ display: 'inline-flex', flexDirection: 'column', alignItems: 'center', gap: '8px' }}>
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${SIZE} ${SIZE}`}
        style={{ transform: 'rotate(-90deg)' }}
      >
        {/* Track */}
        <circle
          cx={CENTER}
          cy={CENTER}
          r={RADIUS}
          fill="none"
          stroke="var(--border)"
          strokeWidth="10"
        />
        {/* Progress */}
        <circle
          ref={circleRef}
          cx={CENTER}
          cy={CENTER}
          r={RADIUS}
          fill="none"
          stroke={color}
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={CIRCUMFERENCE}
          strokeDashoffset={CIRCUMFERENCE}
        />
        {/* Score text — counter-rotate to stay upright */}
        <g transform={`rotate(90, ${CENTER}, ${CENTER})`}>
          <text
            x={CENTER}
            y={CENTER - 8}
            textAnchor="middle"
            dominantBaseline="middle"
            style={{ fontFamily: "'Sora', sans-serif", fontWeight: 800, fontSize: '28px', fill: color }}
          >
            {score != null ? score.toFixed(1) : '—'}
          </text>
          <text
            x={CENTER}
            y={CENTER + 18}
            textAnchor="middle"
            dominantBaseline="middle"
            style={{ fontFamily: "'DM Sans', sans-serif", fontWeight: 500, fontSize: '12px', fill: 'var(--text-muted)' }}
          >
            {label}
          </text>
        </g>
      </svg>
    </div>
  );
}
