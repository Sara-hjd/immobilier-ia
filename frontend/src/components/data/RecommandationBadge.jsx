import {
  RiThumbUpLine,
  RiHandCoinLine,
  RiThumbDownLine,
  RiHome4Line,
  RiQuestionLine,
} from 'react-icons/ri';
import { getRecommandationConfig } from '../../utils/formatters';

const iconMap = {
  RiThumbUpLine:  <RiThumbUpLine />,
  RiHandCoinLine: <RiHandCoinLine />,
  RiThumbDownLine:<RiThumbDownLine />,
  RiHome4Line:    <RiHome4Line />,
  RiQuestionLine: <RiQuestionLine />,
};

export default function RecommandationBadge({ recommandation, size = 'md' }) {
  const config = getRecommandationConfig(recommandation);
  const icon = iconMap[config.icon] ?? iconMap.RiQuestionLine;

  const sizes = {
    sm: { padding: '6px 14px',  fontSize: '13px', iconSize: '16px', gap: '6px'  },
    md: { padding: '10px 20px', fontSize: '15px', iconSize: '20px', gap: '8px'  },
    lg: { padding: '14px 28px', fontSize: '18px', iconSize: '24px', gap: '10px' },
  };
  const s = sizes[size] ?? sizes.md;

  return (
    <div
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: s.gap,
        padding: s.padding,
        borderRadius: 'var(--radius)',
        background: config.bg,
        border: `2px solid ${config.color}`,
        color: config.color,
        fontFamily: "'Sora', sans-serif",
        fontWeight: 700,
        fontSize: s.fontSize,
        letterSpacing: '0.01em',
      }}
    >
      <span style={{ fontSize: s.iconSize, display: 'flex', alignItems: 'center' }}>
        {icon}
      </span>
      {config.label}
    </div>
  );
}
