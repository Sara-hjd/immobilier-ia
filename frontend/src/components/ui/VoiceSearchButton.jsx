import { useState } from 'react';
import { RiMicLine, RiStopLine, RiErrorWarningLine, RiVolumeUpLine } from 'react-icons/ri';
import { useToast } from '../../context/ToastContext';
import useVoiceSearch from '../../hooks/useVoiceSearch';

/**
 * Voice Search Button Component
 * Premium modern UI with animations for voice input
 * 
 * @param {Object} props
 * @param {Function} props.onTranscript - Callback when transcript is ready
 * @param {Function} props.onSearch - Callback to trigger search
 * @param {string} props.size - Button size: 'sm' | 'md' | 'lg'
 * @param {string} props.variant - Button variant: 'primary' | 'secondary' | 'ghost'
 */
export default function VoiceSearchButton({ 
  onTranscript, 
  onSearch, 
  size = 'md',
  variant = 'primary',
  showLanguageSelector = true,
  onLanguageChange,
  currentLanguage
}) {
  const [isExpanded, setIsExpanded] = useState(false);
  const { success, error: toastError } = useToast();
  
  const {
    isListening,
    transcript,
    interimTranscript,
    error,
    isSupported,
    language,
    languages,
    changeLanguage,
    startListening,
    stopListening,
    reset,
  } = useVoiceSearch({
    onTranscript: (text) => {
      onTranscript?.(text);
      onSearch?.(text);
      setIsExpanded(false);
      success('Recherche vocale terminée', 2000);
    },
    onStart: () => {
      setIsExpanded(true);
      success('Écoute en cours...', 0);
    },
    onEnd: () => {
      setIsExpanded(false);
    },
    onError: (err) => {
      console.error('Voice search error:', err);
      toastError(err, 4000);
    }
  });

  // Handle transcript completion
  const handleTranscriptComplete = (text) => {
    if (text && text.trim().length > 0) {
      onTranscript?.(text);
      onSearch?.(text);
    }
    reset();
    setIsExpanded(false);
  };

  // Handle language change
  const handleLanguageChange = (newLang) => {
    changeLanguage(newLang);
    onLanguageChange?.(newLang);
  };

  const handleClick = () => {
    if (!isSupported) {
      setError('Votre navigateur ne supporte pas la reconnaissance vocale');
      setTimeout(() => setError(null), 3000);
      return;
    }
    if (isListening) {
      stopListening();
    } else {
      startListening();
    }
  };

  // Size configurations
  const sizeConfig = {
    sm: { width: '32px', height: '32px', iconSize: '14px' },
    md: { width: '40px', height: '40px', iconSize: '18px' },
    lg: { width: '48px', height: '48px', iconSize: '22px' },
  };

  const { width, height, iconSize } = sizeConfig[size];

  // Variant configurations
  const variantConfig = {
    primary: {
      background: isListening ? 'var(--danger)' : 'var(--gradient-primary)',
      hoverBackground: isListening ? 'var(--danger-dark)' : 'var(--primary-dark)',
      color: '#fff',
      border: 'none',
    },
    secondary: {
      background: isListening ? 'var(--danger-light)' : 'var(--bg-card)',
      hoverBackground: isListening ? 'var(--danger)' : 'var(--border)',
      color: isListening ? '#fff' : 'var(--text-primary)',
      border: '1px solid var(--border)',
    },
    ghost: {
      background: 'transparent',
      hoverBackground: 'var(--primary-light)',
      color: isListening ? 'var(--danger)' : 'var(--primary)',
      border: 'none',
    },
  };

  const config = variantConfig[variant];

  return (
    <div style={{ position: 'relative', display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
      {/* Language Selector */}
      {showLanguageSelector && isExpanded && (
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: '4px',
          padding: '4px 8px',
          borderRadius: 'var(--radius-sm)',
          background: 'var(--bg-card)',
          border: '1px solid var(--border)',
          fontSize: '12px',
          animation: 'fadeIn 0.2s ease',
        }}>
          <span style={{ fontSize: '14px' }}>
            {languages.find(l => l.code === language)?.flag || '🌐'}
          </span>
          <select
            value={language}
            onChange={(e) => handleLanguageChange(e.target.value)}
            style={{
              border: 'none',
              background: 'transparent',
              fontSize: '12px',
              fontWeight: 600,
              color: 'var(--text-primary)',
              cursor: 'pointer',
              outline: 'none',
            }}
          >
            {languages.map(lang => (
              <option key={lang.code} value={lang.code}>{lang.label}</option>
            ))}
          </select>
        </div>
      )}

      {/* Main Button Container */}
      <div style={{ position: 'relative', display: 'inline-flex' }}>
        {/* Pulse Animation */}
        {isListening && (
          <>
            <div
              style={{
                position: 'absolute',
                inset: -8,
                borderRadius: '50%',
                background: 'var(--danger)',
                opacity: 0.15,
                animation: 'voicePulse 1.5s ease-in-out infinite',
                zIndex: -1,
              }}
            />
            <div
              style={{
                position: 'absolute',
                inset: -4,
                borderRadius: '50%',
                background: 'var(--danger)',
                opacity: 0.25,
                animation: 'voicePulse 1.5s ease-in-out infinite 0.3s',
                zIndex: -1,
              }}
            />
          </>
        )}

        {/* Main Button */}
        <button
          onClick={handleClick}
          disabled={!isSupported}
          title={isListening ? 'Arrêter l\'écoute' : 'Recherche vocale'}
          style={{
            width,
            height,
            borderRadius: '50%',
            background: config.background,
            color: config.color,
            border: config.border,
            cursor: isSupported ? 'pointer' : 'not-allowed',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: iconSize,
            fontWeight: 600,
            transition: 'var(--transition)',
            boxShadow: isListening 
              ? '0 0 20px rgba(220, 38, 38, 0.4), 0 0 40px rgba(220, 38, 38, 0.2)' 
              : 'var(--shadow-sm)',
            outline: 'none',
            position: 'relative',
            overflow: 'hidden',
          }}
          onMouseEnter={(e) => {
            if (!isListening) {
              e.currentTarget.style.background = config.hoverBackground;
              e.currentTarget.style.transform = 'scale(1.05)';
            }
          }}
          onMouseLeave={(e) => {
            if (!isListening) {
              e.currentTarget.style.background = config.background;
              e.currentTarget.style.transform = 'scale(1)';
            }
          }}
        >
          {isListening ? (
            <RiStopLine style={{ animation: 'pulse 1s ease-in-out infinite' }} />
          ) : (
            <RiMicLine />
          )}
        </button>

        {/* Listening Status */}
        {isListening && (
          <div
            style={{
              position: 'absolute',
              bottom: 'calc(100% + 12px)',
              left: '50%',
              transform: 'translateX(-50%)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '6px',
              whiteSpace: 'nowrap',
              animation: 'fadeInUp 0.3s ease',
              zIndex: 1000,
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                padding: '8px 14px',
                borderRadius: 'var(--radius-sm)',
                background: 'var(--danger)',
                color: '#fff',
                fontSize: '12px',
                fontWeight: 600,
                boxShadow: 'var(--shadow-lg)',
              }}
            >
              <RiVolumeUpLine style={{ animation: 'pulse 0.8s ease-in-out infinite' }} />
              Écoute en cours...
            </div>

            {/* Waveform Animation */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '3px',
                height: '20px',
              }}
            >
              {[...Array(5)].map((_, i) => (
                <div
                  key={i}
                  style={{
                    width: '3px',
                    height: '8px',
                    background: 'var(--danger)',
                    borderRadius: '2px',
                    animation: `waveform 0.8s ease-in-out infinite`,
                    animationDelay: `${i * 0.1}s`,
                  }}
                />
              ))}
            </div>

            {/* Interim Transcript */}
            {interimTranscript && (
              <div
                style={{
                  padding: '6px 12px',
                  borderRadius: 'var(--radius-sm)',
                  background: 'var(--bg-card)',
                  border: '1px solid var(--primary)',
                  color: 'var(--text-primary)',
                  fontSize: '13px',
                  fontWeight: 500,
                  maxWidth: '250px',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  boxShadow: 'var(--shadow-lg)',
                }}
              >
                <span style={{ color: 'var(--primary)', fontWeight: 600 }}>« {interimTranscript} »</span>
              </div>
            )}
          </div>
        )}

        {/* Error Tooltip */}
        {error && !isListening && (
          <div
            style={{
              position: 'absolute',
              bottom: 'calc(100% + 12px)',
              left: '50%',
              transform: 'translateX(-50%)',
              background: 'var(--danger)',
              color: '#fff',
              padding: '8px 12px',
              borderRadius: 'var(--radius-sm)',
              fontSize: '12px',
              fontWeight: 500,
              whiteSpace: 'nowrap',
              boxShadow: 'var(--shadow-lg)',
              zIndex: 1000,
              animation: 'fadeInUp 0.2s ease',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
            }}
          >
            <RiErrorWarningLine />
            {error}
          </div>
        )}
      </div>

      <style>{`
        @keyframes voicePulse {
          0%, 100% {
            transform: scale(1);
            opacity: 0.15;
          }
          50% {
            transform: scale(1.5);
            opacity: 0.05;
          }
        }

        @keyframes pulse {
          0%, 100% {
            opacity: 1;
          }
          50% {
            opacity: 0.5;
          }
        }

        @keyframes waveform {
          0%, 100% {
            height: 8px;
          }
          50% {
            height: 16px;
          }
        }

        @keyframes fadeInUp {
          from {
            opacity: 0;
            transform: translateX(-50%) translateY(8px);
          }
          to {
            opacity: 1;
            transform: translateX(-50%) translateY(0);
          }
        }

        @keyframes fadeIn {
          from {
            opacity: 0;
          }
          to {
            opacity: 1;
          }
        }
      `}</style>
    </div>
  );
}
