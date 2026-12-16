import { coachById, DEFAULT_COACH, type Coach, type CoachId } from './coaches';

const COACH_KEY = 'izichess:coach';
/** Avisa as outras partes da página (e outras abas, pelo evento storage) que o coach mudou. */
export const COACH_EVENT = 'izichess:coach-change';

export function savedCoach(): Coach {
  try {
    return coachById(localStorage.getItem(COACH_KEY));
  } catch {
    return coachById(DEFAULT_COACH);
  }
}

export function saveCoach(id: CoachId): void {
  localStorage.setItem(COACH_KEY, id);
  window.dispatchEvent(new Event(COACH_EVENT));
}

export function isCoachKey(key: string | null): boolean {
  return key === COACH_KEY;
}
