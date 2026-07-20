import { Link } from 'react-router-dom';
import { RiBuilding2Line, RiGithubLine, RiBrainLine, RiShieldCheckLine } from 'react-icons/ri';

export default function Footer() {
  const year = new Date().getFullYear();

  return (
    <footer style={{ background: 'var(--bg-dark)', color: 'var(--text-muted)', padding: 'var(--space-2xl) var(--space-lg) var(--space-xl)' }}>
      <div style={{ maxWidth: '1280px', margin: '0 auto' }}>

        {/* Top: 2 columns */}
        <div className="row g-4" style={{ marginBottom: 'var(--space-xl)' }}>

          {/* Col 1 — Brand */}
          <div className="col-12 col-md-5">
            <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-sm)', marginBottom: 'var(--space-md)' }}>
              <div style={{ width: '36px', height: '36px', borderRadius: 'var(--radius-sm)', background: 'var(--gradient-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <RiBuilding2Line style={{ color: '#fff', fontSize: '18px' }} />
              </div>
              <span style={{ fontFamily: "'Sora', sans-serif", fontWeight: 800, fontSize: '20px', background: 'var(--gradient-primary)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
                IMMO•AI
              </span>
            </div>
            <p style={{ fontSize: '14px', lineHeight: 1.7, maxWidth: '320px', color: '#94a3b8' }}>
              Plateforme d'analyse immobilière intelligente pour le marché marocain, propulsée par l'IA.
            </p>
            <div style={{ display: 'flex', gap: 'var(--space-sm)', marginTop: 'var(--space-md)', flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: '#64748b', background: 'rgba(255,255,255,0.05)', padding: '6px 10px', borderRadius: 'var(--radius-sm)' }}>
                <RiBrainLine style={{ color: 'var(--primary)' }} />
                Groq · LLaMA 3.3
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: '#64748b', background: 'rgba(255,255,255,0.05)', padding: '6px 10px', borderRadius: 'var(--radius-sm)' }}>
                <RiShieldCheckLine style={{ color: 'var(--success)' }} />
                Données Mubawab
              </div>
            </div>
          </div>

          {/* Col 2 — Navigation */}
          <div className="col-6 col-md-3">
            <p style={{ fontFamily: "'Sora', sans-serif", fontWeight: 700, fontSize: '13px', color: '#e2e8f0', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 'var(--space-md)' }}>
              Navigation
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-sm)' }}>
              {[
                { to: '/',          label: 'Accueil' },
                { to: '/biens',     label: 'Biens immobiliers' },
                { to: '/dashboard', label: 'Tableau de bord' },
                { to: '/favoris',   label: 'Mes favoris' },
              ].map(({ to, label }) => (
                <Link
                  key={to}
                  to={to}
                  style={{ fontSize: '14px', color: '#64748b', textDecoration: 'none', transition: 'var(--transition-fast)' }}
                  onMouseEnter={(e) => (e.target.style.color = '#e2e8f0')}
                  onMouseLeave={(e) => (e.target.style.color = '#64748b')}
                >
                  {label}
                </Link>
              ))}
            </div>
          </div>

          {/* Col 3 — Tech */}
          <div className="col-6 col-md-4">
            <p style={{ fontFamily: "'Sora', sans-serif", fontWeight: 700, fontSize: '13px', color: '#e2e8f0', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 'var(--space-md)' }}>
              Stack technique
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
              {['FastAPI', 'PostgreSQL', 'React 19', 'Groq AI', 'Recharts', 'Mubawab'].map((tech) => (
                <span
                  key={tech}
                  style={{ fontSize: '12px', color: '#64748b', background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.08)', padding: '4px 8px', borderRadius: 'var(--radius-sm)' }}
                >
                  {tech}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Divider */}
        <div style={{ borderTop: '1px solid rgba(255,255,255,0.08)', paddingTop: 'var(--space-lg)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 'var(--space-sm)' }}>
          <p style={{ fontSize: '13px', color: '#475569', margin: 0 }}>
            © {year} IMMO•AI — Analyse immobilière intelligente pour le Maroc
          </p>
          <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-sm)' }}>
            <span style={{ fontSize: '12px', color: '#334155' }}>Données scrappées depuis</span>
            <span style={{ fontSize: '12px', fontWeight: 700, color: '#64748b' }}>Mubawab.ma</span>
            <RiGithubLine style={{ color: '#475569', fontSize: '16px' }} />
          </div>
        </div>
      </div>
    </footer>
  );
}
