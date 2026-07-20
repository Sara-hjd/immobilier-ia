import { jsPDF } from 'jspdf';

// ── Palette ───────────────────────────────────────────────────────────────────
const C = {
  primary:   [67,  97,  238],
  primary2:  [99,  122, 241],
  dark:      [15,  23,  42],
  secondary: [71,  85,  105],
  muted:     [148, 163, 184],
  border:    [226, 232, 240],
  success:   [22,  163, 74],
  successL:  [220, 252, 231],
  danger:    [220, 38,  38],
  dangerL:   [254, 226, 226],
  warning:   [202, 138, 4],
  warningL:  [254, 243, 199],
  info:      [2,   132, 199],
  infoL:     [224, 242, 254],
  light:     [248, 250, 252],
  light2:    [241, 245, 249],
  white:     [255, 255, 255],
};

// ── Helpers ───────────────────────────────────────────────────────────────────
const fmt  = (n, s='') => n == null ? '—' : `${Number(n).toLocaleString('fr-MA')}${s}`;
const fmtP = n => n == null ? '—' : `${n > 0 ? '+' : ''}${n.toFixed(1)} %`;
const sc   = s  => s == null ? C.muted : s >= 7.5 ? C.success : s >= 5 ? C.warning : C.danger;
const scL  = s  => s == null ? C.light : s >= 7.5 ? C.successL : s >= 5 ? C.warningL : C.dangerL;

