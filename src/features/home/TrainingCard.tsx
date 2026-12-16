import { useEffect, useState } from 'react';
import { exerciseStore } from '../../lib/storage/exercises';
import { Pocoto } from '../mascot/Pocoto';

/** Chamada para o "Refaça seus erros": quantos exercícios esperam. */
export function TrainingCard() {
  const [counts, setCounts] = useState<{ pending: number; solved: number } | null>(null);

  useEffect(() => {
    let active = true;
    exerciseStore()
      .all()
      .then((items) => {
        if (!active) return;
        const solved = items.filter((item) => item.progress.status === 'solved').length;
        setCounts({ pending: items.length - solved, solved });
      })
      .catch(() => active && setCounts(null));
    return () => {
      active = false;
    };
  }, []);

  if (!counts || counts.pending + counts.solved === 0) return null;

  return (
    <section className="mb-6 flex items-center gap-4 rounded-2xl border border-amber-400/30 bg-stone-900 p-5">
      <Pocoto mood={counts.pending > 0 ? 'thinking' : 'happy'} size={64} decorative />
      <div className="min-w-0 flex-1">
        <h2 className="text-lg font-semibold text-stone-50">Refaça seus erros</h2>
        <p className="text-sm text-stone-400">
          {counts.pending > 0
            ? `${counts.pending} ${counts.pending === 1 ? 'posição espera' : 'posições esperam'} o lance certo.`
            : 'Você resolveu todos. Analise mais partidas para ganhar exercícios novos.'}
          {counts.solved > 0 && ` ${counts.solved} já ${counts.solved === 1 ? 'resolvido' : 'resolvidos'}.`}
        </p>
      </div>
      {counts.pending > 0 && (
        <a
          href="#/treino"
          className="rounded-lg bg-amber-400 px-4 py-2 font-semibold text-stone-900 hover:bg-amber-300"
        >
          Treinar
        </a>
      )}
    </section>
  );
}
