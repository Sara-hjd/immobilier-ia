import { useState, useEffect, useRef } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { MapContainer, TileLayer, Marker, ZoomControl } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { addToCompare, removeFromCompare, isInCompare, getCompareIds } from '../utils/compareStore';
import {
  RiArrowLeftLine, RiHeartLine, RiHeartFill, RiBrainLine, RiMapPinLine,
  RiRulerLine, RiHome4Line, RiSendPlaneLine, RiCheckLine, RiAlertLine,
  RiMoneyDollarCircleLine, RiToolsLine, RiBarChartLine, RiMapLine, RiFileTextLine, RiEqualizerLine,
  RiFilePdf2Line, RiLoader4Line,
} from 'react-icons/ri';
import { getBien, getAnalyseBien, lancerAnalyse, getAnalyse, checkFavori, addFavori, removeFavori, sendChatMessage } from '../services/api';
import { usePolling } from '../hooks/usePolling';
import { formatPrice, formatPct, getScoreColor, getVerdictConfig } from '../utils/formatters';
import { generateBienPDF } from '../utils/generateBienPDF';
import BienCarousel from '../components/immobilier/BienCarousel';
import AnalyseBlock from '../components/immobilier/AnalyseBlock';
import ScoreGauge from '../components/data/ScoreGauge';
import RecommandationBadge from '../components/data/RecommandationBadge';
import PrixChart from '../components/data/PrixChart';
import RentabiliteChart from '../components/data/RentabiliteChart';
import Loader from '../components/ui/Loader';
import Badge from '../components/ui/Badge';
import Button from '../components/ui/Button';
import Footer from '../components/layout/Footer';

// ── Mini map Leaflet ─────────────────────────────────────────────────────────
const PIN = new L.DivIcon({
  className: '',
  html: '<div style="width:18px;height:18px;border-radius:50% 50% 50% 0;background:#4361ee;border:2.5px solid #fff;transform:rotate(-45deg);box-shadow:0 2px 8px rgba(0,0,0,0.3)"></div>',
  iconSize: [18, 18], iconAnchor: [9, 18],
});

function MiniMap({ ville, adresse }) {
  const [coords, setCoords] = useState(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    const q = (adresse || ville);
    if (!q) { setLoading(false); return; }
    fetch(`https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(q + ', Maroc')}&format=json&limit=1&countrycodes=ma`, { headers: { 'Accept-Language': 'fr' } })
      .then(r => r.json())
      .then(data => { if (data[0]) setCoords([parseFloat(data[0].lat), parseFloat(data[0].lon)]); })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [ville, adresse]);

  if (loading) return (
    <div style={{ height: '200px', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--bg-main)', borderRadius: 'var(--radius-sm)', gap: '8px', color: 'var(--text-muted)', fontSize: '13px' }}>
      <RiLoader4Line style={{ animation: 'spin 1s linear infinite' }} /> Localisation en cours…
    </div>
  );
  if (!coords) return (
    <div style={{ height: '200px', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--bg-main)', borderRadius: 'var(--radius-sm)', fontSize: '13px', color: 'var(--text-muted)' }}>
      📍 Localisation indisponible
    </div>
  );
  return (
    <div style={{ height: '220px', borderRadius: 'var(--radius-sm)', overflow: 'hidden' }}>
      <MapContainer center={coords} zoom={14} style={{ width: '100%', height: '100%' }} zoomControl={false} attributionControl={false} dragging={false} scrollWheelZoom={false}>
        <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
        <ZoomControl position="bottomright" />
        <Marker position={coords} icon={PIN} />
      </MapContainer>
    </div>
  );
}

function ListItems({ items, color = 'var(--primary)' }) {
  const arr = Array.isArray(items) ? items : typeof items === 'string' ? [items] : [];
  if (!arr.length) return null;
  return (
    <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '6px' }}>
      {arr.map((item, i) => (
        <li key={i} style={{ display: 'flex', gap: '8px', fontSize: '14px', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
          <span style={{ color, fontWeight: 700, flexShrink: 0, marginTop: '2px' }}>•</span>
          {typeof item === 'string' ? item : JSON.stringify(item)}
        </li>
      ))}
    </ul>
  );
}

function InfoRow({ label, value }) {
  if (!value && value !== 0) return null;
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 0', borderBottom: '1px solid var(--border)' }}>
      <span style={{ fontSize: '13px', color: 'var(--text-muted)' }}>{label}</span>
      <span style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-primary)' }}>{value}</span>
    </div>
  );
}

