import { COACH_ORDER, COACHES } from '../../lib/coach/coaches';
import { CoachAvatar } from '../mascot/CoachAvatar';
import { useCoach } from './useCoach';

/** Escolha do coach que comenta as partidas: três cartões lado a lado. */
export function CoachPicker() {
  const [current, choose] = useCoach();
  return (
    <section className="mb-6 rounded-2xl border border-stone-800 bg-stone-900 p-6">
      <h2 className="mb-1 text-lg font-semibold text-stone-50">Seu coach</h2>
      <p className="mb-4 text-sm text-stone-400">Quem comenta suas partidas. Todos usam a mesma análise; muda o jeito de explicar.</p>
      <div className="grid gap-3 sm:grid-cols-3" role="radiogroup" aria-label="Coach">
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
              className={`flex flex-col items-center rounded-xl border p-4 text-center transition-colors ${
                selected ? 'border-amber-400 bg-amber-400/10' : 'border-stone-800 hover:border-stone-600 hover:bg-stone-800/50'
              }`}
            >
              <CoachAvatar coach={id} mood={selected ? 'happy' : 'neutral'} size={72} decorative />
              <span className="mt-2 font-semibold text-stone-50">{coach.name}</span>
              <span className="text-xs font-medium text-amber-300/90">{coach.level}</span>
              <span className="mt-1 text-xs leading-snug text-stone-400">{coach.tagline}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
