// ── Prix ───────────────────────────────────────────────
export function formatPrice(value) {
  if (value === null || value === undefined) return '—';
  return new Intl.NumberFormat('fr-MA', {
    style: 'currency',
    currency: 'MAD',
    maximumFractionDigits: 0,
  }).format(value);
}

// ── Pourcentage ────────────────────────────────────────
export function formatPct(value) {
  if (value === null || value === undefined) return '—';
  const sign = value > 0 ? '+' : '';
  return `${sign}${value.toFixed(1)}%`;
}

// ── Score 0–10 ─────────────────────────────────────────
export function getScoreColor(score) {
  if (score === null || score === undefined) return 'var(--text-muted)';
  if (score >= 8) return 'var(--success)';
  if (score >= 6) return 'var(--primary)';
  if (score >= 4) return 'var(--warning)';
  return 'var(--danger)';
}

export function getScoreLabel(score) {
  if (score === null || score === undefined) return 'Non évalué';
  if (score >= 9) return 'Excellent';
  if (score >= 7) return 'Très bon';
  if (score >= 5) return 'Bon';
  if (score >= 3) return 'Moyen';
  return 'Faible';
}

// ── Recommandation ─────────────────────────────────────
export function getRecommandationConfig(recommandation) {
  const configs = {
    acheter: {
      label: 'Acheter',
      color: 'var(--success)',
      bg: 'var(--success-light)',
      icon: 'RiThumbUpLine',
    },
    négocier: {
      label: 'Négocier',
      color: 'var(--warning)',
      bg: 'var(--warning-light)',
      icon: 'RiHandCoinLine',
    },
    éviter: {
      label: 'Éviter',
      color: 'var(--danger)',
      bg: 'var(--danger-light)',
      icon: 'RiThumbDownLine',
    },
    louer: {
      label: 'Louer',
      color: 'var(--primary)',
      bg: 'var(--primary-light)',
      icon: 'RiHome4Line',
    },
  };
  return configs[recommandation] ?? {
    label: recommandation ?? 'Inconnu',
    color: 'var(--text-muted)',
    bg: 'var(--bg-main)',
    icon: 'RiQuestionLine',
  };
}

// ── Verdict estimation ─────────────────────────────────
export function getVerdictConfig(verdict) {
  const configs = {
    sous_evalue: {
      label: 'Sous-évalué',
      color: 'var(--success)',
      bg: 'var(--success-light)',
    },
    sur_evalue: {
      label: 'Sur-évalué',
      color: 'var(--danger)',
      bg: 'var(--danger-light)',
    },
    juste_prix: {
      label: 'Juste prix',
      color: 'var(--primary)',
      bg: 'var(--primary-light)',
    },
    bonne_affaire: {
      label: 'Bonne affaire',
      color: 'var(--success)',
      bg: 'var(--success-light)',
    },
  };
  return configs[verdict] ?? {
    label: verdict ?? 'Inconnu',
    color: 'var(--text-muted)',
    bg: 'var(--bg-main)',
  };
}
