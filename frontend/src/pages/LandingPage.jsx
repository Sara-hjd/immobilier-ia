import { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  RiBuilding2Line, RiSearchLine, RiBrainLine, RiBarChartLine,
  RiMoneyDollarCircleLine, RiShieldCheckLine, RiArrowRightLine,
  RiMapPinLine, RiStarLine, RiTimeLine,
} from 'react-icons/ri';
import Navbar from '../components/layout/Navbar';
import Footer from '../components/layout/Footer';

const STATS = [
  { value: 5000, suffix: '+', label: 'Biens analysés', icon: <RiBuilding2Line /> },
  { value: 7,    suffix: '',  label: 'Villes marocaines', icon: <RiMapPinLine /> },
  { value: 98,   suffix: '%', label: 'Précision IA', icon: <RiStarLine /> },
  { value: 3,    suffix: 's', label: 'Par analyse',  icon: <RiTimeLine /> },
];

const FEATURES = [
  { icon: <RiBrainLine />, title: 'Analyse multi-agents', desc: 'Pipeline IA à 5 agents spécialisés : analyse, estimation, rénovation, rentabilité et quartier.', color: 'var(--primary)' },
  { icon: <RiMoneyDollarCircleLine />, title: 'Estimation précise', desc: 'Comparaison prix annoncé vs. valeur de marché réelle avec fourchette haute/basse.', color: 'var(--accent)' },
  { icon: <RiBarChartLine />, title: 'Rentabilité locative', desc: '3 scénarios (pessimiste, moyen, optimiste) avec cashflow, rendement brut et TRI.', color: 'var(--success)' },
  { icon: <RiShieldCheckLine />, title: 'Score d\'opportunité', desc: 'Note globale de 0 à 10 et recommandation : Acheter, Négocier, Louer ou Éviter.', color: 'var(--warning)' },
];

function useCountUp(target, duration = 1800, trigger) {
  const [count, setCount] = useState(0);
  useEffect(() => {
    if (!trigger) return;
    let start = 0;
    const step = target / (duration / 16);
    const timer = setInterval(() => {
      start += step;
      if (start >= target) { setCount(target); clearInterval(timer); }
      else setCount(Math.floor(start));
    }, 16);
    return () => clearInterval(timer);
  }, [target, duration, trigger]);
  return count;
}

function StatCard({ value, suffix, label, icon, trigger }) {
  const count = useCountUp(value, 1600, trigger);
  return (
    <div style={{ textAlign: 'center', padding: 'var(--space-lg)' }}>
      <div style={{ width: '48px', height: '48px', borderRadius: 'var(--radius-sm)', background: 'var(--primary-light)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--primary)', fontSize: '22px', margin: '0 auto var(--space-sm)' }}>
        {icon}
      </div>
      <div style={{ fontFamily: "'Sora', sans-serif", fontWeight: 900, fontSize: '36px', color: 'var(--text-primary)', lineHeight: 1 }}>
        {count.toLocaleString('fr-MA')}{suffix}
      </div>
      <div style={{ fontSize: '14px', color: 'var(--text-secondary)', marginTop: '4px' }}>{label}</div>
    </div>
  );
}