export default function BienDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const chatEndRef = useRef(null);
  const [inCompare, setInCompare] = useState(() => isInCompare(Number(id)));
  const [compareCount, setCompareCount] = useState(() => getCompareIds().length);

  useEffect(() => {
    const sync = () => {
      setInCompare(isInCompare(Number(id)));
      setCompareCount(getCompareIds().length);
    };
    window.addEventListener('compareChange', sync);
    return () => window.removeEventListener('compareChange', sync);
  }, [id]);

  const handleCompare = () => {
    if (inCompare) {
      removeFromCompare(Number(id));
    } else {
      addToCompare(Number(id));
    }
    setInCompare(!inCompare);
    setCompareCount(getCompareIds().length);
  };
  const [bien, setBien] = useState(null);
  const [analyse, setAnalyse] = useState(null);
  const [analyseId, setAnalyseId] = useState(null);
  const [loadingBien, setLoadingBien] = useState(true);
  const [launching, setLaunching] = useState(false);
  const [isFavori, setIsFavori] = useState(false);
  const [chatHistory, setChatHistory] = useState([]);
  const [chatInput, setChatInput] = useState('');
  const [chatSending, setChatSending] = useState(false);

  const pollingStatus = usePolling(analyseId, async () => {
    try { const res = await getAnalyse(analyseId); setAnalyse(res.data); setAnalyseId(null); } catch {}
  });

  useEffect(() => {
    Promise.all([getBien(id), getAnalyseBien(id), checkFavori(id)])
      .then(([b, a, f]) => {
        setBien(b.data);
        const latest = a.data?.[0] ?? null;
        setAnalyse(latest);
        if (latest && (latest.statut === 'en_cours' || latest.statut === 'en_attente')) setAnalyseId(latest.id);
        setIsFavori(f.data?.est_favori ?? false);
      })
      .catch(() => {})
      .finally(() => setLoadingBien(false));
  }, [id]);

  useEffect(() => { chatEndRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [chatHistory]);

  const handleLancer = async () => {
    setLaunching(true);
    try { const res = await lancerAnalyse(id); setAnalyseId(res.data.id); setAnalyse({ statut: 'en_attente', id: res.data.id }); }
    catch {} finally { setLaunching(false); }
  };

  const handleFavori = async () => {
    try { isFavori ? await removeFavori(id) : await addFavori(id); setIsFavori(!isFavori); } catch {}
  };

  const handleChat = async (e) => {
    e?.preventDefault();
    const msg = chatInput.trim();
    if (!msg || chatSending) return;
    setChatInput('');
    const userMsg = { role: 'user', content: msg };
    const next = [...chatHistory, userMsg];
    setChatHistory(next);
    setChatSending(true);
    try {
      const res = await sendChatMessage(msg, chatHistory);
      const reply = res.data?.reponse ?? res.data?.response ?? res.data?.message ?? '…';
      setChatHistory([...next, { role: 'assistant', content: reply }]);
    } catch { setChatHistory([...next, { role: 'assistant', content: 'Une erreur est survenue.' }]); }
    finally { setChatSending(false); }
  };

  if (loadingBien) return <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '60vh' }}><Loader text="Chargement du bien…" size="lg" /></div>;
  if (!bien) return <div style={{ textAlign: 'center', padding: 'var(--space-2xl)' }}><p>Bien introuvable.</p><Link to="/biens">← Retour</Link></div>;

  const isTermine = analyse?.statut === 'terminé';
  const isRunning = analyseId && (pollingStatus === 'en_cours' || pollingStatus === 'en_attente');
  const est = analyse?.resultat_estimation;
  const ren = analyse?.resultat_renovation;
  const rent = analyse?.resultat_rentabilite;
  const qual = analyse?.resultat_analyse;
  const qrt = analyse?.resultat_quartier;

  return (
    <div style={{ background: 'var(--bg-main)', minHeight: '100vh' }}>
      <div style={{ maxWidth: '1280px', margin: '0 auto', padding: 'var(--space-lg) var(--space-lg) var(--space-2xl)' }}>
        <Link to="/biens" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', color: 'var(--text-secondary)', fontSize: '14px', textDecoration: 'none', marginBottom: 'var(--space-lg)' }}>
          <RiArrowLeftLine /> Retour aux biens
        </Link>

        <div className="row g-4">
          {/* ── Main col ── */}
          <div className="col-12 col-lg-8">

            <BienCarousel photos={bien.photos} titre={bien.titre} />

            {/* Header info */}
            <div style={{ background: 'var(--bg-card)', borderRadius: 'var(--radius)', border: '1px solid var(--border)', padding: 'var(--space-lg)', marginTop: 'var(--space-md)', boxShadow: 'var(--shadow-sm)' }}>
              <div style={{ display: 'flex', gap: 'var(--space-sm)', flexWrap: 'wrap', marginBottom: 'var(--space-sm)' }}>
                <Badge type={bien.type_transaction === 'location' ? 'accent' : 'primary'}>{bien.type_transaction}</Badge>
                {bien.type_bien && <Badge type="muted">{bien.type_bien}</Badge>}
                {bien.statut && bien.statut !== 'disponible' && <Badge type="warning">{bien.statut}</Badge>}
              </div>
              <h1 style={{ fontFamily: "'Sora', sans-serif", fontSize: 'clamp(18px,3vw,26px)', fontWeight: 800, color: 'var(--text-primary)', marginBottom: 'var(--space-sm)' }}>{bien.titre}</h1>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--text-secondary)', fontSize: '14px', marginBottom: 'var(--space-md)' }}>
                <RiMapPinLine /> {bien.adresse ?? bien.ville}
              </div>
              <div style={{ display: 'flex', gap: 'var(--space-lg)', flexWrap: 'wrap' }}>
                {bien.surface && <span style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '14px', color: 'var(--text-secondary)' }}><RiRulerLine />{bien.surface} m²</span>}
                {bien.nb_pieces && <span style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '14px', color: 'var(--text-secondary)' }}><RiHome4Line />{bien.nb_pieces} pièces</span>}
                {bien.nb_chambres && <span style={{ fontSize: '14px', color: 'var(--text-muted)' }}>{bien.nb_chambres} ch.</span>}
                {bien.etage != null && <span style={{ fontSize: '14px', color: 'var(--text-muted)' }}>Étage {bien.etage}</span>}
                {bien.dpe && <Badge type="success" size="sm">DPE {bien.dpe}</Badge>}
              </div>
              {bien.description && <p style={{ fontSize: '14px', color: 'var(--text-secondary)', lineHeight: 1.7, marginTop: 'var(--space-md)', marginBottom: 0 }}>{bien.description}</p>}
            </div>

            {/* Caractéristiques */}
            <AnalyseBlock title="Caractéristiques" icon={<RiHome4Line />} style={{ marginTop: 'var(--space-md)' }}>
              <div className="row g-0">
                {[['Surface', bien.surface && `${bien.surface} m²`], ['Pièces', bien.nb_pieces], ['Chambres', bien.nb_chambres], ['SDB', bien.nb_sdb], ['Étage', bien.etage != null ? bien.etage : null], ['Année', bien.annee_construction], ['Parking', bien.parking ? '✓' : null], ['Balcon', bien.balcon ? '✓' : null], ['Terrasse', bien.terrasse ? '✓' : null], ['Ascenseur', bien.ascenseur ? '✓' : null], ['Meublé', bien.meuble ? '✓' : null], ['DPE', bien.dpe]].filter(([, v]) => v != null).map(([label, value]) => (
                  <div key={label} className="col-6 col-md-4" style={{ padding: '8px 12px', borderBottom: '1px solid var(--border)' }}>
                    <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{label}</span>
                    <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-primary)' }}>{value}</div>
                  </div>
                ))}
              </div>
            </AnalyseBlock>

            {/* Mini map */}
            <AnalyseBlock title="Localisation" icon={<RiMapPinLine />} style={{ marginTop: 'var(--space-md)' }}>
              <MiniMap ville={bien.ville} adresse={bien.adresse} />
              {(bien.adresse || bien.ville) && (
                <p style={{ fontSize: '13px', color: 'var(--text-muted)', marginTop: '8px', marginBottom: 0, display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <RiMapPinLine /> {bien.adresse ?? bien.ville}
                </p>
              )}
            </AnalyseBlock>

            {/* Analyse sections — only when terminé */}
            {isTermine && (
              <>
                {/* Score global */}
                <div style={{ background: 'var(--gradient-card)', borderRadius: 'var(--radius)', border: '1px solid var(--border)', padding: 'var(--space-xl)', marginTop: 'var(--space-md)', display: 'flex', alignItems: 'center', justifyContent: 'space-around', flexWrap: 'wrap', gap: 'var(--space-xl)', boxShadow: 'var(--shadow-md)' }}>
                  <ScoreGauge score={analyse.score_global} size={160} />
                  <div style={{ textAlign: 'center' }}>
                    <p style={{ fontSize: '13px', color: 'var(--text-muted)', marginBottom: 'var(--space-sm)' }}>Recommandation IA</p>
                    <RecommandationBadge recommandation={analyse.recommandation} size="lg" />
                  </div>
                  {analyse.synthese && (
                    <div style={{ flex: '1 1 300px', fontSize: '14px', color: 'var(--text-secondary)', lineHeight: 1.7, fontStyle: 'italic', borderLeft: '3px solid var(--primary)', paddingLeft: 'var(--space-md)' }}>
                      {analyse.synthese}
                    </div>
                  )}
                </div>

                {/* Analyse qualitative */}
                {qual && (
                  <AnalyseBlock title="Analyse qualitative" icon={<RiFileTextLine />} statut={analyse.statut} style={{ marginTop: 'var(--space-md)' }}>
                    <div className="row g-3">
                      {qual.points_forts && <div className="col-12 col-md-6"><p style={{ fontSize: '13px', fontWeight: 700, color: 'var(--success)', marginBottom: '8px' }}>✓ Points forts</p><ListItems items={qual.points_forts} color="var(--success)" /></div>}
                      {qual.points_faibles && <div className="col-12 col-md-6"><p style={{ fontSize: '13px', fontWeight: 700, color: 'var(--danger)', marginBottom: '8px' }}>✗ Points faibles</p><ListItems items={qual.points_faibles} color="var(--danger)" /></div>}
                      {qual.conformite_annonce && <div className="col-12"><InfoRow label="Conformité annonce" value={qual.conformite_annonce} /></div>}
                      {qual.avis_global && <div className="col-12"><p style={{ fontSize: '14px', color: 'var(--text-secondary)', lineHeight: 1.6, margin: 0 }}>{qual.avis_global}</p></div>}
                    </div>
                  </AnalyseBlock>
                )}

                {/* Estimation */}
                {est && (
                  <AnalyseBlock title="Estimation du prix" icon={<RiMoneyDollarCircleLine />} style={{ marginTop: 'var(--space-md)' }}>
                    <div className="row g-3 align-items-center">
                      <div className="col-12 col-md-5">
                        <InfoRow label="Prix annoncé" value={formatPrice(bien.prix)} />
                        <InfoRow label="Prix estimé" value={formatPrice(est.prix_estime)} />
                        <InfoRow label="Fourchette" value={est.fourchette_basse && est.fourchette_haute ? `${formatPrice(est.fourchette_basse)} – ${formatPrice(est.fourchette_haute)}` : null} />
                        {est.ecart_pct != null && <InfoRow label="Écart marché" value={<span style={{ color: est.ecart_pct > 0 ? 'var(--danger)' : 'var(--success)', fontWeight: 700 }}>{formatPct(est.ecart_pct)}</span>} />}
                        {est.verdict && <div style={{ marginTop: '8px' }}><Badge type={est.ecart_pct < 0 ? 'success' : 'danger'}>{getVerdictConfig(est.verdict).label}</Badge></div>}
                      </div>
                      <div className="col-12 col-md-7">
                        <PrixChart prixAnnonce={bien.prix} prixEstime={est.prix_estime} />
                      </div>
                    </div>
                    {est.commentaire && <p style={{ fontSize: '14px', color: 'var(--text-secondary)', lineHeight: 1.6, marginTop: 'var(--space-md)', marginBottom: 0 }}>{est.commentaire}</p>}
                  </AnalyseBlock>
                )}

                {/* Rénovation */}
                {ren && (
                  <AnalyseBlock title="Potentiel rénovation" icon={<RiToolsLine />} style={{ marginTop: 'var(--space-md)' }}>
                    <div className="row g-3">
                      <div className="col-12 col-md-6">
                        <InfoRow label="Coût estimé" value={ren.cout_estime_min != null ? `${formatPrice(ren.cout_estime_min)} – ${formatPrice(ren.cout_estime_max)}` : null} />
                        <InfoRow label="Gain potentiel" value={ren.gain_potentiel_pct != null ? <span style={{ color: 'var(--success)', fontWeight: 700 }}>{formatPct(ren.gain_potentiel_pct)}</span> : null} />
                      </div>
                      <div className="col-12 col-md-6">
                        {ren.travaux_detectes && <><p style={{ fontSize: '13px', fontWeight: 700, color: 'var(--warning)', marginBottom: '8px' }}>Travaux détectés</p><ListItems items={ren.travaux_detectes} color="var(--warning)" /></>}
                      </div>
                      {ren.recommandation_renovation && <div className="col-12"><p style={{ fontSize: '14px', color: 'var(--text-secondary)', lineHeight: 1.6, margin: 0 }}>{ren.recommandation_renovation}</p></div>}
                    </div>
                  </AnalyseBlock>
                )}

                {/* Rentabilité */}
                {rent && (
                  <AnalyseBlock title="Rentabilité locative" icon={<RiBarChartLine />} style={{ marginTop: 'var(--space-md)' }}>
                    <div className="row g-3 align-items-center">
                      <div className="col-12 col-md-4">
                        <InfoRow label="Rendement brut" value={rent.rendement_brut_pct != null ? <span style={{ color: 'var(--success)', fontWeight: 700 }}>{formatPct(rent.rendement_brut_pct)}</span> : null} />
                        <InfoRow label="Rendement net" value={rent.rendement_net_pct != null ? <span style={{ color: 'var(--primary)', fontWeight: 700 }}>{formatPct(rent.rendement_net_pct)}</span> : null} />
                        <InfoRow label="Cashflow mensuel" value={rent.cashflow_mensuel != null ? formatPrice(rent.cashflow_mensuel) : null} />
                      </div>
                      <div className="col-12 col-md-8">
                        {analyse.scenarios && <RentabiliteChart scenarios={analyse.scenarios} />}
                      </div>
                    </div>
                  </AnalyseBlock>
                )}

                {/* Quartier */}
                {qrt && (
                  <AnalyseBlock title="Analyse du quartier" icon={<RiMapLine />} style={{ marginTop: 'var(--space-md)' }}>
                    <div className="row g-3">
                      {qrt.score_quartier != null && (
                        <div className="col-12"><div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', padding: '6px 14px', borderRadius: '100px', background: 'var(--primary-light)', color: 'var(--primary)', fontWeight: 700, fontSize: '14px' }}>Score quartier : {qrt.score_quartier}/10</div></div>
                      )}
                      {qrt.forces && <div className="col-12 col-md-6"><p style={{ fontSize: '13px', fontWeight: 700, color: 'var(--success)', marginBottom: '6px' }}>Points forts</p><ListItems items={qrt.forces} color="var(--success)" /></div>}
                      {qrt.faiblesses && <div className="col-12 col-md-6"><p style={{ fontSize: '13px', fontWeight: 700, color: 'var(--warning)', marginBottom: '6px' }}>Points faibles</p><ListItems items={qrt.faiblesses} color="var(--warning)" /></div>}
                      {qrt.potentiel_valorisation && <div className="col-12"><InfoRow label="Potentiel valorisation" value={qrt.potentiel_valorisation} /></div>}
                    </div>
                  </AnalyseBlock>
                )}
              </>
            )}

            {/* Chat IA */}
            <AnalyseBlock title="Chat IA — Posez vos questions" icon={<RiBrainLine />} style={{ marginTop: 'var(--space-md)' }}>
              <div style={{ maxHeight: '320px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 'var(--space-sm)', marginBottom: 'var(--space-md)', padding: '4px 0' }}>
                {chatHistory.length === 0 && (
                  <p style={{ color: 'var(--text-muted)', fontSize: '14px', textAlign: 'center', padding: 'var(--space-lg)' }}>
                    Posez une question sur ce bien, le marché ou l'investissement.
                  </p>
                )}
                {chatHistory.map((msg, i) => (
                  <div key={i} style={{ display: 'flex', justifyContent: msg.role === 'user' ? 'flex-end' : 'flex-start' }}>
                    <div style={{ maxWidth: '80%', padding: '10px 14px', borderRadius: msg.role === 'user' ? '16px 16px 4px 16px' : '16px 16px 16px 4px', background: msg.role === 'user' ? 'var(--gradient-primary)' : 'var(--bg-sidebar)', border: msg.role === 'assistant' ? '1px solid var(--border)' : 'none', color: msg.role === 'user' ? '#fff' : 'var(--text-primary)', fontSize: '14px', lineHeight: 1.6 }}>
                      {msg.content}
                    </div>
                  </div>
                ))}
                {chatSending && <div style={{ display: 'flex', justifyContent: 'flex-start' }}><div style={{ padding: '10px 14px', borderRadius: '16px 16px 16px 4px', background: 'var(--bg-sidebar)', border: '1px solid var(--border)', color: 'var(--text-muted)', fontSize: '14px' }}>…</div></div>}
                <div ref={chatEndRef} />
              </div>
              <form onSubmit={handleChat} style={{ display: 'flex', gap: 'var(--space-sm)' }}>
                <input
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder="Ex : Ce bien est-il rentable à Casablanca ?"
                  style={{ flex: 1, padding: '10px 14px', border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)', fontSize: '14px', fontFamily: "'DM Sans', sans-serif", outline: 'none', background: 'var(--bg-card)' }}
                />
                <Button type="submit" loading={chatSending} icon={<RiSendPlaneLine />} disabled={!chatInput.trim()}>Envoyer</Button>
              </form>
            </AnalyseBlock>
          </div>

          {/* ── Sticky Sidebar ── */}
          <div className="col-12 col-lg-4">
            <div style={{ position: 'sticky', top: '80px', display: 'flex', flexDirection: 'column', gap: 'var(--space-md)' }}>

              {/* Price card */}
              <div style={{ background: 'var(--gradient-card)', borderRadius: 'var(--radius)', border: '1px solid var(--border)', padding: 'var(--space-lg)', boxShadow: 'var(--shadow-md)' }}>
                <div style={{ fontFamily: "'Sora', sans-serif", fontWeight: 900, fontSize: '28px', color: 'var(--text-primary)', marginBottom: '4px' }}>
                  {formatPrice(bien.prix)}
                  {bien.type_transaction === 'location' && <span style={{ fontSize: '14px', fontWeight: 500, color: 'var(--text-muted)' }}> /mois</span>}
                </div>
                {bien.prix_m2 && <p style={{ fontSize: '13px', color: 'var(--text-muted)', margin: '0 0 12px' }}>{Math.round(bien.prix_m2).toLocaleString('fr-MA')} MAD/m²</p>}

                {/* KPI grid */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: '6px' }}>
                  {[
                    { label: 'Surface', value: bien.surface ? `${bien.surface} m²` : '—' },
                    { label: 'Pièces',  value: bien.nb_pieces ?? '—' },
                    { label: 'Chambres', value: bien.nb_chambres ?? '—' },
                  ].map(({ label, value }) => (
                    <div key={label} style={{ textAlign: 'center', padding: '8px 4px', background: 'var(--bg-main)', borderRadius: 'var(--radius-sm)' }}>
                      <p style={{ fontSize: '10px', color: 'var(--text-muted)', margin: '0 0 2px', textTransform: 'uppercase', letterSpacing: '0.04em' }}>{label}</p>
                      <p style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>{value}</p>
                    </div>
                  ))}
                </div>

                {/* Score IA progress bar */}
                {isTermine && analyse.score_global != null && (
                  <div style={{ marginTop: '14px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '5px' }}>
                      <span style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>Score IA</span>
                      <span style={{ fontSize: '14px', fontWeight: 800, color: getScoreColor(analyse.score_global) }}>{analyse.score_global.toFixed(1)}<span style={{ fontSize: '11px', fontWeight: 400, color: 'var(--text-muted)' }}>/10</span></span>
                    </div>
                    <div style={{ height: '7px', background: 'var(--border)', borderRadius: '4px', overflow: 'hidden' }}>
                      <div style={{ height: '100%', width: `${analyse.score_global * 10}%`, background: getScoreColor(analyse.score_global), borderRadius: '4px', transition: 'width 0.8s ease' }} />
                    </div>
                  </div>
                )}
              </div>

              {/* Analyse CTA */}
              <div style={{ background: 'var(--bg-card)', borderRadius: 'var(--radius)', border: '1px solid var(--border)', padding: 'var(--space-lg)', boxShadow: 'var(--shadow-sm)' }}>
                {isTermine ? (
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 'var(--space-md)' }}>
                    <ScoreGauge score={analyse.score_global} size={120} />
                    <RecommandationBadge recommandation={analyse.recommandation} size="sm" />
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: 'var(--success)' }}><RiCheckLine /><span>Analyse terminée</span></div>
                  </div>
                ) : isRunning ? (
                  <div>
                    <Loader analyse={true} text="" size="sm" />
                    <p style={{ fontSize: '12px', color: 'var(--text-muted)', textAlign: 'center', marginTop: 'var(--space-sm)', marginBottom: 0 }}>Statut : {pollingStatus}</p>
                  </div>
                ) : analyse?.statut === 'erreur' ? (
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--danger)', fontSize: '13px', marginBottom: 'var(--space-md)' }}><RiAlertLine /> {analyse.erreur ?? 'Analyse échouée'}</div>
                    <Button onClick={handleLancer} loading={launching} icon={<RiBrainLine />} style={{ width: '100%', justifyContent: 'center' }}>Relancer l'analyse</Button>
                  </div>
                ) : (
                  <div>
                    <p style={{ fontSize: '13px', color: 'var(--text-secondary)', marginBottom: 'var(--space-md)', lineHeight: 1.5 }}>Obtenez un score d'opportunité, une estimation de valeur et une recommandation d'investissement.</p>
                    <Button onClick={handleLancer} loading={launching} icon={<RiBrainLine />} style={{ width: '100%', justifyContent: 'center' }}>Analyser avec l'IA</Button>
                  </div>
                )}
              </div>

              {/* Rentabilité rapide */}
              {isTermine && rent && (
                <div style={{ background: 'var(--bg-card)', borderRadius: 'var(--radius)', border: '1px solid var(--border)', padding: 'var(--space-md)', boxShadow: 'var(--shadow-sm)' }}>
                  <p style={{ fontFamily: "'Sora',sans-serif", fontWeight: 700, fontSize: '13px', margin: '0 0 10px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <RiBarChartLine style={{ color: 'var(--success)' }} /> Rentabilité estimée
                  </p>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
                    {[
                      { label: 'Rendement brut', value: rent.rendement_brut_pct, suffix: '%' },
                      { label: 'Rendement net',  value: rent.rendement_net_pct,  suffix: '%' },
                      { label: 'Cashflow/mois',  value: rent.cashflow_mensuel,   suffix: ' DH', full: true },
                    ].filter(r => r.value != null).map(r => (
                      <div key={r.label} style={{ gridColumn: r.full ? '1/-1' : undefined, textAlign: 'center', padding: '8px', background: 'var(--bg-main)', borderRadius: 'var(--radius-sm)' }}>
                        <p style={{ fontSize: '10px', color: 'var(--text-muted)', margin: '0 0 2px', textTransform: 'uppercase', letterSpacing: '0.04em' }}>{r.label}</p>
                        <p style={{ fontSize: '14px', fontWeight: 800, color: 'var(--success)', margin: 0 }}>{r.suffix === '%' ? r.value.toFixed(1) : Math.round(r.value).toLocaleString('fr-MA')}{r.suffix}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Favori + source */}
              <div style={{ display: 'flex', gap: 'var(--space-sm)' }}>
                <button onClick={handleFavori} style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', padding: '11px', border: `1px solid ${isFavori ? 'var(--danger)' : 'var(--border)'}`, borderRadius: 'var(--radius-sm)', background: isFavori ? 'var(--danger-light)' : 'var(--bg-card)', color: isFavori ? 'var(--danger)' : 'var(--text-secondary)', fontWeight: 600, fontSize: '14px', cursor: 'pointer', transition: 'var(--transition)' }}>
                  {isFavori ? <RiHeartFill /> : <RiHeartLine />} {isFavori ? 'Sauvegardé' : 'Sauvegarder'}
                </button>
                {bien.url_source && (
                  <a href={bien.url_source} target="_blank" rel="noreferrer" style={{ display: 'flex', alignItems: 'center', padding: '11px 14px', border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)', background: 'var(--bg-card)', color: 'var(--text-muted)', fontSize: '13px', textDecoration: 'none' }}>Source</a>
                )}
              </div>

              {/* Export PDF */}
              <button
                onClick={() => generateBienPDF(bien, analyse).catch(console.error)}
                style={{
                  width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center',
                  gap: '8px', padding: '11px 16px', borderRadius: 'var(--radius-sm)',
                  border: '1px solid var(--border)', background: 'var(--bg-card)',
                  color: 'var(--text-secondary)', fontSize: '14px', fontWeight: 600,
                  cursor: 'pointer', transition: 'var(--transition)',
                }}
              >
                <RiFilePdf2Line style={{ fontSize: '17px', color: 'var(--danger)' }} />
                Exporter en PDF
              </button>

              {/* Voir sur la carte */}
              <button
                onClick={() => navigate(`/carte?bien_id=${id}`)}
                style={{
                  width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center',
                  gap: '8px', padding: '11px 16px', borderRadius: 'var(--radius-sm)',
                  border: '1px solid var(--primary)', background: 'var(--primary-light)',
                  color: 'var(--primary)', fontSize: '14px', fontWeight: 600,
                  cursor: 'pointer', transition: 'var(--transition)',
                }}
              >
                <RiMapPinLine style={{ fontSize: '17px' }} />
                Voir sur la carte
              </button>

              {/* Comparer ce bien */}
              <button
                onClick={handleCompare}
                disabled={!inCompare && compareCount >= 3}
                style={{
                  width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center',
                  gap: '8px', padding: '11px 16px', borderRadius: 'var(--radius-sm)',
                  border: `1px solid ${inCompare ? 'var(--success)' : compareCount >= 3 ? 'var(--border)' : 'var(--border)'}`,
                  background: inCompare ? 'var(--success-light, #dcfce7)' : 'var(--bg-card)',
                  color: inCompare ? '#16a34a' : compareCount >= 3 && !inCompare ? 'var(--text-muted)' : 'var(--text-secondary)',
                  fontSize: '14px', fontWeight: 600,
                  cursor: !inCompare && compareCount >= 3 ? 'not-allowed' : 'pointer',
                  transition: 'var(--transition)', opacity: !inCompare && compareCount >= 3 ? 0.6 : 1,
                }}
              >
                <RiEqualizerLine style={{ fontSize: '17px' }} />
                {inCompare ? `Retirer de la comparaison` : compareCount >= 3 ? 'Max 3 biens atteint' : `Comparer ce bien${compareCount > 0 ? ` (${compareCount}/3)` : ''}`}
              </button>

              {/* Lien vers comparaison si ≥2 biens */}
              {inCompare && compareCount >= 2 && (
                <Link
                  to={`/comparaison?ids=${getCompareIds().join(',')}`}
                  style={{
                    display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px',
                    padding: '10px 16px', borderRadius: 'var(--radius-sm)',
                    background: 'var(--primary)', color: '#fff',
                    fontSize: '14px', fontWeight: 700, textDecoration: 'none',
                    transition: 'var(--transition)',
                  }}
                >
                  <RiEqualizerLine /> Lancer la comparaison ({compareCount} biens) →
                </Link>
              )}
            </div>
          </div>
        </div>
      </div>
      <Footer />
    </div>
  );
}
