import { useState } from 'react';
import { RiArrowLeftSLine, RiArrowRightSLine, RiImageLine } from 'react-icons/ri';

const FALLBACK_IMG = 'https://placehold.co/800x480/e2e8f0/94a3b8?text=Aucune+photo';

export default function BienCarousel({ photos = [], titre = '' }) {
  const [current, setCurrent] = useState(0);
  const [imgErrors, setImgErrors] = useState({});

  const list = photos?.length ? photos : null;

  if (!list) {
    return (
      <div style={{ borderRadius: 'var(--radius)', overflow: 'hidden', background: 'var(--bg-main)', border: '1px solid var(--border)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '360px', gap: 'var(--space-md)', color: 'var(--text-muted)' }}>
        <RiImageLine style={{ fontSize: '48px', opacity: 0.4 }} />
        <span style={{ fontSize: '14px' }}>Aucune photo disponible</span>
      </div>
    );
  }

  const prev = (e) => { e.stopPropagation(); setCurrent((c) => (c - 1 + list.length) % list.length); };
  const next = (e) => { e.stopPropagation(); setCurrent((c) => (c + 1) % list.length); };

  const arrowStyle = (side) => ({
    position: 'absolute',
    top: '50%',
    [side]: '12px',
    transform: 'translateY(-50%)',
    width: '40px',
    height: '40px',
    borderRadius: '50%',
    border: 'none',
    background: 'rgba(255,255,255,0.92)',
    backdropFilter: 'blur(8px)',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: '22px',
    color: 'var(--text-primary)',
    boxShadow: 'var(--shadow-md)',
    transition: 'var(--transition)',
    zIndex: 2,
  });

  const src = imgErrors[current] ? FALLBACK_IMG : (list[current] || FALLBACK_IMG);

  return (
    <div style={{ borderRadius: 'var(--radius)', overflow: 'hidden', position: 'relative', background: 'var(--bg-dark)', userSelect: 'none' }}>
      {/* Main image */}
      <div style={{ height: '360px', overflow: 'hidden' }}>
        <img
          key={current}
          src={src}
          alt={`${titre} — photo ${current + 1}`}
          onError={() => setImgErrors((e) => ({ ...e, [current]: true }))}
          style={{ width: '100%', height: '100%', objectFit: 'cover', animation: 'fadeInUp 0.25s ease' }}
        />
      </div>

      {/* Counter overlay */}
      <div style={{ position: 'absolute', bottom: '50px', right: '12px', background: 'rgba(0,0,0,0.6)', color: '#fff', fontSize: '12px', fontWeight: 600, padding: '4px 10px', borderRadius: '100px', backdropFilter: 'blur(4px)' }}>
        {current + 1} / {list.length}
      </div>

      {/* Arrows */}
      {list.length > 1 && (
        <>
          <button style={arrowStyle('left')} onClick={prev} aria-label="Photo précédente">
            <RiArrowLeftSLine />
          </button>
          <button style={arrowStyle('right')} onClick={next} aria-label="Photo suivante">
            <RiArrowRightSLine />
          </button>
        </>
      )}

      {/* Dots */}
      {list.length > 1 && (
        <div style={{ position: 'absolute', bottom: '14px', left: '50%', transform: 'translateX(-50%)', display: 'flex', gap: '6px', zIndex: 2 }}>
          {list.map((_, i) => (
            <button
              key={i}
              onClick={(e) => { e.stopPropagation(); setCurrent(i); }}
              style={{ width: i === current ? '20px' : '8px', height: '8px', borderRadius: '100px', border: 'none', background: i === current ? '#fff' : 'rgba(255,255,255,0.4)', cursor: 'pointer', padding: 0, transition: 'var(--transition)' }}
              aria-label={`Photo ${i + 1}`}
            />
          ))}
        </div>
      )}
    </div>
  );
}