export default function LandingPage() {
  const [statsVisible, setStatsVisible] = useState(false);
  const statsRef = useRef(null);

  useEffect(() => {
    const observer = new IntersectionObserver(([e]) => { if (e.isIntersecting) setStatsVisible(true); }, { threshold: 0.3 });
    if (statsRef.current) observer.observe(statsRef.current);
    return () => observer.disconnect();
  }, []);

  return (
    <div style={{ background: 'var(--bg-main)' }}>
      <Navbar />

      {/* ── Hero ─────────────────────────────────────────────────── */}
      <section style={{ background: 'var(--gradient-hero)', minHeight: '88vh', display: 'flex', alignItems: 'center', position: 'relative', overflow: 'hidden', padding: 'var(--space-2xl) var(--space-lg)' }}>
        <div style={{ position: 'absolute', width: '700px', height: '700px', borderRadius: '50%', background: 'var(--primary)', opacity: 0.06, top: '-200px', right: '-150px', animation: 'float 6s ease-in-out infinite' }} />
        <div style={{ position: 'absolute', width: '400px', height: '400px', borderRadius: '50%', background: 'var(--accent)', opacity: 0.05, bottom: '-100px', left: '-100px' }} />

        <div style={{ maxWidth: '1280px', margin: '0 auto', width: '100%', position: 'relative', zIndex: 1 }}>
          <div style={{ maxWidth: '700px', animation: 'fadeInUp 0.6s ease' }}>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', padding: '6px 14px', borderRadius: '100px', background: 'var(--primary-light)', border: '1px solid rgba(13,110,253,0.3)', marginBottom: 'var(--space-lg)' }}>
              <RiBrainLine style={{ color: 'var(--primary)', fontSize: '14px' }} />
              <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--primary)' }}>Propulsé par Groq · LLaMA 3.3-70B</span>
            </div>

            <h1 style={{ fontFamily: "'Sora', sans-serif", fontWeight: 900, fontSize: 'clamp(36px, 6vw, 68px)', color: '#ffffff', lineHeight: 1.1, marginBottom: 'var(--space-lg)', letterSpacing: '-1px' }}>
              L'immobilier marocain,{' '}
              <span style={{ background: 'var(--gradient-primary)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
                analysé par l'IA
              </span>
            </h1>

            <p style={{ fontSize: '18px', color: '#94a3b8', lineHeight: 1.7, marginBottom: 'var(--space-xl)', maxWidth: '540px' }}>
              Analysez n'importe quel bien en secondes : estimation de valeur, potentiel de rénovation, rendement locatif et score d'opportunité.
            </p>

            <div style={{ display: 'flex', gap: 'var(--space-md)', flexWrap: 'wrap' }}>
              <Link to="/biens" style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', padding: '14px 28px', borderRadius: 'var(--radius-sm)', background: 'var(--gradient-primary)', color: '#fff', fontWeight: 700, fontSize: '16px', textDecoration: 'none', boxShadow: 'var(--shadow-lg)', transition: 'var(--transition)' }}>
                <RiSearchLine /> Explorer les biens <RiArrowRightLine />
              </Link>
              <Link to="/dashboard" style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', padding: '14px 28px', borderRadius: 'var(--radius-sm)', background: 'rgba(255,255,255,0.08)', color: '#e2e8f0', fontWeight: 600, fontSize: '16px', textDecoration: 'none', border: '1px solid rgba(255,255,255,0.15)', transition: 'var(--transition)' }}>
                <RiBarChartLine /> Voir le marché
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ── Stats ─────────────────────────────────────────────────── */}
      <section ref={statsRef} style={{ background: 'var(--bg-card)', borderTop: '1px solid var(--border)', borderBottom: '1px solid var(--border)' }}>
        <div style={{ maxWidth: '1280px', margin: '0 auto' }}>
          <div className="row g-0">
            {STATS.map((s, i) => (
              <div key={i} className="col-6 col-md-3" style={{ borderRight: i < STATS.length - 1 ? '1px solid var(--border)' : 'none' }}>
                <StatCard {...s} trigger={statsVisible} />
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Features ──────────────────────────────────────────────── */}
      <section style={{ padding: 'var(--space-2xl) var(--space-lg)' }}>
        <div style={{ maxWidth: '1280px', margin: '0 auto' }}>
          <div style={{ textAlign: 'center', marginBottom: 'var(--space-2xl)' }}>
            <h2 style={{ fontFamily: "'Sora', sans-serif", fontSize: 'clamp(24px, 4vw, 40px)', fontWeight: 800, color: 'var(--text-primary)', marginBottom: 'var(--space-sm)' }}>
              Une analyse complète en quelques secondes
            </h2>
            <p style={{ color: 'var(--text-secondary)', fontSize: '16px', maxWidth: '480px', margin: '0 auto' }}>
              Notre pipeline multi-agents examine chaque dimension de l'opportunité immobilière.
            </p>
          </div>

          <div className="row g-4">
            {FEATURES.map((f, i) => (
              <div key={i} className="col-12 col-sm-6 col-lg-3">
                <div style={{ background: 'var(--bg-card)', borderRadius: 'var(--radius)', border: '1px solid var(--border)', padding: 'var(--space-lg)', boxShadow: 'var(--shadow-sm)', height: '100%', transition: 'var(--transition)' }}
                  onMouseEnter={(e) => { e.currentTarget.style.boxShadow = 'var(--shadow-hover)'; e.currentTarget.style.transform = 'translateY(-4px)'; }}
                  onMouseLeave={(e) => { e.currentTarget.style.boxShadow = 'var(--shadow-sm)'; e.currentTarget.style.transform = 'none'; }}
                >
                  <div style={{ width: '48px', height: '48px', borderRadius: 'var(--radius-sm)', background: `${f.color}18`, display: 'flex', alignItems: 'center', justifyContent: 'center', color: f.color, fontSize: '22px', marginBottom: 'var(--space-md)' }}>
                    {f.icon}
                  </div>
                  <h3 style={{ fontFamily: "'Sora', sans-serif", fontSize: '16px', fontWeight: 700, color: 'var(--text-primary)', marginBottom: 'var(--space-sm)' }}>{f.title}</h3>
                  <p style={{ fontSize: '14px', color: 'var(--text-secondary)', lineHeight: 1.6, margin: 0 }}>{f.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── CTA Banner ────────────────────────────────────────────── */}
      <section style={{ padding: 'var(--space-2xl) var(--space-lg)', background: 'var(--bg-card)', borderTop: '1px solid var(--border)' }}>
        <div style={{ maxWidth: '700px', margin: '0 auto', textAlign: 'center' }}>
          <div style={{ width: '64px', height: '64px', borderRadius: 'var(--radius)', background: 'var(--gradient-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontSize: '28px', margin: '0 auto var(--space-lg)', boxShadow: 'var(--shadow-lg)' }}>
            <RiBrainLine />
          </div>
          <h2 style={{ fontFamily: "'Sora', sans-serif", fontSize: 'clamp(22px, 4vw, 34px)', fontWeight: 800, color: 'var(--text-primary)', marginBottom: 'var(--space-sm)' }}>
            Prêt à analyser votre prochain investissement ?
          </h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: '16px', marginBottom: 'var(--space-xl)' }}>
            Accédez à des milliers de biens marocains analysés par IA, gratuitement.
          </p>
          <Link to="/biens" style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', padding: '14px 32px', borderRadius: 'var(--radius-sm)', background: 'var(--gradient-primary)', color: '#fff', fontWeight: 700, fontSize: '16px', textDecoration: 'none', boxShadow: 'var(--shadow-lg)' }}>
            <RiSearchLine /> Commencer maintenant <RiArrowRightLine />
          </Link>
        </div>
      </section>

      <Footer />
    </div>
  );
}
