import { COACH_ORDER, COACHES } from '../../lib/coach/coaches';
import { CoachAvatar } from '../mascot/CoachAvatar';
import { Card, choiceClass } from '../ui/Layout';
import { useCoach } from './useCoach';

/** Escolha do coach que comenta as partidas: três cartões lado a lado. */
export function CoachPicker() {
  const [current, choose] = useCoach();
  return (
    <Card title="Seu coach" description="Quem comenta suas partidas. Todos usam a mesma análise; muda o jeito de explicar.">
      <div className="grid gap-3 half:grid-cols-3" role="radiogroup" aria-label="Coach">
        {COACH_ORDER.map((id) => {
          const coach = COACHES[id];
          const selected = current.id === id;
          return (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => choose(id)}
              className={choiceClass(selected, 'flex flex-col items-center text-center')}
            >
              <CoachAvatar coach={id} mood={selected ? 'happy' : 'neutral'} size={72} decorative />
              <span className="mt-2 text-md font-semibold text-fg">{coach.name}</span>
              <span className="text-sm font-semibold text-muted">{coach.level}</span>
              <span className="mt-1 text-sm leading-snug text-subtle">{coach.tagline}</span>
            </button>
          );
        })}
      </div>
    </Card>
  );
}
