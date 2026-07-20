import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { RiHeartLine, RiHeartFill, RiMapPinLine, RiRulerLine, RiHome4Line, RiEqualizerLine } from 'react-icons/ri';
import Badge from '../ui/Badge';
import { formatPrice, getScoreColor, getScoreLabel } from '../../utils/formatters';

const FALLBACK_IMG = 'https://placehold.co/400x260/e2e8f0/94a3b8?text=Pas+de+photo';

const TYPE_BADGE = {
  vente:    { type: 'primary', label: 'Vente' },
  location: { type: 'accent',  label: 'Location' },
};

export default function BienCard({ bien, analyse = null, isFavori = false, onToggleFavori, isSelected = false, onToggleCompare }) {
  const navigate = useNavigate();
  const [imgError, setImgError] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [favHover, setFavHover] = useState(false);

  const score = analyse?.score_global ?? null;
  const txConfig = TYPE_BADGE[bien.type_transaction] ?? TYPE_BADGE.vente;

  const handleCompare = (e) => {
    e.preventDefault();
    e.stopPropagation();
    onToggleCompare?.(bien.id);
  };

  const cardStyle = {
    background: 'var(--bg-card)',
    borderRadius: 'var(--radius)',
    border: isSelected ? '2px solid var(--primary)' : '1px solid var(--border)',
    boxShadow: isSelected ? '0 0 0 3px var(--primary-light)' : hovered ? 'var(--shadow-hover)' : 'var(--shadow-md)',
    transform: hovered ? 'translateY(-4px)' : 'translateY(0)',
    transition: 'var(--transition)',
    cursor: 'pointer',
    overflow: 'hidden',
    display: 'flex',
    flexDirection: 'column',
  };

  const handleClick = (e) => {
    if (e.defaultPrevented) return;
    navigate(`/biens/${bien.id}`);
  };

  const handleFavori = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (onToggleFavori) onToggleFavori(bien.id, isFavori);
  };

  return (
    <div
      style={cardStyle}
      onClick={handleClick}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      {/* Image */}
      <div style={{ position: 'relative', height: '200px', overflow: 'hidden', flexShrink: 0 }}>
        <img
          src={imgError || !bien.photo_principale ? FALLBACK_IMG : bien.photo_principale}
          alt={bien.titre}
          onError={() => setImgError(true)}
          style={{ width: '100%', height: '100%', objectFit: 'cover', transition: 'transform 0.4s ease', transform: hovered ? 'scale(1.04)' : 'scale(1)' }}
        />

        {/* Overlay badges */}
        <div style={{ position: 'absolute', top: '10px', left: '10px', display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
          <Badge type={txConfig.type} size="sm">{txConfig.label}</Badge>
          {bien.type_bien && (
            <Badge type="muted" size="sm" style={{ background: 'rgba(15,23,42,0.7)', color: '#e2e8f0', backdropFilter: 'blur(4px)' }}>
              {bien.type_bien}
            </Badge>
          )}
        </div>

        {/* Score badge */}
        {score !== null && (
          <div style={{ position: 'absolute', top: '10px', right: '50px', background: 'rgba(15,23,42,0.85)', backdropFilter: 'blur(4px)', borderRadius: 'var(--radius-sm)', padding: '4px 8px', display: 'flex', alignItems: 'center', gap: '4px' }}>
            <span style={{ fontSize: '11px', fontWeight: 800, color: getScoreColor(score) }}>{score.toFixed(1)}</span>
            <span style={{ fontSize: '10px', color: '#94a3b8' }}>/ 10</span>
          </div>
        )}

        {/* Favori button */}
        <button
          onClick={handleFavori}
          onMouseEnter={() => setFavHover(true)}
          onMouseLeave={() => setFavHover(false)}
          style={{ position: 'absolute', top: '10px', right: '10px', width: '34px', height: '34px', borderRadius: '50%', border: 'none', background: favHover || isFavori ? 'var(--danger)' : 'rgba(255,255,255,0.9)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', transition: 'var(--transition)', boxShadow: 'var(--shadow-sm)', backdropFilter: 'blur(4px)' }}
          title={isFavori ? 'Retirer des favoris' : 'Ajouter aux favoris'}
        >
          {isFavori
            ? <RiHeartFill style={{ color: '#fff', fontSize: '16px' }} />
            : <RiHeartLine style={{ color: favHover ? '#fff' : 'var(--danger)', fontSize: '16px' }} />
          }
        </button>
      </div>

      {/* Body */}
      <div style={{ padding: 'var(--space-md)', display: 'flex', flexDirection: 'column', gap: 'var(--space-sm)', flex: 1 }}>
        {/* Title */}
        <h3 style={{ fontFamily: "'Sora', sans-serif", fontSize: '14px', fontWeight: 700, color: 'var(--text-primary)', margin: 0, overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>
          {bien.titre}
        </h3>

        {/* Location */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '4px', color: 'var(--text-muted)', fontSize: '13px' }}>
          <RiMapPinLine style={{ flexShrink: 0 }} />
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{bien.ville}</span>
        </div>

        {/* Stats row */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-md)', fontSize: '13px', color: 'var(--text-secondary)' }}>
          {bien.surface && (
            <span style={{ display: 'flex', alignItems: 'center', gap: '3px' }}>
              <RiRulerLine /> {bien.surface} m²
            </span>
          )}
          {bien.nb_pieces && (
            <span style={{ display: 'flex', alignItems: 'center', gap: '3px' }}>
              <RiHome4Line /> {bien.nb_pieces} p.
            </span>
          )}
          {bien.prix_m2 && (
            <span style={{ color: 'var(--text-muted)' }}>{Math.round(bien.prix_m2).toLocaleString('fr-MA')} MAD/m²</span>
          )}
        </div>

        {/* Price */}
        <div style={{ marginTop: 'auto', paddingTop: 'var(--space-sm)', borderTop: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span style={{ fontFamily: "'Sora', sans-serif", fontWeight: 800, fontSize: '16px', color: 'var(--text-primary)' }}>
            {formatPrice(bien.prix)}
            {bien.type_transaction === 'location' && <span style={{ fontSize: '12px', fontWeight: 500, color: 'var(--text-muted)' }}> /mois</span>}
          </span>
          {score !== null && (
            <span style={{ fontSize: '12px', fontWeight: 600, color: getScoreColor(score) }}>
              {getScoreLabel(score)}
            </span>
          )}
        </div>

        {/* Compare button */}
        {onToggleCompare && (
          <button
            onClick={handleCompare}
            style={{
              marginTop: '8px', width: '100%',
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px',
              padding: '7px 10px', borderRadius: 'var(--radius-sm)',
              border: `1px solid ${isSelected ? 'var(--primary)' : 'var(--border)'}`,
              background: isSelected ? 'var(--primary)' : 'transparent',
              color: isSelected ? '#fff' : 'var(--text-muted)',
              fontSize: '12px', fontWeight: 600, cursor: 'pointer',
              transition: 'var(--transition-fast)',
            }}
          >
            <RiEqualizerLine style={{ fontSize: '13px' }} />
            {isSelected ? 'Sélectionné ✓' : '+ Comparer'}
          </button>
        )}
      </div>
    </div>
  );
}
