import { Link } from 'react-router-dom';
import { RiHome4Line, RiBuilding2Line, RiSearchLine } from 'react-icons/ri';

export default function NotFoundPage() {
  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg-dark)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: 'var(--space-xl)', textAlign: 'center', position: 'relative', overflow: 'hidden' }}>

      {/* Background decoration */}
      <div style={{ position: 'absolute', inset: 0, background: 'var(--gradient-hero)', opacity: 0.6, pointerEvents: 'none' }} />
      <div style={{ position: 'absolute', width: '600px', height: '600px', borderRadius: '50%', background: 'var(--primary)', opacity: 0.04, top: '-200px', right: '-200px', pointerEvents: 'none' }} />

      <div style={{ position: 'relative', zIndex: 1, maxWidth: '520px', animation: 'fadeInUp 0.5s ease' }}>
        {/* Logo */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px', marginBottom: 'var(--space-2xl)' }}>
          <div style={{ width: '40px', height: '40px', borderRadius: 'var(--radius-sm)', background: 'var(--gradient-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <RiBuilding2Line style={{ color: '#fff', fontSize: '20px' }} />
          </div>
          <span style={{ fontFamily: "'Sora', sans-serif", fontWeight: 800, fontSize: '22px', background: 'var(--gradient-primary)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>IMMO•AI</span>
        </div>

        {/* 404 */}
        <div style={{ fontFamily: "'Sora', sans-serif", fontWeight: 900, fontSize: 'clamp(80px, 20vw, 140px)', lineHeight: 1, background: 'var(--gradient-primary)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', marginBottom: 'var(--space-md)', letterSpacing: '-4px' }}>
          404
        </div>

        <h1 style={{ fontFamily: "'Sora', sans-serif", fontSize: '24px', fontWeight: 700, color: '#e2e8f0', marginBottom: 'var(--space-sm)' }}>
          Page introuvable
        </h1>
        <p style={{ color: '#64748b', fontSize: '15px', lineHeight: 1.7, marginBottom: 'var(--space-xl)' }}>
          Cette adresse ne correspond à aucun bien dans notre base. Elle a peut-être été retirée ou déplacée.
        </p>

        {/* CTAs */}
        <div style={{ display: 'flex', gap: 'var(--space-md)', justifyContent: 'center', flexWrap: 'wrap' }}>
          <Link
            to="/"
            style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', padding: '12px 24px', borderRadius: 'var(--radius-sm)', background: 'var(--gradient-primary)', color: '#fff', fontWeight: 700, fontSize: '15px', textDecoration: 'none', boxShadow: 'var(--shadow-lg)', transition: 'var(--transition)' }}
          >
            <RiHome4Line /> Retour à l'accueil
          </Link>
          <Link
            to="/biens"
            style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', padding: '12px 24px', borderRadius: 'var(--radius-sm)', background: 'rgba(255,255,255,0.08)', color: '#e2e8f0', fontWeight: 600, fontSize: '15px', textDecoration: 'none', border: '1px solid rgba(255,255,255,0.12)', transition: 'var(--transition)' }}
          >
            <RiSearchLine /> Explorer les biens
          </Link>
        </div>
      </div>
    </div>
  );
}
