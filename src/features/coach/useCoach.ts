import { useEffect, useState } from 'react';
import type { Coach, CoachId } from '../../lib/coach/coaches';
import { COACH_EVENT, isCoachKey, saveCoach, savedCoach } from '../../lib/coach/preference';

/** O coach escolhido, sempre em dia com a escolha feita em qualquer lugar da extensão. */
export function useCoach(): [Coach, (id: CoachId) => void] {
  const [coach, setCoach] = useState(savedCoach);

  useEffect(() => {
    const refresh = () => setCoach(savedCoach());
    const onStorage = (event: StorageEvent) => isCoachKey(event.key) && refresh();
    window.addEventListener(COACH_EVENT, refresh);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(COACH_EVENT, refresh);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  return [coach, saveCoach];
}
