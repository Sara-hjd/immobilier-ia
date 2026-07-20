import { v4 as uuidv4 } from 'uuid';

export function useSession() {
  let sessionId = localStorage.getItem('immo_session_id');
  if (!sessionId) {
    sessionId = uuidv4();
    localStorage.setItem('immo_session_id', sessionId);
  }
  return sessionId;
}
