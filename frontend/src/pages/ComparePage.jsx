import { useState, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { RiArrowLeftLine, RiTrophyLine, RiBarChartLine, RiCheckLine, RiCloseLine, RiLoader4Line, RiAlertLine, RiEqualizerLine, RiFileExcel2Line } from 'react-icons/ri';
import { comparerBiens, downloadExcelBiens } from '../services/api';
import Footer from '../components/layout/Footer';

const FALLBACK = 'https://placehold.co/400x260/e2e8f0/94a3b8?text=Pas+de+photo';
const REC_CLR  = { acheter:{bg:'#dcfce7',color:'#16a34a'}, négocier:{bg:'#fef9c3',color:'#ca8a04'}, surveiller:{bg:'#e0f2fe',color:'#0284c7'}, éviter:{bg:'#fee2e2',color:'#dc2626'} };
const VER_CLR  = { bon:{bg:'#dcfce7',color:'#16a34a'}, moyen:{bg:'#fef9c3',color:'#ca8a04'}, mauvais:{bg:'#fee2e2',color:'#dc2626'} };

function Badge({ value, map }) {
  if (!value) return <span style={{color:'#aaa'}}>—</span>;
  const c = map[value.toLowerCase()] ?? {bg:'#f3f4f6',color:'#6b7280'};
  return <span style={{display:'inline-block',padding:'3px 10px',borderRadius:'100px',fontSize:'12px',fontWeight:700,background:c.bg,color:c.color,textTransform:'capitalize'}}>{value}</span>;
}

function Cell({ value, suffix='', best }) {
  return (
    <td style={{padding:'12px 14px',textAlign:'center',background:best?'var(--primary-light)':'transparent',fontWeight:best?700:500,color:best?'var(--primary)':'var(--text-primary)',fontSize:'14px',borderBottom:'1px solid var(--border)'}}>
      {value==null?<span style={{color:'#aaa'}}>—</span>:`${Number(value).toLocaleString('fr-MA')}${suffix}`}
    </td>
  );
}

function RL({ children }) {
  return <td style={{padding:'12px 14px',fontSize:'13px',fontWeight:600,color:'var(--text-secondary)',background:'var(--bg-main)',borderBottom:'1px solid var(--border)',whiteSpace:'nowrap'}}>{children}</td>;
}

function generateReasons(winner, others) {
  const reasons = [];
  const w = winner.bien;
  const rest = others.filter(o => o.bien.id !== w.id);

  if (w.prix_m2 && rest.every(o => !o.bien.prix_m2 || w.prix_m2 < o.bien.prix_m2)) {
    const avg = rest.reduce((s,o)=>s+(o.bien.prix_m2??w.prix_m2),0)/rest.length;
    const diff = Math.abs(Math.round((w.prix_m2-avg)/avg*100));
    if (diff>0) reasons.push(`Prix au m² ${diff}\u00a0% inférieur à la moyenne des autres biens`);
  }
  if (w.surface && rest.every(o => !o.bien.surface || w.surface >= o.bien.surface))
    reasons.push(`Plus grande superficie : ${w.surface}\u00a0m²`);
  if (winner.score_global && rest.every(o => (o.score_global??0) <= winner.score_global))
    reasons.push(`Score IA le plus élevé : ${winner.score_global.toFixed(1)}/10`);
  if (winner.rendement_net && rest.every(o => (o.rendement_net??0) <= winner.rendement_net))
    reasons.push(`Meilleur rendement locatif net : ${winner.rendement_net.toFixed(1)}\u00a0%`);
  if (winner.ecart_annonce_pct != null && winner.ecart_annonce_pct < -2)
    reasons.push(`Prix sous-côté de ${Math.abs(winner.ecart_annonce_pct).toFixed(1)}\u00a0% par rapport à l'estimation IA`);
  if (winner.recommandation === 'acheter')
    reasons.push(`Recommandation IA : "Acheter" — opportunité identifiée`);
  if (w.prix && rest.every(o => !o.bien.prix || w.prix <= o.bien.prix)) {
    const cheapest = Math.min(...rest.map(o=>o.bien.prix).filter(Boolean));
    const diff = Math.round((cheapest-w.prix)/cheapest*100);
    if (diff>0) reasons.push(`Prix total ${diff}\u00a0% moins élevé que le bien le plus cher`);
  }
  if (reasons.length===0) reasons.push('Rapport qualité/prix le plus compétitif selon le score calculé');
  return reasons;
}

export default function ComparePage() {
  const [searchParams] = useSearchParams();
  const idsParam = searchParams.get('ids') ?? '';
  const ids = idsParam.split(',').map(Number).filter(n => n > 0);
  const [result,       setResult]       = useState(null);
  const [loading,      setLoading]      = useState(ids.length >= 2);
  const [error,        setError]        = useState(null);
  const [xlsLoading,   setXlsLoading]   = useState(false);
  const [xlsMsg,       setXlsMsg]       = useState(null);

  async function handleExcelExport() {
    setXlsLoading(true);
    setXlsMsg(null);
    try {
      await downloadExcelBiens(ids);
      setXlsMsg({ type: 'success', text: 'Fichier téléchargé !' });
    } catch {
      setXlsMsg({ type: 'error', text: 'Erreur lors de l\'export.' });
    } finally {
      setXlsLoading(false);
      setTimeout(() => setXlsMsg(null), 3000);
    }
  }

  useEffect(() => {
    if (ids.length < 2) return;
    setLoading(true);
    comparerBiens(ids)
      .then(r => setResult(r.data))
      .catch(() => setError('Erreur lors du chargement.'))
      .finally(() => setLoading(false));
  }, [idsParam]);

  const center = { minHeight:'calc(100vh - 64px)', display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', gap:'16px', background:'var(--bg-main)' };

  if (ids.length < 2) return (
    <div style={center}>
      <RiEqualizerLine style={{fontSize:'52px',color:'var(--text-muted)'}}/>
      <p style={{color:'var(--text-secondary)'}}>Sélectionnez au moins 2 biens depuis la page des biens.</p>
      <Link to="/biens" style={{padding:'10px 22px',background:'var(--primary)',color:'#fff',borderRadius:'var(--radius-sm)',fontWeight:600,textDecoration:'none'}}>← Aller aux biens</Link>
    </div>
  );

  if (loading) return (
    <div style={center}>
      <RiLoader4Line style={{fontSize:'44px',color:'var(--primary)',animation:'spin 1s linear infinite'}}/>
      <p style={{color:'var(--text-secondary)'}}>Comparaison en cours…</p>
    </div>
  );

  if (error) return (
    <div style={center}>
      <RiAlertLine style={{fontSize:'44px',color:'var(--danger)'}}/>
      <p style={{color:'var(--text-secondary)'}}>{error}</p>
      <Link to="/biens" style={{padding:'10px 22px',background:'var(--primary)',color:'#fff',borderRadius:'var(--radius-sm)',fontWeight:600,textDecoration:'none'}}>← Retour</Link>
    </div>
  );

  const { classement, meilleur_bien_id, avec_analyse } = result;
  const n = classement.length;
  const bPrix     = Math.min(...classement.map(c=>c.bien.prix).filter(Boolean));
  const bSurface  = Math.max(...classement.map(c=>c.bien.surface).filter(Boolean));
  const bPrixM2   = Math.min(...classement.map(c=>c.bien.prix_m2).filter(Boolean));
  const bScore    = Math.max(...classement.map(c=>c.score_global).filter(Boolean));
  const bRend     = Math.max(...classement.map(c=>c.rendement_net).filter(Boolean));

  return (
    <div style={{background:'var(--bg-main)',minHeight:'100vh'}}>
      <div style={{maxWidth:'1280px',margin:'0 auto',padding:'var(--space-lg) var(--space-lg) var(--space-2xl)'}}>

        <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',flexWrap:'wrap',gap:'12px',marginBottom:'var(--space-lg)'}}>
          <Link to="/biens" style={{display:'inline-flex',alignItems:'center',gap:'6px',color:'var(--text-secondary)',fontSize:'14px',textDecoration:'none'}}>
            <RiArrowLeftLine/> Retour aux biens
          </Link>

          <div style={{display:'flex',alignItems:'center',gap:'10px'}}>
            {xlsMsg && (
              <span style={{fontSize:'13px',fontWeight:600,color:xlsMsg.type==='success'?'var(--success)':'var(--danger)'}}>
                {xlsMsg.text}
              </span>
            )}
            <button
              onClick={handleExcelExport}
              disabled={xlsLoading}
              style={{
                display:'flex',alignItems:'center',gap:'7px',
                padding:'9px 18px',borderRadius:'var(--radius-sm)',
                background: xlsLoading ? 'var(--border)' : '#1d6f42',
                color:'#fff',border:'none',fontSize:'13px',
                fontWeight:700,cursor:xlsLoading?'not-allowed':'pointer',
                transition:'var(--transition-fast)',
                boxShadow:'var(--shadow-sm)',
              }}
            >
              {xlsLoading
                ? <RiLoader4Line style={{animation:'spin 1s linear infinite'}}/>
                : <RiFileExcel2Line style={{fontSize:'16px'}}/>
              }
              {xlsLoading ? 'Génération…' : 'Exporter Excel'}
            </button>
          </div>
        </div>

        <h1 style={{fontFamily:"'Sora',sans-serif",fontSize:'26px',fontWeight:800,marginBottom:'4px'}}>Comparaison de {n} biens</h1>
        <p style={{color:'var(--text-secondary)',fontSize:'14px',marginBottom:'var(--space-xl)'}}>{avec_analyse}/{n} biens avec analyse IA</p>

        {/* Header cards */}
        <div style={{display:'grid',gridTemplateColumns:`repeat(${n},1fr)`,gap:'16px',marginBottom:'var(--space-xl)'}}>
          {classement.map(item => {
            const best = item.bien.id === meilleur_bien_id;
            return (
              <div key={item.bien.id} style={{background:'var(--bg-card)',borderRadius:'var(--radius)',border:`2px solid ${best?'var(--primary)':'var(--border)'}`,overflow:'hidden',boxShadow:best?'var(--shadow-lg)':'var(--shadow-sm)',position:'relative'}}>
                {best && <div style={{position:'absolute',top:'10px',left:'10px',zIndex:10,display:'flex',alignItems:'center',gap:'5px',background:'var(--primary)',color:'#fff',padding:'4px 10px',borderRadius:'100px',fontSize:'11px',fontWeight:800}}><RiTrophyLine/> Meilleur choix</div>}
                <img src={item.bien.photo_principale||FALLBACK} alt={item.bien.titre} style={{width:'100%',height:'150px',objectFit:'cover'}} onError={e=>{e.target.src=FALLBACK}}/>
                <div style={{padding:'12px 14px'}}>
                  <p style={{fontFamily:"'Sora',sans-serif",fontWeight:700,fontSize:'13px',margin:'0 0 4px',overflow:'hidden',display:'-webkit-box',WebkitLineClamp:2,WebkitBoxOrient:'vertical'}}>{item.bien.titre}</p>
                  <p style={{fontSize:'12px',color:'var(--text-muted)',margin:'0 0 8px'}}>{item.bien.ville?.split(',')[0]}</p>
                  <p style={{fontFamily:"'Sora',sans-serif",fontWeight:800,fontSize:'15px',color:'var(--primary)',margin:'0 0 10px'}}>{item.bien.prix?`${Number(item.bien.prix).toLocaleString('fr-MA')} DH`:'—'}</p>
                  <Link to={`/biens/${item.bien.id}`} style={{display:'block',textAlign:'center',padding:'6px',border:'1px solid var(--border)',borderRadius:'var(--radius-sm)',fontSize:'12px',color:'var(--text-secondary)',textDecoration:'none'}}>Voir le détail</Link>
                </div>
              </div>
            );
          })}
        </div>

        {/* ── Pourquoi meilleur choix ? ───────────────────────────────────── */}
        {(() => {
          const winner = classement.find(c => c.bien.id === meilleur_bien_id);
          if (!winner) return null;
          const reasons = generateReasons(winner, classement);
          return (
            <div style={{background:'linear-gradient(135deg,#eef2ff 0%,#f0fdf4 100%)',borderRadius:'var(--radius)',border:'1px solid #c7d2fe',padding:'var(--space-lg)',marginBottom:'var(--space-xl)',boxShadow:'var(--shadow-sm)'}}>
              <div style={{display:'flex',alignItems:'center',gap:'10px',marginBottom:'12px'}}>
                <div style={{width:'36px',height:'36px',borderRadius:'50%',background:'var(--primary)',display:'flex',alignItems:'center',justifyContent:'center',flexShrink:0}}>
                  <RiTrophyLine style={{color:'#fff',fontSize:'18px'}}/>
                </div>
                <div>
                  <p style={{margin:0,fontFamily:"'Sora',sans-serif",fontWeight:800,fontSize:'16px',color:'var(--text-primary)'}}>Pourquoi « {winner.bien.titre?.slice(0,50)}{winner.bien.titre?.length>50?'…':''} » est le meilleur choix ?</p>
                  {winner.a_analyse&&<p style={{margin:'2px 0 0',fontSize:'12px',color:'var(--text-muted)'}}>Basé sur l'analyse IA complète</p>}
                </div>
              </div>
              <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fill,minmax(280px,1fr))',gap:'8px',marginBottom:winner.resume_synthese?'16px':0}}>
                {reasons.map((r,i)=>(
                  <div key={i} style={{display:'flex',alignItems:'flex-start',gap:'8px',background:'rgba(255,255,255,0.7)',padding:'10px 12px',borderRadius:'var(--radius-sm)',border:'1px solid rgba(99,102,241,0.15)'}}>
                    <RiCheckLine style={{color:'#16a34a',fontSize:'16px',flexShrink:0,marginTop:'2px'}}/>
                    <span style={{fontSize:'13px',color:'var(--text-primary)',lineHeight:1.5}}>{r}</span>
                  </div>
                ))}
              </div>
              {winner.resume_synthese&&winner.resume_synthese!=='Aucune analyse disponible pour ce bien.'&&(
                <div style={{background:'rgba(255,255,255,0.8)',borderRadius:'var(--radius-sm)',padding:'12px 14px',border:'1px solid rgba(99,102,241,0.2)'}}>
                  <p style={{fontSize:'11px',fontWeight:700,color:'var(--primary)',textTransform:'uppercase',letterSpacing:'0.05em',marginBottom:'6px'}}>Synthèse IA</p>
                  <p style={{fontSize:'13px',color:'var(--text-secondary)',lineHeight:1.7,margin:0}}>{winner.resume_synthese}</p>
                </div>
              )}
            </div>
          );
        })()}

        {/* Comparison table */}
        <div style={{background:'var(--bg-card)',borderRadius:'var(--radius)',border:'1px solid var(--border)',overflow:'hidden',boxShadow:'var(--shadow-sm)',marginBottom:'var(--space-xl)'}}>
          <table style={{width:'100%',borderCollapse:'collapse'}}>
            <thead>
              <tr style={{background:'var(--bg-main)'}}>
                <th style={{padding:'14px 16px',textAlign:'left',fontSize:'12px',fontWeight:700,color:'var(--text-muted)',textTransform:'uppercase',letterSpacing:'0.05em',width:'20%',borderBottom:'1px solid var(--border)'}}>Critère</th>
                {classement.map(item=>(
                  <th key={item.bien.id} style={{padding:'14px 16px',textAlign:'center',fontSize:'13px',fontWeight:700,color:item.bien.id===meilleur_bien_id?'var(--primary)':'var(--text-primary)',borderBottom:'1px solid var(--border)'}}>
                    {item.bien.titre?.length>30?item.bien.titre.slice(0,30)+'…':item.bien.titre}
                    {item.bien.id===meilleur_bien_id&&<span style={{marginLeft:'6px'}}>🏆</span>}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr><RL>💰 Prix</RL>{classement.map(c=><Cell key={c.bien.id} value={c.bien.prix} suffix=" DH" best={c.bien.prix===bPrix}/>)}</tr>
              <tr><RL>📐 Surface</RL>{classement.map(c=><Cell key={c.bien.id} value={c.bien.surface} suffix=" m²" best={c.bien.surface===bSurface}/>)}</tr>
              <tr><RL>📊 Prix / m²</RL>{classement.map(c=><Cell key={c.bien.id} value={c.bien.prix_m2?Math.round(c.bien.prix_m2):null} suffix=" DH/m²" best={c.bien.prix_m2&&Math.round(c.bien.prix_m2)===Math.round(bPrixM2)}/>)}</tr>
              <tr>
                <RL>⭐ Score IA</RL>
                {classement.map(c=>(
                  <td key={c.bien.id} style={{padding:'12px 14px',textAlign:'center',borderBottom:'1px solid var(--border)',background:c.score_global===bScore?'var(--primary-light)':'transparent'}}>
                    {c.score_global!=null?<span style={{fontWeight:800,fontSize:'16px',color:c.score_global===bScore?'var(--primary)':'var(--text-primary)'}}>{c.score_global.toFixed(1)}<span style={{fontSize:'11px',fontWeight:400,color:'var(--text-muted)'}}>/10</span></span>:<span style={{color:'#aaa',fontSize:'12px'}}>Sans analyse</span>}
                  </td>
                ))}
              </tr>
              <tr><RL>🚪 Pièces</RL>{classement.map(c=><td key={c.bien.id} style={{padding:'12px 14px',textAlign:'center',borderBottom:'1px solid var(--border)',fontSize:'14px',fontWeight:500}}>{c.bien.nb_pieces??<span style={{color:'#aaa'}}>—</span>}</td>)}</tr>
              <tr><RL>🛏 Chambres</RL>{classement.map(c=><td key={c.bien.id} style={{padding:'12px 14px',textAlign:'center',borderBottom:'1px solid var(--border)',fontSize:'14px',fontWeight:500}}>{c.bien.nb_chambres??<span style={{color:'#aaa'}}>—</span>}</td>)}</tr>
              <tr><RL>🏠 Type de bien</RL>{classement.map(c=><td key={c.bien.id} style={{padding:'12px 14px',textAlign:'center',borderBottom:'1px solid var(--border)',fontSize:'13px',fontWeight:500,textTransform:'capitalize'}}>{c.bien.type_bien||<span style={{color:'#aaa'}}>—</span>}</td>)}</tr>
              <tr><RL>🔄 Transaction</RL>{classement.map(c=><td key={c.bien.id} style={{padding:'12px 14px',textAlign:'center',borderBottom:'1px solid var(--border)',fontSize:'13px',fontWeight:500,textTransform:'capitalize'}}>{c.bien.type_transaction||<span style={{color:'#aaa'}}>—</span>}</td>)}</tr>
              <tr><RL>📈 Rendement net</RL>{classement.map(c=><Cell key={c.bien.id} value={c.rendement_net} suffix="%" best={c.rendement_net===bRend}/>)}</tr>
              <tr><RL>💡 Prix/m² estimé</RL>{classement.map(c=><Cell key={c.bien.id} value={c.prix_m2_estime?Math.round(c.prix_m2_estime):null} suffix=" DH/m²" best={false}/>)}</tr>
              <tr>
                <RL>📉 Écart vs estimation</RL>
                {classement.map(c=>(
                  <td key={c.bien.id} style={{padding:'12px 14px',textAlign:'center',borderBottom:'1px solid var(--border)'}}>
                    {c.ecart_annonce_pct!=null
                      ?<span style={{fontWeight:700,fontSize:'13px',color:c.ecart_annonce_pct<0?'#16a34a':c.ecart_annonce_pct>5?'#dc2626':'#ca8a04'}}>{c.ecart_annonce_pct>0?'+':''}{c.ecart_annonce_pct.toFixed(1)} %</span>
                      :<span style={{color:'#aaa'}}>—</span>}
                  </td>
                ))}
              </tr>
              <tr>
                <RL>💼 Rentabilité</RL>
                {classement.map(c=><td key={c.bien.id} style={{padding:'12px 14px',textAlign:'center',borderBottom:'1px solid var(--border)'}}><Badge value={c.verdict_rentabilite} map={VER_CLR}/></td>)}
              </tr>
              <tr>
                <RL>🎯 Recommandation</RL>
                {classement.map(c=><td key={c.bien.id} style={{padding:'12px 14px',textAlign:'center'}}><Badge value={c.recommandation} map={REC_CLR}/></td>)}
              </tr>
            </tbody>
          </table>
        </div>

        {/* Points forts / faibles */}
        {classement.some(c=>c.points_forts?.length||c.points_faibles?.length)&&(
          <>
            <h2 style={{fontFamily:"'Sora',sans-serif",fontSize:'18px',fontWeight:700,marginBottom:'var(--space-md)',display:'flex',alignItems:'center',gap:'8px'}}><RiBarChartLine/> Analyse détaillée</h2>
            <div style={{display:'grid',gridTemplateColumns:`repeat(${n},1fr)`,gap:'16px'}}>
              {classement.map(item=>(
                <div key={item.bien.id} style={{background:'var(--bg-card)',borderRadius:'var(--radius)',border:'1px solid var(--border)',padding:'var(--space-md)',boxShadow:'var(--shadow-sm)'}}>
                  <p style={{fontWeight:700,fontSize:'13px',marginBottom:'12px'}}>{item.bien.titre?.length>40?item.bien.titre.slice(0,40)+'…':item.bien.titre}</p>
                  {item.points_forts?.length>0&&<div style={{marginBottom:'10px'}}>
                    <p style={{fontSize:'11px',fontWeight:700,color:'#16a34a',textTransform:'uppercase',marginBottom:'6px'}}>Points forts</p>
                    {item.points_forts.slice(0,3).map((pt,i)=><div key={i} style={{display:'flex',gap:'6px',fontSize:'12px',color:'var(--text-secondary)',marginBottom:'4px'}}><RiCheckLine style={{color:'#16a34a',flexShrink:0,marginTop:'2px'}}/>{pt}</div>)}
                  </div>}
                  {item.points_faibles?.length>0&&<div>
                    <p style={{fontSize:'11px',fontWeight:700,color:'#dc2626',textTransform:'uppercase',marginBottom:'6px'}}>Points faibles</p>
                    {item.points_faibles.slice(0,3).map((pt,i)=><div key={i} style={{display:'flex',gap:'6px',fontSize:'12px',color:'var(--text-secondary)',marginBottom:'4px'}}><RiCloseLine style={{color:'#dc2626',flexShrink:0,marginTop:'2px'}}/>{pt}</div>)}
                  </div>}
                  {!item.a_analyse&&<p style={{fontSize:'12px',color:'var(--text-muted)',fontStyle:'italic'}}>Aucune analyse IA disponible.</p>}
                </div>
              ))}
            </div>
          </>
        )}

      </div>
      <Footer/>
    </div>
  );
}
