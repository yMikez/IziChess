import { useEffect, useMemo, useState } from 'react';
import { exerciseStore } from '../../lib/storage/exercises';
import { dailyQueue, isMastered } from '../../lib/training/exercises';
import { loadPuzzleProgress, savedWeakThemes } from '../../lib/training/puzzles';
import { PUZZLE_THEMES } from '../../lib/training/themes';
import { useCoach } from '../coach/useCoach';
import { CoachFigure } from '../coach/CoachFigure';
import { LinkButton } from '../ui/Button';
import { PuzzlePieceIcon, TargetIcon } from '../ui/icons';

interface Counts {
  reviews: number;
  fresh: number;
  mastered: number;
  total: number;
}

/** O treino do dia: revisões vencidas, erros novos e um tema de problemas. */
export function TrainingCard() {
  const [coach] = useCoach();
  const [counts, setCounts] = useState<Counts | null>(null);
  const weak = useMemo(() => savedWeakThemes()[0], []);
  const puzzleProgress = useMemo(() => loadPuzzleProgress(), []);

  useEffect(() => {
    let active = true;
    exerciseStore()
      .all()
      .then((items) => {
        if (!active) return;
        const today = dailyQueue(items);
        const reviews = today.filter((item) => item.progress.status !== 'new').length;
        setCounts({
          reviews,
          fresh: today.length - reviews,
          mastered: items.filter((item) => isMastered(item.progress)).length,
          total: items.length,
        });
      })
      .catch(() => active && setCounts({ reviews: 0, fresh: 0, mastered: 0, total: 0 }));
    return () => {
      active = false;
    };
  }, []);

  if (!counts) return null;
  const due = counts.reviews + counts.fresh;
  const parts = [
    counts.reviews > 0 && `${counts.reviews} ${counts.reviews === 1 ? 'revisão' : 'revisões'}`,
    counts.fresh > 0 && `${counts.fresh} ${counts.fresh === 1 ? 'erro novo' : 'erros novos'}`,
  ].filter(Boolean);
  const puzzles = weak
    ? { label: `Problemas de ${PUZZLE_THEMES[weak].label.toLowerCase()}`, href: `#/temas/${weak}` }
    : { label: 'Problemas por tema', href: '#/temas' };

  return (
    <section className="flex items-start gap-4 rounded-card border border-line bg-surface p-5">
      <CoachFigure coach={coach.id} pose={due > 0 ? 'dica' : 'melhor'} size={72} decorative />
      <div className="min-w-0 flex-1">
        <h2 className="font-title text-lg font-extrabold text-fg">Treino do dia</h2>
        <p className="mt-1 text-sm text-muted">
          {due > 0
            ? `${parts.join(' e ')} das suas partidas.`
            : counts.total > 0
              ? 'Nenhuma revisão hoje: os erros voltam em 1, 3, 7 e 30 dias.'
              : 'Analise partidas suas: os erros viram exercícios aqui.'}
          {counts.mastered > 0 && ` ${counts.mastered} ${counts.mastered === 1 ? 'dominado' : 'dominados'}.`}
          {weak && ` Tema a treinar: ${PUZZLE_THEMES[weak].label.toLowerCase()}.`}
          {puzzleProgress.played > 0 && (
            <>
              {' '}
              Nível nos problemas: <span className="font-num">{puzzleProgress.rating}</span>.
            </>
          )}
        </p>
        {/* Os botões embaixo do texto: lado a lado, o texto ficava espremido. */}
        <div className="mt-3 flex flex-wrap gap-2">
          {due > 0 && (
            <LinkButton variant="primary" href="#/treino" icon={TargetIcon}>
              Começar
            </LinkButton>
          )}
          <LinkButton variant={due > 0 ? 'secondary' : 'primary'} href={puzzles.href} icon={PuzzlePieceIcon}>
            {puzzles.label}
          </LinkButton>
        </div>
      </div>
    </section>
  );
}
