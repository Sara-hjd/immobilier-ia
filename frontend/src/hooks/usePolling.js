import { useState, useEffect, useRef } from 'react';
import { getAnalyseStatus } from '../services/api';

export function usePolling(analyseId, onComplete) {
  const [status, setStatus] = useState('en_attente');
  const intervalRef = useRef(null);

  useEffect(() => {
    if (!analyseId) return;

    intervalRef.current = setInterval(async () => {
      try {
        const res = await getAnalyseStatus(analyseId);
        setStatus(res.data.statut);
        if (res.data.statut === 'terminé' || res.data.statut === 'erreur') {
          clearInterval(intervalRef.current);
          if (onComplete) onComplete(res.data);
        }
      } catch (e) {
        clearInterval(intervalRef.current);
      }
    }, 2500);

    return () => clearInterval(intervalRef.current);
  }, [analyseId]);

  return status;
}
