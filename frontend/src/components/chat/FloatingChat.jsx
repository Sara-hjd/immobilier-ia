import { useState, useRef, useEffect } from 'react';
import { RiBrainLine, RiCloseLine, RiSendPlaneLine, RiRestartLine } from 'react-icons/ri';
import { sendChatMessage } from '../../services/api';

const WELCOME = 'Bonjour\u00a0! Je suis votre assistant IMMO\u2011AI. Posez-moi vos questions sur l\u2019immobilier marocain\u00a0: prix du march\u00e9, rentabilit\u00e9, quartiers, financement\u2026';

const SUGGESTIONS = [
  'Prix moyen \u00e0 Casablanca\u00a0?',
  'Comment calculer la rentabilit\u00e9\u00a0?',
  'Meilleur quartier \u00e0 Rabat\u00a0?',
  'Vaut-il mieux acheter ou louer\u00a0?',
];

export default function FloatingChat() {
  const [open,     setOpen]     = useState(false);
  const [messages, setMessages] = useState([{ role: 'assistant', content: WELCOME }]);
  const [input,    setInput]    = useState('');
  const [sending,  setSending]  = useState(false);
  const [unread,   setUnread]   = useState(0);
  const endRef   = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    if (open) {
      setUnread(0);
      setTimeout(() => inputRef.current?.focus(), 120);
    }
  }, [open]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  const handleSend = async (text) => {
    const msg = (text ?? input).trim();
    if (!msg || sending) return;
    setInput('');
    const newMessages = [...messages, { role: 'user', content: msg }];
    setMessages(newMessages);
    setSending(true);
    try {
      const historique = newMessages.map(m => ({ role: m.role, content: m.content }));
      const res = await sendChatMessage(msg, historique.slice(0, -1));
      setMessages(prev => [...prev, { role: 'assistant', content: res.data.reponse }]);
      if (!open) setUnread(n => n + 1);
    } catch {
      setMessages(prev => [...prev, { role: 'assistant', content: 'D\u00e9sol\u00e9, une erreur est survenue. Veuillez r\u00e9essayer.' }]);
    } finally {
      setSending(false);
    }
  };

  const handleReset = () => setMessages([{ role: 'assistant', content: WELCOME }]);

  return (
    <>
      {/* ── Chat panel ─────────────────────────────────────────────────────── */}
      <div style={{
        position: 'fixed', bottom: '88px', right: '24px', zIndex: 1999,
        width: '390px', maxWidth: 'calc(100vw - 32px)',
        height: open ? '540px' : '0',
        overflow: 'hidden',
        background: 'var(--bg-card)',
        borderRadius: 'var(--radius)',
        border: open ? '1px solid var(--border)' : 'none',
        boxShadow: open ? '0 24px 64px rgba(0,0,0,0.18)' : 'none',
        display: 'flex', flexDirection: 'column',
        transition: 'height 0.3s cubic-bezier(0.4,0,0.2,1), box-shadow 0.3s ease',
        pointerEvents: open ? 'all' : 'none',
      }}>
        {/* Header */}
        <div style={{ padding: '14px 16px', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', gap: '10px', flexShrink: 0, background: 'var(--gradient-card)' }}>
          <div style={{ width: '38px', height: '38px', borderRadius: '50%', background: 'var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <RiBrainLine style={{ color: '#fff', fontSize: '19px' }} />
          </div>
          <div>
            <p style={{ margin: 0, fontFamily: "'Sora', sans-serif", fontWeight: 700, fontSize: '14px', color: 'var(--text-primary)' }}>Assistant IMMO-AI</p>
            <p style={{ margin: 0, fontSize: '11px', color: '#22c55e', display: 'flex', alignItems: 'center', gap: '4px' }}>
              <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#22c55e', display: 'inline-block' }} />
              En ligne
            </p>
          </div>
          <div style={{ marginLeft: 'auto', display: 'flex', gap: '6px' }}>
            <button onClick={handleReset} title="Réinitialiser" style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: 'var(--text-muted)', fontSize: '18px', display: 'flex', alignItems: 'center', padding: '4px', borderRadius: '6px' }}>
              <RiRestartLine />
            </button>
            <button onClick={() => setOpen(false)} style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: 'var(--text-muted)', fontSize: '20px', display: 'flex', alignItems: 'center', padding: '4px', borderRadius: '6px' }}>
              <RiCloseLine />
            </button>
          </div>
        </div>

        {/* Messages */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '14px 14px 8px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {messages.map((msg, i) => (
            <div key={i} style={{ display: 'flex', justifyContent: msg.role === 'user' ? 'flex-end' : 'flex-start', gap: '8px', alignItems: 'flex-end' }}>
              {msg.role === 'assistant' && (
                <div style={{ width: '28px', height: '28px', borderRadius: '50%', background: 'var(--primary-light)', border: '1px solid var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  <RiBrainLine style={{ color: 'var(--primary)', fontSize: '14px' }} />
                </div>
              )}
              <div style={{
                maxWidth: '78%', padding: '10px 14px',
                borderRadius: msg.role === 'user' ? '16px 16px 4px 16px' : '16px 16px 16px 4px',
                background: msg.role === 'user' ? 'var(--primary)' : 'var(--bg-main)',
                border: msg.role === 'assistant' ? '1px solid var(--border)' : 'none',
                color: msg.role === 'user' ? '#fff' : 'var(--text-primary)',
                fontSize: '13.5px', lineHeight: 1.65,
              }}>
                {msg.content}
              </div>
            </div>
          ))}

          {/* Typing indicator */}
          {sending && (
            <div style={{ display: 'flex', gap: '8px', alignItems: 'flex-end' }}>
              <div style={{ width: '28px', height: '28px', borderRadius: '50%', background: 'var(--primary-light)', border: '1px solid var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <RiBrainLine style={{ color: 'var(--primary)', fontSize: '14px' }} />
              </div>
              <div style={{ padding: '10px 16px', borderRadius: '16px 16px 16px 4px', background: 'var(--bg-main)', border: '1px solid var(--border)', display: 'flex', gap: '4px', alignItems: 'center' }}>
                {[0, 0.2, 0.4].map((d, i) => (
                  <span key={i} style={{ width: '6px', height: '6px', borderRadius: '50%', background: 'var(--text-muted)', display: 'inline-block', animation: `bounce 1.2s ${d}s infinite` }} />
                ))}
              </div>
            </div>
          )}
          <div ref={endRef} />
        </div>

        {/* Quick suggestions */}
        {messages.length <= 1 && (
          <div style={{ padding: '0 14px 8px', display: 'flex', gap: '6px', flexWrap: 'wrap', flexShrink: 0 }}>
            {SUGGESTIONS.map(q => (
              <button key={q} onClick={() => handleSend(q)} style={{ padding: '5px 10px', fontSize: '11px', border: '1px solid var(--border)', borderRadius: '100px', background: 'var(--bg-main)', cursor: 'pointer', color: 'var(--text-secondary)', transition: 'var(--transition-fast)', whiteSpace: 'nowrap' }}>
                {q}
              </button>
            ))}
          </div>
        )}

        {/* Input */}
        <form onSubmit={e => { e.preventDefault(); handleSend(); }} style={{ padding: '10px 14px', borderTop: '1px solid var(--border)', display: 'flex', gap: '8px', flexShrink: 0 }}>
          <input
            ref={inputRef}
            value={input}
            onChange={e => setInput(e.target.value)}
            placeholder="Posez votre question immobilière…"
            style={{ flex: 1, padding: '10px 14px', border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)', fontSize: '13.5px', outline: 'none', background: 'var(--bg-main)', fontFamily: "'DM Sans', sans-serif", color: 'var(--text-primary)' }}
          />
          <button
            type="submit"
            disabled={!input.trim() || sending}
            style={{ padding: '10px 14px', background: 'var(--primary)', border: 'none', borderRadius: 'var(--radius-sm)', cursor: !input.trim() || sending ? 'not-allowed' : 'pointer', opacity: !input.trim() || sending ? 0.55 : 1, color: '#fff', display: 'flex', alignItems: 'center', transition: 'opacity 0.2s' }}
          >
            <RiSendPlaneLine style={{ fontSize: '18px' }} />
          </button>
        </form>
      </div>

      {/* ── Floating button ─────────────────────────────────────────────────── */}
      <button
        onClick={() => setOpen(o => !o)}
        style={{
          position: 'fixed', bottom: '24px', right: '24px', zIndex: 2000,
          width: '58px', height: '58px', borderRadius: '50%',
          background: open ? 'var(--text-primary)' : 'var(--primary)',
          border: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center',
          cursor: 'pointer',
          boxShadow: '0 6px 24px rgba(67,97,238,0.45)',
          transition: 'background 0.25s, transform 0.2s',
          transform: open ? 'scale(1.05)' : 'scale(1)',
        }}
        title={open ? 'Fermer' : 'Assistant IA'}
      >
        {open
          ? <RiCloseLine style={{ color: '#fff', fontSize: '26px' }} />
          : <RiBrainLine style={{ color: '#fff', fontSize: '26px' }} />
        }
        {/* Unread badge */}
        {!open && unread > 0 && (
          <span style={{ position: 'absolute', top: '2px', right: '2px', width: '18px', height: '18px', borderRadius: '50%', background: 'var(--danger)', color: '#fff', fontSize: '11px', fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', border: '2px solid #fff' }}>
            {unread}
          </span>
        )}
      </button>

      <style>{`
        @keyframes bounce {
          0%, 60%, 100% { transform: translateY(0); }
          30% { transform: translateY(-5px); }
        }
      `}</style>
    </>
  );
}
