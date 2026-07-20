import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  RiHeartLine, RiEditLine, RiCheckLine, RiCloseLine,
  RiDeleteBinLine, RiArrowRightLine, RiAlertLine,
} from 'react-icons/ri';
import { getFavoris, removeFavori, updateNoteFavori } from '../services/api';
import BienCard from '../components/immobilier/BienCard';
import EmptyState from '../components/ui/EmptyState';
import Button from '../components/ui/Button';
import Skeleton from '../components/ui/Skeleton';
import Footer from '../components/layout/Footer';

function FavoriSkeleton() {
  return (
    <div style={{ background: 'var(--bg-card)', borderRadius: 'var(--radius)', border: '1px solid var(--border)', overflow: 'hidden' }}>
      <Skeleton height="200px" rounded={false} />
      <div style={{ padding: 'var(--space-md)', display: 'flex', flexDirection: 'column', gap: 'var(--space-sm)' }}>
        <Skeleton height="16px" width="75%" />
        <Skeleton height="13px" width="45%" />
        <Skeleton height="40px" width="100%" />
      </div>
    </div>
  );
}

function NoteEditor({ favori, onSaved, onCancel }) {
  const [value, setValue] = useState(favori.note_personnelle ?? '');
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setSaving(true);
    try {
      await updateNoteFavori(favori.bien_id, value || null);
      onSaved(favori.bien_id, value || null);
    } catch (e) {}
    finally { setSaving(false); }
  };

  return (
    <div style={{ marginTop: 'var(--space-sm)' }}>
      <textarea
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder="Ajouter une note personnelle…"
        rows={3}
        style={{ width: '100%', padding: '10px 12px', border: '1px solid var(--primary)', borderRadius: 'var(--radius-sm)', fontSize: '13px', fontFamily: "'DM Sans', sans-serif", color: 'var(--text-primary)', background: 'var(--bg-card)', outline: 'none', resize: 'vertical' }}
      />
      <div style={{ display: 'flex', gap: 'var(--space-sm)', marginTop: '6px' }}>
        <Button size="sm" loading={saving} icon={<RiCheckLine />} onClick={save}>Enregistrer</Button>
        <Button size="sm" variant="secondary" icon={<RiCloseLine />} onClick={onCancel}>Annuler</Button>
      </div>
    </div>
  );
}

