import { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { RiBuilding2Line, RiBarChartLine, RiHeartLine, RiSearchLine, RiMenuLine, RiCloseLine, RiMapPin2Line } from 'react-icons/ri';
import { getFavoris } from '../../services/api';

const navLinks = [
  { to: '/biens',     label: 'Biens',   icon: <RiBuilding2Line /> },
  { to: '/carte',     label: 'Carte',   icon: <RiMapPin2Line /> },
  { to: '/dashboard', label: 'Marché',  icon: <RiBarChartLine /> },
  { to: '/favoris',   label: 'Favoris', icon: <RiHeartLine />, badge: true },
];

export default function Navbar() {
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [favCount, setFavCount] = useState(0);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    getFavoris().then((res) => setFavCount(res.data?.length ?? 0)).catch(() => {});
  }, [location.pathname]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 10);
    window.addEventListener('scroll', onScroll);
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const navStyle = {
    position: 'sticky',
    top: 0,
    zIndex: 1000,
    height: '64px',
    display: 'flex',
    alignItems: 'center',
    padding: '0 var(--space-lg)',
    backdropFilter: 'blur(16px)',
    WebkitBackdropFilter: 'blur(16px)',
    background: scrolled ? 'rgba(255,255,255,0.92)' : 'rgba(255,255,255,0.8)',
    borderBottom: `1px solid ${scrolled ? 'var(--border)' : 'transparent'}`,
    boxShadow: scrolled ? 'var(--shadow-sm)' : 'none',
    transition: 'var(--transition)',
  };

  const isActive = (to) => location.pathname === to || location.pathname.startsWith(to + '/');

  return (
    <nav style={navStyle}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', maxWidth: '1280px', margin: '0 auto' }}>

        {/* Logo */}
        <Link to="/" style={{ textDecoration: 'none', display: 'flex', alignItems: 'center', gap: 'var(--space-sm)' }}>
          <div style={{ width: '34px', height: '34px', borderRadius: 'var(--radius-sm)', background: 'var(--gradient-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: 'var(--shadow-md)' }}>
            <RiBuilding2Line style={{ color: '#fff', fontSize: '18px' }} />
          </div>
          <span style={{ fontFamily: "'Sora', sans-serif", fontWeight: 800, fontSize: '18px', background: 'var(--gradient-primary)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
            IMMO<span style={{ opacity: 0.5 }}>•</span>AI
          </span>
        </Link>

        {/* Desktop nav */}
        <div className="d-none d-md-flex" style={{ alignItems: 'center', gap: 'var(--space-xs)' }}>
          {navLinks.map(({ to, label, icon, badge }) => (
            <Link
              key={to}
              to={to}
              style={{
                display: 'flex', alignItems: 'center', gap: '6px',
                padding: '8px 14px', borderRadius: 'var(--radius-sm)',
                fontSize: '14px', fontWeight: isActive(to) ? 600 : 500,
                color: isActive(to) ? 'var(--primary)' : 'var(--text-secondary)',
                background: isActive(to) ? 'var(--primary-light)' : 'transparent',
                transition: 'var(--transition)', textDecoration: 'none',
              }}
            >
              {icon}
              {label}
              {badge && favCount > 0 && (
                <span style={{ fontSize: '11px', fontWeight: 700, color: '#fff', background: 'var(--danger)', borderRadius: '100px', padding: '1px 6px', lineHeight: 1.4, minWidth: '18px', textAlign: 'center' }}>
                  {favCount}
                </span>
              )}
            </Link>
          ))}
        </div>

        {/* CTA + hamburger */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-sm)' }}>
          <Link
            to="/biens"
            className="d-none d-md-flex"
            style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '9px 18px', borderRadius: 'var(--radius-sm)', fontSize: '14px', fontWeight: 600, color: '#fff', background: 'var(--gradient-primary)', boxShadow: 'var(--shadow-md)', transition: 'var(--transition)', textDecoration: 'none' }}
          >
            <RiSearchLine />
            Explorer
          </Link>

          <button
            className="d-flex d-md-none"
            onClick={() => setMenuOpen((o) => !o)}
            style={{ border: 'none', background: 'var(--bg-main)', borderRadius: 'var(--radius-sm)', padding: '8px', cursor: 'pointer', color: 'var(--text-primary)', fontSize: '20px', display: 'flex', alignItems: 'center' }}
          >
            {menuOpen ? <RiCloseLine /> : <RiMenuLine />}
          </button>
        </div>
      </div>

      {/* Mobile menu */}
      {menuOpen && (
        <div style={{ position: 'absolute', top: '64px', left: 0, right: 0, background: 'rgba(255,255,255,0.98)', backdropFilter: 'blur(16px)', borderBottom: '1px solid var(--border)', padding: 'var(--space-md)', display: 'flex', flexDirection: 'column', gap: 'var(--space-xs)', boxShadow: 'var(--shadow-lg)', animation: 'fadeInUp 0.2s ease' }}>
          {navLinks.map(({ to, label, icon, badge }) => (
            <Link
              key={to}
              to={to}
              onClick={() => setMenuOpen(false)}
              style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '12px 16px', borderRadius: 'var(--radius-sm)', fontSize: '15px', fontWeight: 600, color: isActive(to) ? 'var(--primary)' : 'var(--text-primary)', background: isActive(to) ? 'var(--primary-light)' : 'transparent', textDecoration: 'none' }}
            >
              {icon} {label}
              {badge && favCount > 0 && (
                <span style={{ fontSize: '11px', fontWeight: 700, color: '#fff', background: 'var(--danger)', borderRadius: '100px', padding: '1px 6px' }}>{favCount}</span>
              )}
            </Link>
          ))}
          <Link to="/biens" onClick={() => setMenuOpen(false)} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', padding: '12px', borderRadius: 'var(--radius-sm)', fontWeight: 600, color: '#fff', background: 'var(--gradient-primary)', textDecoration: 'none', marginTop: 'var(--space-xs)' }}>
            <RiSearchLine /> Explorer les biens
          </Link>
        </div>
      )}
    </nav>
  );
}
