import { useState, useEffect, useCallback, useRef } from 'react';

const LANGUAGES = [
  { code: 'fr-FR', label: 'Français', flag: '🇫🇷' },
  { code: 'en-US', label: 'English', flag: '🇬🇧' },
  { code: 'ar-MA', label: 'العربية', flag: '🇲🇦' },
];

const STORAGE_KEY = 'voice_search_language';

/**
 * Custom hook for voice search using Web Speech API
 * Handles speech recognition with multilingual support and toast notifications
 * 
 * @param {Object} options
 * @param {Function} options.onTranscript - Callback when transcript is ready
 * @param {Function} options.onStart - Callback when listening starts
 * @param {Function} options.onEnd - Callback when listening ends
 * @param {Function} options.onError - Callback when error occurs
 * 
 * @returns {Object} Voice search state and controls
 */
export default function useVoiceSearch({ onTranscript, onStart, onEnd, onError } = {}) {
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [interimTranscript, setInterimTranscript] = useState('');
  const [error, setError] = useState(null);
  const [isSupported, setIsSupported] = useState(true);
  const [language, setLanguage] = useState(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved || 'fr-FR';
  });
  
  const recognitionRef = useRef(null);
  const finalTranscriptRef = useRef('');
  const restartTimeoutRef = useRef(null);
  const silenceTimeoutRef = useRef(null);

  // Change language and update recognition
  const changeLanguage = useCallback((newLang) => {
    setLanguage(newLang);
    localStorage.setItem(STORAGE_KEY, newLang);
    
    if (recognitionRef.current) {
      recognitionRef.current.lang = newLang;
    }
    
    return newLang;
  }, []);

  // Initialize Speech Recognition
  useEffect(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    
    if (!SpeechRecognition) {
      setIsSupported(false);
      setError('Votre navigateur ne supporte pas la reconnaissance vocale.');
      return;
    }

    recognitionRef.current = new SpeechRecognition();
    recognitionRef.current.lang = language;
    recognitionRef.current.continuous = false;
    recognitionRef.current.interimResults = true;
    recognitionRef.current.maxAlternatives = 1;

    // Event handlers
    recognitionRef.current.onstart = () => {
      console.log('Voice recognition started');
      setIsListening(true);
      setError(null);
      onStart?.();
    };

    recognitionRef.current.onend = () => {
      console.log('Voice recognition ended');
      setIsListening(false);
      
      // Clear any pending restart
      if (restartTimeoutRef.current) {
        clearTimeout(restartTimeoutRef.current);
      }
      
      // Clear silence timeout
      if (silenceTimeoutRef.current) {
        clearTimeout(silenceTimeoutRef.current);
      }
      
      // Set final transcript when recognition ends
      const final = finalTranscriptRef.current;
      if (final && final.trim().length > 0) {
        setTranscript(final);
        setInterimTranscript('');
        onTranscript?.(final);
      }
      
      onEnd?.();
    };

    recognitionRef.current.onresult = (event) => {
      console.log('Voice recognition result event:', event);
      let interim = '';
      let final = '';

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        console.log('Result:', result, 'isFinal:', result.isFinal, 'transcript:', result[0].transcript);
        
        if (result.isFinal) {
          final += result[0].transcript;
        } else {
          interim += result[0].transcript;
        }
      }

      // Update final transcript ref
      if (final) {
        finalTranscriptRef.current = final;
      }
      
      // Set interim results for visual feedback
      setInterimTranscript(interim);
      
      // Set transcript (interim + final)
      setTranscript(final || interim);
      
      // Reset silence timeout when we get results
      if (silenceTimeoutRef.current) {
        clearTimeout(silenceTimeoutRef.current);
      }
      
      // Auto-restart if we have interim results and not final yet
      if (interim && !final && isListening) {
        silenceTimeoutRef.current = setTimeout(() => {
          if (isListening && recognitionRef.current) {
            try {
              recognitionRef.current.start();
            } catch (e) {
              console.log('Auto-restart failed:', e);
            }
          }
        }, 1000);
      }
      
      console.log('Voice recognition:', { final, interim });
    };

    recognitionRef.current.onerror = (event) => {
      console.log('Voice recognition error:', event.error);
      setIsListening(false);
      
      const errorMessages = {
        'no-speech': 'Aucune parole détectée. Réessayez.',
        'audio-capture': 'Aucun microphone trouvé. Vérifiez votre périphérique.',
        'not-allowed': 'Accès au microphone refusé. Autorisez l\'accès dans votre navigateur.',
        'network': 'Erreur réseau. Vérifiez votre connexion.',
        'aborted': 'Reconnaissance vocale interrompue.',
        'audio-hub': 'Problème avec le hub audio.',
        'default': 'Erreur inconnue. Réessayez.',
      };

      const errorMessage = errorMessages[event.error] || `Erreur: ${event.error}`;
      setError(errorMessage);
      onError?.(errorMessage);
    };

    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.abort();
      }
      if (restartTimeoutRef.current) {
        clearTimeout(restartTimeoutRef.current);
      }
      if (silenceTimeoutRef.current) {
        clearTimeout(silenceTimeoutRef.current);
      }
    };
  }, [language, isListening, onStart, onEnd, onError, onTranscript]);

  /**
   * Start voice recognition
   */
  const startListening = useCallback(() => {
    if (!recognitionRef.current) return;
    
    try {
      finalTranscriptRef.current = '';
      setTranscript('');
      setInterimTranscript('');
      setError(null);
      
      if (restartTimeoutRef.current) {
        clearTimeout(restartTimeoutRef.current);
      }
      if (silenceTimeoutRef.current) {
        clearTimeout(silenceTimeoutRef.current);
      }
      
      recognitionRef.current.lang = language;
      recognitionRef.current.start();
    } catch (err) {
      console.error('Start listening error:', err);
      setError('Impossible de démarrer la reconnaissance vocale.');
      onError?.('Impossible de démarrer la reconnaissance vocale.');
    }
  }, [language, onError]);

  /**
   * Stop voice recognition
   */
  const stopListening = useCallback(() => {
    if (!recognitionRef.current) return;
    
    try {
      if (restartTimeoutRef.current) {
        clearTimeout(restartTimeoutRef.current);
      }
      if (silenceTimeoutRef.current) {
        clearTimeout(silenceTimeoutRef.current);
      }
      
      recognitionRef.current.stop();
    } catch (err) {
      console.error('Stop listening error:', err);
      setError('Impossible d\'arrêter la reconnaissance vocale.');
      onError?.('Impossible d\'arrêter la reconnaissance vocale.');
    }
  }, [onError]);

  /**
   * Reset voice search state
   */
  const reset = useCallback(() => {
    finalTranscriptRef.current = '';
    setTranscript('');
    setInterimTranscript('');
    setError(null);
    setIsListening(false);
    
    if (restartTimeoutRef.current) {
      clearTimeout(restartTimeoutRef.current);
    }
    if (silenceTimeoutRef.current) {
      clearTimeout(silenceTimeoutRef.current);
    }
  }, []);

  return {
    isListening,
    transcript,
    interimTranscript,
    error,
    isSupported,
    language,
    languages: LANGUAGES,
    changeLanguage,
    startListening,
    stopListening,
    reset,
  };
}

export { LANGUAGES };