export default function FavorisPage() {
  const [favoris, setFavoris] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [removingIds, setRemovingIds] = useState(new Set());

  useEffect(() => {
    setLoading(true);
    getFavoris()
      .then((res) => setFavoris(res.data ?? []))
      .catch(() => setError('Impossible de charger vos favoris.'))
      .finally(() => setLoading(false));
  }, []);

  const handleRemove = async (bienId) => {
    setRemovingIds((prev) => new Set([...prev, bienId]));
    try {
      await removeFavori(bienId);
      setTimeout(() => {
        setFavoris((prev) => prev.filter((f) => f.bien_id !== bienId));
        setRemovingIds((prev) => { const s = new Set(prev); s.delete(bienId); return s; });
      }, 350);
    } catch (e) {
      setRemovingIds((prev) => { const s = new Set(prev); s.delete(bienId); return s; });
    }
  };

  const handleNoteSaved = (bienId, note) => {
    setFavoris((prev) => prev.map((f) => f.bien_id === bienId ? { ...f, note_personnelle: note } : f));
    setEditingId(null);
  };

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg-main)' }}>
      <div style={{ maxWidth: '1280px', margin: '0 auto', padding: 'var(--space-xl) var(--space-lg)' }}>

        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 'var(--space-xl)', flexWrap: 'wrap', gap: 'var(--space-md)' }}>
          <div>
            <h1 style={{ fontFamily: "'Sora', sans-serif", fontSize: '28px', fontWeight: 800, color: 'var(--text-primary)', marginBottom: '4px' }}>
              Mes favoris
            </h1>
            <p style={{ color: 'var(--text-secondary)', fontSize: '15px', margin: 0 }}>
              {loading ? 'Chargement…' : `${favoris.length} bien${favoris.length > 1 ? 's' : ''} sauvegardé${favoris.length > 1 ? 's' : ''}`}
            </p>
          </div>
          <Link to="/biens" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '10px 18px', borderRadius: 'var(--radius-sm)', background: 'var(--gradient-primary)', color: '#fff', fontWeight: 600, fontSize: '14px', textDecoration: 'none' }}>
            Explorer d'autres biens <RiArrowRightLine />
          </Link>
        </div>

        {/* Error */}
        {error && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: 'var(--space-md)', borderRadius: 'var(--radius-sm)', background: 'var(--danger-light)', border: '1px solid var(--danger)', color: 'var(--danger)', marginBottom: 'var(--space-lg)', fontSize: '14px' }}>
            <RiAlertLine /> {error}
          </div>
        )}

        {/* Loading */}
        {loading ? (
          <div className="row g-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="col-12 col-sm-6 col-lg-4"><FavoriSkeleton /></div>
            ))}
          </div>
        ) : favoris.length === 0 ? (
          <EmptyState
            icon={<RiHeartLine />}
            title="Aucun favori pour l'instant"
            subtitle="Explorez les biens et cliquez sur le ❤️ pour sauvegarder ceux qui vous intéressent."
            action={<Link to="/biens"><Button icon={<RiArrowRightLine />}>Explorer les biens</Button></Link>}
          />
        ) : (
          <div className="row g-3">
            {favoris.map((favori) => {
              const isRemoving = removingIds.has(favori.bien_id);
              return (
                <div
                  key={favori.id}
                  className="col-12 col-sm-6 col-lg-4"
                  style={{ opacity: isRemoving ? 0 : 1, transform: isRemoving ? 'scale(0.95)' : 'scale(1)', transition: 'opacity 0.35s ease, transform 0.35s ease' }}
                >
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-sm)', height: '100%' }}>
                    <BienCard bien={favori.bien} isFavori={true} onToggleFavori={() => handleRemove(favori.bien_id)} />

                    {/* Note section */}
                    <div style={{ background: 'var(--bg-card)', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border)', padding: 'var(--space-md)' }}>
                      {editingId === favori.bien_id ? (
                        <NoteEditor
                          favori={favori}
                          onSaved={handleNoteSaved}
                          onCancel={() => setEditingId(null)}
                        />
                      ) : (
                        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 'var(--space-sm)' }}>
                          <div style={{ flex: 1, minWidth: 0 }}>
                            {favori.note_personnelle ? (
                              <p style={{ fontSize: '13px', color: 'var(--text-secondary)', margin: 0, lineHeight: 1.5, overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>
                                "{favori.note_personnelle}"
                              </p>
                            ) : (
                              <p style={{ fontSize: '13px', color: 'var(--text-muted)', margin: 0, fontStyle: 'italic' }}>Aucune note</p>
                            )}
                          </div>
                          <div style={{ display: 'flex', gap: '4px', flexShrink: 0 }}>
                            <button
                              onClick={() => setEditingId(favori.bien_id)}
                              title="Modifier la note"
                              style={{ width: '30px', height: '30px', border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)', background: 'var(--bg-main)', color: 'var(--text-secondary)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '14px', transition: 'var(--transition-fast)' }}
                            >
                              <RiEditLine />
                            </button>
                            <button
                              onClick={() => handleRemove(favori.bien_id)}
                              title="Retirer des favoris"
                              style={{ width: '30px', height: '30px', border: '1px solid var(--danger-light)', borderRadius: 'var(--radius-sm)', background: 'var(--danger-light)', color: 'var(--danger)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '14px', transition: 'var(--transition-fast)' }}
                            >
                              <RiDeleteBinLine />
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
      <Footer />
    </div>
  );
}
