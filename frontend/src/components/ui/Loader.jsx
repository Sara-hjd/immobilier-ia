import { useState, useEffect } from 'react';

const ANALYSE_STEPS = [
  { label: 'Analyse du bien',          icon: '🔍' },
  { label: 'Estimation du prix',        icon: '💰' },
  { label: 'Évaluation rénovation',     icon: '🔨' },
  { label: 'Calcul rentabilité',        icon: '📊' },
  { label: 'Synthèse IA en cours',      icon: '🤖' },
];

const sizeMap = {
  sm: { spinner: '1.5rem', fontSize: '13px' },
  md: { spinner: '2.5rem', fontSize: '14px' },
  lg: { spinner: '3.5rem', fontSize: '16px' },
};

export default function Loader({ text = 'Chargement...', size = 'md', analyse = false }) {
  const [currentStep, setCurrentStep] = useState(0);
  const sizing = sizeMap[size] ?? sizeMap.md;

  useEffect(() => {
    if (!analyse) return;
    const timer = setInterval(() => {
      setCurrentStep((prev) => (prev < ANALYSE_STEPS.length - 1 ? prev + 1 : prev));
    }, 3000);
    return () => clearInterval(timer);
  }, [analyse]);

  if (analyse) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 'var(--space-xl)', padding: 'var(--space-2xl)' }}>
        <div style={{ position: 'relative', width: '80px', height: '80px' }}>
          <div
            style={{
              width: '80px',
              height: '80px',
              borderRadius: '50%',
              background: 'var(--gradient-primary)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: 'var(--shadow-lg)',
              animation: 'float 2s ease-in-out infinite',
              fontSize: '2rem',
            }}
          >
            {ANALYSE_STEPS[currentStep].icon}
          </div>
        </div>

        <div style={{ textAlign: 'center' }}>
          <p style={{ fontSize: '18px', fontWeight: 700, color: 'var(--text-primary)', marginBottom: 'var(--space-xs)' }}>
            Analyse IA en cours
          </p>
          <p style={{ color: 'var(--text-secondary)', fontSize: '14px' }}>
            {ANALYSE_STEPS[currentStep].label}
          </p>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-sm)', width: '100%', maxWidth: '280px' }}>
          {ANALYSE_STEPS.map((step, i) => (
            <div
              key={i}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 'var(--space-sm)',
                padding: '10px 14px',
                borderRadius: 'var(--radius-sm)',
                background: i <= currentStep ? 'var(--primary-light)' : 'var(--bg-main)',
                border: `1px solid ${i <= currentStep ? 'var(--primary)' : 'var(--border)'}`,
                transition: 'var(--transition)',
              }}
            >
              <span style={{ fontSize: '1rem' }}>{step.icon}</span>
              <span
                style={{
                  fontSize: '13px',
                  fontWeight: i <= currentStep ? 600 : 400,
                  color: i <= currentStep ? 'var(--primary)' : 'var(--text-muted)',
                  transition: 'var(--transition)',
                }}
              >
                {step.label}
              </span>
              {i < currentStep && (
                <span style={{ marginLeft: 'auto', color: 'var(--success)', fontWeight: 700 }}>✓</span>
              )}
              {i === currentStep && (
                <span
                  className="spinner-border spinner-border-sm"
                  style={{ marginLeft: 'auto', color: 'var(--primary)', width: '14px', height: '14px', borderWidth: '2px' }}
                />
              )}
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 'var(--space-md)', padding: 'var(--space-xl)' }}>
      <div
        className="spinner-border"
        style={{ width: sizing.spinner, height: sizing.spinner, color: 'var(--primary)', borderWidth: '3px' }}
        role="status"
        aria-hidden="true"
      />
      {text && (
        <p style={{ color: 'var(--text-secondary)', fontSize: sizing.fontSize, margin: 0 }}>
          {text}
        </p>
      )}
    </div>
  );
}