async function imgToBase64(url) {
  if (!url) return null;

  const blobToCanvas = (blob) => new Promise(resolve => {
    const blobUrl = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      try {
        const MAX = 780;
        const scale = Math.min(1, MAX / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
        const c = document.createElement('canvas');
        c.width  = Math.round((img.naturalWidth  || 400) * scale);
        c.height = Math.round((img.naturalHeight || 300) * scale);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(blobUrl);
        resolve(c.toDataURL('image/jpeg', 0.82));
      } catch { URL.revokeObjectURL(blobUrl); resolve(null); }
    };
    img.onerror = () => { URL.revokeObjectURL(blobUrl); resolve(null); };
    img.src = blobUrl;   // blob URL = même origine → canvas non teinté
  });

  // Tentative 1 : fetch normal (fonctionne si le CDN autorise CORS sur GET)
  try {
    const r = await fetch(url);
    const b = await r.blob();
    if (b.size > 0) {
      const data = await blobToCanvas(b);
      if (data) return data;
    }
  } catch { /* CORS ou réseau */ }

  // Tentative 2 : Image directe avec crossOrigin (si le serveur envoie ACAO)
  return new Promise(resolve => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const MAX = 780;
        const scale = Math.min(1, MAX / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
        const c = document.createElement('canvas');
        c.width  = Math.round((img.naturalWidth  || 400) * scale);
        c.height = Math.round((img.naturalHeight || 300) * scale);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        resolve(c.toDataURL('image/jpeg', 0.82));
      } catch { resolve(null); }
    };
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

function newPage(doc) {
  doc.addPage();
  doc.setFillColor(...C.primary);  doc.rect(0, 0, 210, 6, 'F');
  doc.setFont('helvetica', 'bold'); doc.setFontSize(6); doc.setTextColor(...C.white);
  doc.text('IMMO-AI', 3, 4.5);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(6); doc.setTextColor(180, 200, 255);
  doc.text('Rapport de bien immobilier', 207, 4.5, { align: 'right' });
  return 14;
}

// Saut de page automatique si pas assez de place
function checkY(doc, y, needed = 30) {
  return (y + needed > 275) ? newPage(doc) : y;
}

// ── Primitives ────────────────────────────────────────────────────────────────
function secTitle(doc, y, text, color = C.primary, W = 210, M = 14) {
  doc.setFillColor(...color);
  doc.roundedRect(M, y, W - 2 * M, 8, 1, 1, 'F');
  doc.setFont('helvetica', 'bold'); doc.setFontSize(9); doc.setTextColor(...C.white);
  doc.text(text.toUpperCase(), M + 4, y + 5.5);
  return y + 12;
}

// Header numéroté pour chaque agent IA
function agentHdr(doc, y, num, title, desc = '', W = 210, M = 14) {
  const palette  = [C.primary, C.success, C.warning, C.info];
  const lightPal = [[238,242,255], C.successL, C.warningL, C.infoL];
  const col  = palette [(num - 1) % palette.length];
  const bgL  = lightPal[(num - 1) % lightPal.length];
  doc.setFillColor(...bgL);  doc.roundedRect(M, y, W - 2*M, 13, 2, 2, 'F');
  doc.setFillColor(...col);  doc.roundedRect(M, y, 3, 13, 1, 1, 'F');
  doc.setFillColor(...col);  doc.circle(M + 11, y + 6.5, 5.5, 'F');
  doc.setFont('helvetica', 'bold'); doc.setFontSize(8); doc.setTextColor(...C.white);
  doc.text(`${num}`, M + 11, y + 8, { align: 'center' });
  doc.setFont('helvetica', 'bold'); doc.setFontSize(10); doc.setTextColor(...col);
  doc.text(title, M + 20, y + 6);
  if (desc) {
    doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor(...C.secondary);
    doc.text(desc, M + 20, y + 11);
  }
  return y + 17;
}

function kpi(doc, x, y, w, h, label, value, bg = C.light2, fg = C.dark) {
  doc.setFillColor(...bg); doc.setDrawColor(...C.border);
  doc.roundedRect(x, y, w, h, 2, 2, 'FD');
  doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor(...C.muted);
  doc.text(String(label).toUpperCase(), x + w / 2, y + 5.5, { align: 'center' });
  doc.setFont('helvetica', 'bold'); doc.setFontSize(10.5); doc.setTextColor(...fg);
  const lines = doc.splitTextToSize(String(value), w - 4);
  doc.text(lines[0], x + w / 2, y + 13, { align: 'center' });
}

// Tableau avec header sombre + lignes alternées + séparateurs
function dataTable(doc, y, headers, rows, colWidths, M = 14) {
  const totalW = colWidths.reduce((a, b) => a + b, 0);
  const rowH = 8;
  // Header
  doc.setFillColor(...C.dark); doc.rect(M, y, totalW, rowH, 'F');
  let x = M;
  headers.forEach((h, i) => {
    doc.setFont('helvetica', 'bold'); doc.setFontSize(8); doc.setTextColor(...C.white);
    doc.text(String(h), x + 3, y + 5.5);
    if (i < headers.length - 1) {
      doc.setDrawColor(80, 95, 130); doc.setLineWidth(0.3);
      doc.line(x + colWidths[i], y, x + colWidths[i], y + rowH);
    }
    x += colWidths[i];
  });
  y += rowH;
  // Rows
  rows.forEach((rowCells, ri) => {
    doc.setFillColor(...(ri % 2 === 0 ? C.white : C.light2));
    doc.rect(M, y, totalW, rowH, 'F');
    doc.setDrawColor(...C.border); doc.setLineWidth(0.15);
    doc.line(M, y + rowH, M + totalW, y + rowH);
    x = M;
    rowCells.forEach((cell, ci) => {
      const isArr = Array.isArray(cell);
      const txt   = isArr ? cell[0] : cell;
      const color = isArr && cell[1] ? cell[1] : (ci === 0 ? C.secondary : C.dark);
      const bold  = isArr ? !!cell[2] : ci > 0;
      doc.setFont('helvetica', bold ? 'bold' : 'normal');
      doc.setFontSize(8.5); doc.setTextColor(...color);
      const wrapped = doc.splitTextToSize(String(txt ?? '—'), colWidths[ci] - 5);
      doc.text(wrapped[0], x + 3, y + 5.5);
      if (ci < rowCells.length - 1) {
        doc.setDrawColor(...C.border); doc.setLineWidth(0.15);
        doc.line(x + colWidths[ci], y, x + colWidths[ci], y + rowH);
      }
      x += colWidths[ci];
    });
    y += rowH;
  });
  doc.setDrawColor(...C.border); doc.setLineWidth(0.3);
  doc.rect(M, y - rows.length * rowH - rowH, totalW, rows.length * rowH + rowH, 'S');
  return y + 4;
}

function bar(doc, x, y, w, h, pct, color = C.primary) {
  doc.setFillColor(...C.border); doc.roundedRect(x, y, w, h, 1, 1, 'F');
  const fill = Math.max(h, w * Math.min(pct, 100) / 100);
  doc.setFillColor(...color); doc.roundedRect(x, y, fill, h, 1, 1, 'F');
}

function bulletCol(doc, x, y, items, color, colW, maxItems = 7) {
  (items || []).slice(0, maxItems).forEach(item => {
    doc.setFillColor(...color); doc.circle(x + 2.5, y + 2.8, 1.3, 'F');
    doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(...C.secondary);
    const lines = doc.splitTextToSize(String(item), colW - 7);
    doc.text(lines, x + 6, y + 3.8);
    y += lines.length * 4.8 + 1.5;
  });
  return y;
}

function synthBox(doc, y, text, col = C.primary, M = 14, W = 210) {
  const lines = doc.splitTextToSize(text, W - 2 * M - 10);
  const h = lines.length * 5 + 8;
  const bgMap = { [C.primary.toString()]: [238,242,255], [C.success.toString()]: C.successL, [C.warning.toString()]: C.warningL };
  const bg = bgMap[col.toString()] || [238,242,255];
  doc.setFillColor(...bg); doc.roundedRect(M, y, W - 2 * M, h, 2, 2, 'F');
  doc.setFillColor(...col); doc.rect(M, y, 2.5, h, 'F');
  doc.setFont('helvetica', 'italic'); doc.setFontSize(8.5); doc.setTextColor(...C.secondary);
  doc.text(lines, M + 6, y + 5.5);
  return y + h + 4;
}

function addFooters(doc, M = 14, W = 210) {
  const n = doc.internal.getNumberOfPages();
  for (let p = 1; p <= n; p++) {
    doc.setPage(p);
    doc.setFillColor(...C.light2); doc.rect(0, 285, W, 12, 'F');
    doc.setDrawColor(...C.border); doc.setLineWidth(0.3); doc.line(M, 285, W - M, 285);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(7); doc.setTextColor(...C.muted);
    doc.text('IMMO-AI — Rapport genere automatiquement. Donnees fournies a titre indicatif uniquement.', M, 290);
    doc.setFont('helvetica', 'bold'); doc.setTextColor(...C.secondary);
    doc.text(`${p} / ${n}`, W - M, 290, { align: 'right' });
  }
}

// ── Générateur principal ──────────────────────────────────────────────────────
export async function generateBienPDF(bien, analyse = null) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const W = 210, M = 14;
  let y = 0;

  // ══════════════════════════════════════════════════════════════════════════════
  // PAGE 1 — FICHE DU BIEN
  // ══════════════════════════════════════════════════════════════════════════════

  // Header
  doc.setFillColor(...C.primary);  doc.rect(0, 0, W, 34, 'F');
  doc.setFillColor(...C.primary2); doc.triangle(0, 0, 0, 34, 80, 0, 'F');
  doc.setFont('helvetica', 'bold'); doc.setFontSize(22); doc.setTextColor(...C.white);
  doc.text('IMMO', M, 14);
  doc.setTextColor(180, 200, 255); doc.text('-AI', M + 28, 14);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(200, 215, 255);
  doc.text('Rapport de bien immobilier', M, 20);
  const dateStr = new Date().toLocaleDateString('fr-FR', { day: '2-digit', month: 'long', year: 'numeric' });
  doc.setFontSize(8); doc.setTextColor(200, 215, 255);
  doc.text(`Genere le ${dateStr}`, W - M, 14, { align: 'right' });
  doc.text(`Reference #${bien.id}`, W - M, 20, { align: 'right' });
  y = 40;

  // ── Photo + Info côte à côte ─────────────────────────────────────────────────
  const photoUrl = bien.photo_principale ?? (bien.photos?.[0]);
  const photoH = 54, photoW = 80;
  let photoLoaded = false;

  if (photoUrl) {
    const b64 = await imgToBase64(photoUrl);
    if (b64) {
      try {
        doc.setDrawColor(...C.border); doc.setLineWidth(0.5);
        doc.roundedRect(M, y, photoW, photoH, 2, 2, 'S');
        doc.addImage(b64, 'JPEG', M, y, photoW, photoH, undefined, 'FAST');
      } catch {
        doc.setFillColor(...C.light2); doc.roundedRect(M, y, photoW, photoH, 2, 2, 'FD');
        doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(...C.muted);
        doc.text('Photo indisponible', M + photoW / 2, y + photoH / 2, { align: 'center' });
      }
      const txLabel = bien.type_transaction === 'location' ? 'LOCATION' : 'VENTE';
      doc.setFillColor(...C.primary);
      doc.roundedRect(M + 2, y + 2, 20, 5.5, 1, 1, 'F');
      doc.setFont('helvetica', 'bold'); doc.setFontSize(6.5); doc.setTextColor(...C.white);
      doc.text(txLabel, M + 12, y + 5.8, { align: 'center' });
      photoLoaded = true;
    }
  }

  const infoX = photoLoaded ? M + photoW + 6 : M;
  const infoW = photoLoaded ? W - M - photoW - 6 - M : W - 2 * M;
  let iY = y;

  if (!photoLoaded) {
    const txLabel = bien.type_transaction === 'location' ? 'LOCATION' : 'VENTE';
    doc.setFillColor(...C.primary); doc.roundedRect(M, iY, 22, 6, 1, 1, 'F');
    doc.setFont('helvetica', 'bold'); doc.setFontSize(6.5); doc.setTextColor(...C.white);
    doc.text(txLabel, M + 11, iY + 4, { align: 'center' });
    iY += 9;
  }
  if (bien.type_bien) {
    doc.setFillColor(...C.light2); doc.setDrawColor(...C.border);
    doc.roundedRect(infoX, iY, 30, 5.5, 1, 1, 'FD');
    doc.setFont('helvetica', 'bold'); doc.setFontSize(6.5); doc.setTextColor(...C.secondary);
    doc.text(bien.type_bien.toUpperCase(), infoX + 15, iY + 3.8, { align: 'center' });
    iY += 8;
  }
  doc.setFont('helvetica', 'bold'); doc.setFontSize(12); doc.setTextColor(...C.dark);
  const titleLines = doc.splitTextToSize(bien.titre || 'Bien sans titre', infoW);
  doc.text(titleLines, infoX, iY);
  iY += titleLines.length * 6 + 2;

  if (bien.adresse || bien.ville) {
    doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(...C.secondary);
    doc.text(bien.adresse ?? bien.ville, infoX, iY); iY += 6;
  }
  doc.setFont('helvetica', 'bold'); doc.setFontSize(16); doc.setTextColor(...C.primary);
  const prixStr = bien.prix ? `${Number(bien.prix).toLocaleString('fr-MA')} DH` : 'N/C';
  doc.text(prixStr, infoX, iY);
  if (bien.type_transaction === 'location') {
    doc.setFontSize(8); doc.setTextColor(...C.muted);
    doc.text('/mois', infoX + doc.getTextWidth(prixStr) + 1.5, iY);
  }
  iY += 5;
  if (bien.prix_m2) {
    doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(...C.muted);
    doc.text(`${Math.round(bien.prix_m2).toLocaleString('fr-MA')} DH/m\u00b2`, infoX, iY); iY += 6;
  }

  const isTermine = analyse?.statut === 'terminé';
  if (isTermine && analyse.score_global != null) {
    iY += 2;
    const sCol  = sc(analyse.score_global);
    const sColL = scL(analyse.score_global);
    doc.setFillColor(...sColL); doc.roundedRect(infoX, iY, infoW, 20, 2, 2, 'F');
    doc.setFillColor(...sCol); doc.circle(infoX + 9, iY + 10, 7.5, 'F');
    doc.setFont('helvetica', 'bold'); doc.setFontSize(9); doc.setTextColor(...C.white);
    doc.text(analyse.score_global.toFixed(1), infoX + 9, iY + 11, { align: 'center' });
    doc.setFontSize(6); doc.text('/10', infoX + 9, iY + 15.5, { align: 'center' });
    doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor(...C.secondary);
    doc.text("Score d'opportunite IA", infoX + 21, iY + 4.5);
    bar(doc, infoX + 21, iY + 7, infoW - 25, 4, analyse.score_global * 10, sCol);
    if (analyse.recommandation) {
      const rMap = { acheter: C.success, negotier: C.warning, surveiller: C.info, eviter: C.danger };
      const rKey = analyse.recommandation.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
      const rc = rMap[rKey] ?? C.muted;
      doc.setFillColor(...rc); doc.roundedRect(infoX + 21, iY + 13, 34, 5.5, 1, 1, 'F');
      doc.setFont('helvetica', 'bold'); doc.setFontSize(7); doc.setTextColor(...C.white);
      const rl = (analyse.recommandation || '').charAt(0).toUpperCase() + (analyse.recommandation || '').slice(1);
      doc.text(rl, infoX + 38, iY + 17, { align: 'center' });
    }
    iY += 22;
  }
  y = Math.max(iY, photoLoaded ? y + photoH + 4 : y) + 4;

  // ── KPI strip (6 boxes) ──────────────────────────────────────────────────────
  const kpis = [
    ['Surface',  bien.surface ? `${bien.surface} m2` : '—'],
    ['Pieces',   fmt(bien.nb_pieces)],
    ['Chambres', fmt(bien.nb_chambres)],
    ['Etage',    bien.etage != null ? `${bien.etage}` : '—'],
    ['Annee',    fmt(bien.annee_construction)],
    ['DPE',      bien.dpe ?? '—'],
  ];
  const kw = 29, kh = 16, kg = 2;
  kpis.forEach(([label, val], i) => kpi(doc, M + i * (kw + kg), y, kw, kh, label, val));
  y += kh + 5;

  // Équipements
  const extras = [bien.parking && 'Parking', bien.balcon && 'Balcon',
    bien.terrasse && 'Terrasse', bien.ascenseur && 'Ascenseur', bien.meuble && 'Meuble'].filter(Boolean);
  if (extras.length) {
    extras.forEach((lbl, i) => {
      doc.setFillColor(...C.infoL); doc.setDrawColor(...C.info);
      doc.roundedRect(M + i * 34, y, 30, 6, 1, 1, 'FD');
      doc.setFont('helvetica', 'bold'); doc.setFontSize(7); doc.setTextColor(...C.info);
      doc.text(lbl, M + i * 34 + 15, y + 4, { align: 'center' });
    });
    y += 10;
  }

  // ── Synthèse IA ──────────────────────────────────────────────────────────────
  if (isTermine && analyse.synthese) {
    y = checkY(doc, y, 28);
    y = secTitle(doc, y, 'Synthese IA');
    y = synthBox(doc, y, analyse.synthese);
  }

  // ══════════════════════════════════════════════════════════════════════════════
  // PAGE 2 — RAPPORT DES 4 AGENTS IA
  // ══════════════════════════════════════════════════════════════════════════════
  if (!isTermine) {
    addFooters(doc);
    doc.save(`IMMO-AI_${(bien.titre || 'bien').slice(0, 30).replace(/[^a-zA-Z0-9]/g, '_')}_${bien.id}.pdf`);
    return;
  }

  y = newPage(doc);

  // Bannière titre page 2
  doc.setFillColor(...C.dark); doc.rect(M, y, W - 2 * M, 11, 'F');
  doc.setFillColor(...C.primary); doc.rect(M, y, 4, 11, 'F');
  doc.setFont('helvetica', 'bold'); doc.setFontSize(10.5); doc.setTextColor(...C.white);
  doc.text("RAPPORT D'ANALYSE IA — 4 AGENTS", M + 7, y + 7);
  const scoreGlob = analyse.score_global != null ? `Score global : ${analyse.score_global.toFixed(1)}/10` : '';
  doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(180, 200, 255);
  doc.text(scoreGlob, W - M - 2, y + 7, { align: 'right' });
  y += 15;

  // ─ AGENT 1 : Analyse qualitative ────────────────────────────────────────────
  const qual = analyse.resultat_analyse;
  y = agentHdr(doc, y, 1, 'Analyse Qualitative', 'Evaluation des points forts et faibles du bien immobilier');

  if (qual && (qual.points_forts?.length || qual.points_faibles?.length)) {
    const colW = (W - 2 * M - 6) / 2;
    const col2 = M + colW + 6;
    doc.setFillColor(...C.successL); doc.roundedRect(M,    y, colW, 7, 1, 1, 'F');
    doc.setFillColor(...C.dangerL);  doc.roundedRect(col2, y, colW, 7, 1, 1, 'F');
    doc.setFont('helvetica', 'bold'); doc.setFontSize(8.5);
    doc.setTextColor(...C.success); doc.text('Points forts',  M    + colW / 2, y + 4.8, { align: 'center' });
    doc.setTextColor(...C.danger);  doc.text('Points faibles', col2 + colW / 2, y + 4.8, { align: 'center' });
    y += 10;
    const yF = bulletCol(doc, M,    y, qual.points_forts,   C.success, colW, 7);
    const yR = bulletCol(doc, col2, y, qual.points_faibles,  C.danger,  colW, 7);
    y = Math.max(yF, yR) + 3;
    if (qual.avis_global)        { y = checkY(doc, y, 20); y = synthBox(doc, y, `Avis global : ${qual.avis_global}`); }
    if (qual.conformite_annonce) {
      doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(...C.secondary);
      doc.text(`Conformite annonce : ${qual.conformite_annonce}`, M, y); y += 8;
    }
  } else {
    doc.setFont('helvetica', 'italic'); doc.setFontSize(8.5); doc.setTextColor(...C.muted);
    doc.text('Analyse qualitative non disponible.', M, y + 4); y += 10;
  }

  // ─ AGENT 2 : Estimation du prix ─────────────────────────────────────────────
  y = checkY(doc, y, 65);
  const est = analyse.resultat_estimation;
  y = agentHdr(doc, y, 2, 'Estimation du Prix', 'Comparaison prix annonce vs estimation marche IA');

  if (est) {
    const ecartTxt = est.ecart_pct == null ? '—'
      : est.ecart_pct < -5 ? `SOUS-COTE  ${fmtP(est.ecart_pct)}`
      : est.ecart_pct > 5  ? `SUR-COTE  +${est.ecart_pct.toFixed(1)} %`
      : `AU MARCHE  ${fmtP(est.ecart_pct)}`;
    const ecartCol = est.ecart_pct == null ? C.muted
      : est.ecart_pct < -5 ? C.success
      : est.ecart_pct >  5 ? C.danger
      : C.warning;

    y = dataTable(doc, y,
      ['Indicateur', 'Valeur', 'Statut / Detail'],
      [
        [['Prix annonce',    C.secondary], [bien.prix ? fmt(bien.prix, ' DH')          : '—', C.dark,    true], [bien.type_transaction === 'location' ? 'par mois' : 'prix total', C.muted]],
        [['Prix estime IA',  C.secondary], [est.prix_estime  ? fmt(est.prix_estime, ' DH')   : '—', C.primary, true], [est.prix_m2_estime ? `${Math.round(est.prix_m2_estime).toLocaleString('fr-MA')} DH/m2` : '—', C.muted]],
        [['Fourchette basse',C.secondary], [est.fourchette_basse ? fmt(est.fourchette_basse, ' DH') : '—', C.dark, true], ['Borne inferieure', C.muted]],
        [['Fourchette haute',C.secondary], [est.fourchette_haute ? fmt(est.fourchette_haute, ' DH') : '—', C.dark, true], ['Borne superieure', C.muted]],
        [['Ecart vs marche', C.secondary], [fmtP(est.ecart_pct), ecartCol, true], [ecartTxt, ecartCol, false]],
        [['Prix/m2 estime',  C.secondary], [est.prix_m2_estime ? `${Math.round(est.prix_m2_estime).toLocaleString('fr-MA')} DH/m2` : '—', C.dark, true], ['Reference marche local', C.muted]],
      ],
      [88, 56, 38], M
    );
    if (est.commentaire) y = synthBox(doc, y, est.commentaire, C.primary);
  } else {
    doc.setFont('helvetica', 'italic'); doc.setFontSize(8.5); doc.setTextColor(...C.muted);
    doc.text('Estimation non disponible.', M, y + 4); y += 10;
  }

  // ─ AGENT 3 : Renovation ─────────────────────────────────────────────────────
  y = checkY(doc, y, 55);
  const ren = analyse.resultat_renovation;
  y = agentHdr(doc, y, 3, 'Potentiel Renovation', 'Evaluation des travaux necessaires et du gain potentiel');

  if (ren) {
    const renW = 58;
    [['Cout min', ren.cout_estime_min != null ? fmt(ren.cout_estime_min, ' DH') : '—', C.light2, C.dark],
     ['Cout max', ren.cout_estime_max != null ? fmt(ren.cout_estime_max, ' DH') : '—', C.light2, C.dark],
     ['Gain potentiel', ren.gain_potentiel_pct != null ? `+${ren.gain_potentiel_pct.toFixed(1)} %` : '—', C.successL, C.success],
    ].forEach(([l, v, bg, fg], i) => kpi(doc, M + i * (renW + 4), y, renW, 16, l, v, bg, fg));
    y += 20;
    if (ren.travaux_detectes?.length) {
      y = dataTable(doc, y, ['Travaux detectes'],
        ren.travaux_detectes.map(t => [[t, C.secondary]]),
        [W - 2 * M], M);
    }
    if (ren.recommandation_renovation) y = synthBox(doc, y, ren.recommandation_renovation, C.warning);
  } else {
    doc.setFont('helvetica', 'italic'); doc.setFontSize(8.5); doc.setTextColor(...C.muted);
    doc.text('Analyse renovation non disponible.', M, y + 4); y += 10;
  }

  // ─ AGENT 4 : Rentabilite locative ───────────────────────────────────────────
  y = checkY(doc, y, 65);
  const rent = analyse.resultat_rentabilite;
  y = agentHdr(doc, y, 4, 'Rentabilite Locative', 'Rendements et cashflow estimes pour investissement locatif');

  if (rent) {
    const rkw = 42;
    [['Rendement brut', rent.rendement_brut_pct != null ? `${rent.rendement_brut_pct.toFixed(1)} %` : '—', C.successL, C.success],
     ['Rendement net',  rent.rendement_net_pct  != null ? `${rent.rendement_net_pct.toFixed(1)} %`  : '—', C.infoL,    C.info],
     ['Cashflow/mois',  rent.cashflow_mensuel   != null ? `${Math.round(rent.cashflow_mensuel).toLocaleString('fr-MA')} DH` : '—', C.light2, C.dark],
     ['Verdict',        rent.verdict ?? '—', C.warningL, C.warning],
    ].forEach(([l, v, bg, fg], i) => kpi(doc, M + i * (rkw + 4), y, rkw, 18, l, v, bg, fg));
    y += 22;

    const rentRows = [];
    if (rent.loyer_estime       != null) rentRows.push([['Loyer mensuel estime', C.secondary], [fmt(rent.loyer_estime, ' DH'), C.dark, true], ['Estimation locative', C.muted]]);
    if (rent.rendement_brut_pct != null) rentRows.push([['Rendement brut', C.secondary],      [`${rent.rendement_brut_pct.toFixed(2)} %`, C.success, true], ['Avant charges', C.muted]]);
    if (rent.rendement_net_pct  != null) rentRows.push([['Rendement net',  C.secondary],       [`${rent.rendement_net_pct.toFixed(2)} %`,  C.info,    true], ['Apres charges estimees', C.muted]]);
    if (rent.cashflow_mensuel   != null) rentRows.push([['Cashflow mensuel',C.secondary],      [`${Math.round(rent.cashflow_mensuel).toLocaleString('fr-MA')} DH`, rent.cashflow_mensuel >= 0 ? C.success : C.danger, true], [rent.cashflow_mensuel >= 0 ? 'Positif' : 'Negatif', rent.cashflow_mensuel >= 0 ? C.success : C.danger]]);
    if (rent.verdict)                    rentRows.push([['Verdict IA', C.secondary],           [rent.verdict, C.warning, true], ['—', C.muted]]);
    if (rentRows.length) y = dataTable(doc, y, ['Indicateur', 'Valeur', 'Note'], rentRows, [88, 56, 38], M);
    if (rent.commentaire) y = synthBox(doc, y, rent.commentaire, C.success);
  } else {
    doc.setFont('helvetica', 'italic'); doc.setFontSize(8.5); doc.setTextColor(...C.muted);
    doc.text('Analyse de rentabilite non disponible.', M, y + 4); y += 10;
  }

  // ─ Quartier ──────────────────────────────────────────────────────────────────
  const qrt = analyse.resultat_quartier;
  if (qrt) {
    y = checkY(doc, y, 55);
    y = secTitle(doc, y, 'Analyse du Quartier', C.info);

    if (qrt.score_quartier != null) {
      const qCol  = sc(qrt.score_quartier);
      const qColL = scL(qrt.score_quartier);
      doc.setFillColor(...qColL); doc.roundedRect(M, y, W - 2 * M, 14, 2, 2, 'F');
      doc.setFillColor(...qCol); doc.circle(M + 9, y + 7, 6, 'F');
      doc.setFont('helvetica', 'bold'); doc.setFontSize(8.5); doc.setTextColor(...C.white);
      doc.text(`${qrt.score_quartier}`, M + 9, y + 7.5, { align: 'center' });
      doc.setFontSize(6); doc.text('/10', M + 9, y + 11, { align: 'center' });
      bar(doc, M + 21, y + 5, W - 2 * M - 25, 4, qrt.score_quartier * 10, qCol);
      doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor(...C.secondary);
      doc.text('Score du quartier', M + 21, y + 3.5);
      if (qrt.potentiel_valorisation) {
        doc.setFont('helvetica', 'italic'); doc.text(`Potentiel : ${qrt.potentiel_valorisation}`, M + 21, y + 11.5);
      }
      y += 18;
    }
    const qColW = (W - 2 * M - 6) / 2;
    const qCol2 = M + qColW + 6;
    if (qrt.forces?.length) {
      doc.setFillColor(...C.successL); doc.roundedRect(M,     y, qColW, 7, 1, 1, 'F');
      doc.setFont('helvetica', 'bold'); doc.setFontSize(8); doc.setTextColor(...C.success);
      doc.text('Atouts du quartier', M + qColW / 2, y + 4.8, { align: 'center' });
    }
    if (qrt.faiblesses?.length) {
      doc.setFillColor(...C.warningL); doc.roundedRect(qCol2, y, qColW, 7, 1, 1, 'F');
      doc.setFont('helvetica', 'bold'); doc.setFontSize(8); doc.setTextColor(...C.warning);
      doc.text('Points de vigilance', qCol2 + qColW / 2, y + 4.8, { align: 'center' });
    }
    y += 10;
    const yFF = bulletCol(doc, M,     y, qrt.forces,    C.success, qColW, 6);
    const yRR = bulletCol(doc, qCol2, y, qrt.faiblesses, C.warning, qColW, 6);
    y = Math.max(yFF, yRR) + 4;
    if (qrt.commentaire) y = synthBox(doc, y, qrt.commentaire, C.info);
  }

  // ── Footers + sauvegarde ─────────────────────────────────────────────────────
  addFooters(doc);
  const filename = `IMMO-AI_${(bien.titre || 'bien').slice(0, 30).replace(/[^a-zA-Z0-9]/g, '_')}_${bien.id}.pdf`;
  doc.save(filename);
}
