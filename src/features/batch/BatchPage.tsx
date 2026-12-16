import { useEffect, useRef, useState } from 'react';
import { analyzeGame } from '../../lib/analysis/analyzer';
import { analysisSettings } from '../../lib/analysis/strength';
import { loadOpeningBook } from '../../lib/analysis/book';
import { buildReview, computeStaticFacts } from '../../lib/analysis/review';
import type { GameReview } from '../../lib/analysis/types';
import { estimateRemaining, formatDuration, loadBatch, type BatchItem } from '../../lib/batch/queue';
import { parsePgn } from '../../lib/chess/game';
import { userColors } from '../../lib/chesscom/settings';
import type { UciEngine } from '../../lib/engine/engine';
import { startFullEngine } from '../../lib/engine/start';
import { analysisRecord, analysisStore, gameKey } from '../../lib/storage/analyses';
import { syncExercises } from '../../lib/training/sync';
import { useCoach } from '../coach/useCoach';
import { CoachFigure } from '../coach/CoachFigure';
import { Button, LinkButton } from '../ui/Button';
import { StopIcon, TargetIcon, UserIcon } from '../ui/icons';
import { PageHeader, ProgressBar } from '../ui/Layout';

interface BatchPageProps {
  onOpenPgn: (pgn: string) => void;
  onBack: () => void;
}

type ItemState =
  | { status: 'waiting' }
  | { status: 'analyzing'; phase: 'loading' | 'quick' | 'deep'; done: number; total: number }
  | { status: 'done'; key: string; accuracy: string; exercises: number; cached: boolean }
  | { status: 'error'; message: string }
  | { status: 'stopped' };

const HASH_MB = 256;

const formatAccuracy = (value: number | undefined) =>
  value === undefined ? '–' : value.toLocaleString('pt-BR', { maximumFractionDigits: 1 });

/** Precisão de quem treina (ou dos dois, se não dá para saber quem é). */
function accuracyText(review: GameReview): string {
  const colors = userColors(review.headers);
  if (colors.length === 1) return `${formatAccuracy(review.accuracy[colors[0]!])}% de precisão`;
  return `brancas ${formatAccuracy(review.accuracy.w)}% · pretas ${formatAccuracy(review.accuracy.b)}%`;
}

/**
 * Analisa uma fila de partidas, uma por vez, com um motor só. As que já estão
 * no banco local só ganham os exercícios; as outras passam pela análise
 * completa e são salvas como se tivessem sido abertas uma a uma.
 */
export function BatchPage({ onOpenPgn, onBack }: BatchPageProps) {
  const [items] = useState(loadBatch);
  const [states, setStates] = useState<ItemState[]>(() => items.map(() => ({ status: 'waiting' })));
  const [running, setRunning] = useState(items.length > 0);
  const [durations, setDurations] = useState<number[]>([]);
  const [coach] = useCoach();
  const controller = useRef<AbortController | null>(null);

  useEffect(() => {
    if (items.length === 0) return;
    const abort = new AbortController();
    controller.current = abort;
    let engine: UciEngine | undefined;
    const update = (index: number, state: ItemState) =>
      setStates((current) => current.map((item, i) => (i === index ? state : item)));

    (async () => {
      const store = analysisStore();
      const book = await loadOpeningBook();
      const settings = analysisSettings();
      for (const [index, item] of items.entries()) {
        if (abort.signal.aborted) break;
        update(index, { status: 'analyzing', phase: 'loading', done: 0, total: 0 });
        const started = performance.now();
        try {
          const game = parsePgn(item.pgn);
          const key = await gameKey(game);
          const saved = await store.get(key).catch(() => undefined);
          let review: GameReview;
          let cached = false;
          if (saved && saved.evals.length === game.positions.length) {
            review = buildReview(game, computeStaticFacts(game, book), saved.evals);
            cached = true;
          } else {
            engine ??= await startFullEngine(HASH_MB);
            review = await analyzeGame({
              game,
              engine,
              book,
              settings,
              signal: abort.signal,
              onProgress: ({ phase, done, total }) => update(index, { status: 'analyzing', phase, done, total }),
            });
            await store.put(analysisRecord(key, item.pgn, review, Date.now(), settings));
            setDurations((current) => [...current, performance.now() - started]);
          }
          const exercises = await syncExercises(review, key);
          update(index, { status: 'done', key, accuracy: accuracyText(review), exercises, cached });
        } catch (error) {
          if (abort.signal.aborted) {
            update(index, { status: 'stopped' });
            break;
          }
          update(index, { status: 'error', message: (error as Error).message });
        }
      }
      // Uma rodada cancelada (troca de página, Parar) não marca o lote como terminado.
      if (!abort.signal.aborted) setRunning(false);
      engine?.quit();
    })();

    return () => {
      abort.abort();
      engine?.quit();
    };
  }, [items]);

  const stop = () => {
    controller.current?.abort();
    setRunning(false);
  };

  const finished = states.filter((state) => state.status === 'done' || state.status === 'error').length;
  const pending = states.filter((state) => state.status === 'waiting' || state.status === 'analyzing').length;
  const remaining = estimateRemaining(durations, pending);
  // A mesma partida duas vezes na fila tem os mesmos exercícios: conta uma vez.
  const perGame = new Map(states.flatMap((state) => (state.status === 'done' ? [[state.key, state.exercises] as const] : [])));
  const exercises = [...perGame.values()].reduce((sum, count) => sum + count, 0);
  const fraction = items.length ? finished / items.length : 0;

  return (
    <div className="mx-auto max-w-3xl px-6 py-8">
      <PageHeader
        title="Análise em lote"
        onBack={onBack}
        subtitle={
          items.length === 0
            ? 'Nenhuma partida na fila.'
            : `${finished} de ${items.length} partidas${running && remaining !== undefined ? ` · faltam ${formatDuration(remaining)}` : ''}`
        }
      >
        {running && (
          <Button variant="danger" size="sm" icon={StopIcon} onClick={stop}>
            Parar
          </Button>
        )}
      </PageHeader>

      {items.length > 0 && (
        <div className="mb-5 flex items-center gap-4 rounded-card border border-line bg-surface p-4">
          <CoachFigure coach={coach.id} pose={running ? 'analisando' : exercises > 0 ? 'dica' : 'melhor'} size={64} decorative />
          <div className="min-w-0 flex-1">
            <p className="text-sm text-fg">
              {running
                ? 'Deixe esta aba aberta: as partidas são analisadas uma por vez, com o motor completo.'
                : `Pronto! ${finished} ${finished === 1 ? 'partida analisada' : 'partidas analisadas'}, ${exercises} ${exercises === 1 ? 'exercício' : 'exercícios'} no "Refaça seus erros".`}
            </p>
            <ProgressBar className="mt-2" value={fraction} tone={running ? 'info' : 'success'} label="Partidas analisadas" />
            {!running && (
              <div className="mt-3 flex flex-wrap gap-2">
                {exercises > 0 && (
                  <LinkButton variant="primary" size="sm" href="#/treino" icon={TargetIcon}>
                    Treinar
                  </LinkButton>
                )}
                <LinkButton size="sm" href="#/perfil" icon={UserIcon}>
                  Ver seu perfil
                </LinkButton>
              </div>
            )}
          </div>
        </div>
      )}

      <ol className="divide-y divide-line overflow-hidden rounded-card border border-line bg-surface">
        {items.map((item, index) => (
          <BatchRow
            key={item.id}
            item={item}
            state={states[index]!}
            onOpen={running ? undefined : () => onOpenPgn(item.pgn)}
          />
        ))}
      </ol>
    </div>
  );
}

function BatchRow({ item, state, onOpen }: { item: BatchItem; state: ItemState; onOpen?: () => void }) {
  let detail: string;
  let tone = 'text-subtle';
  switch (state.status) {
    case 'waiting':
      detail = 'Na fila';
      tone = 'text-subtle';
      break;
    case 'analyzing':
      detail =
        state.phase === 'loading'
          ? 'Preparando…'
          : `${state.phase === 'quick' ? 'Análise rápida' : 'Refinando'} · ${state.done} de ${state.total}`;
      tone = 'text-info';
      break;
    case 'done':
      detail = `${state.cached ? 'Já estava salva' : 'Analisada'} · ${state.accuracy}${state.exercises ? ` · ${state.exercises} ${state.exercises === 1 ? 'exercício' : 'exercícios'}` : ''}`;
      tone = 'text-success';
      break;
    case 'error':
      detail = `Falhou: ${state.message}`;
      tone = 'text-danger';
      break;
    case 'stopped':
      detail = 'Parada';
      tone = 'text-subtle';
      break;
  }
  const progress = state.status === 'analyzing' && state.total ? state.done / state.total : undefined;
  const content = (
    <>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm text-fg">{item.title}</span>
        <span className={`block truncate text-xs ${tone}`}>{detail}</span>
      </span>
      {progress !== undefined && <ProgressBar className="w-24 shrink-0" value={progress} label={`Progresso: ${item.title}`} />}
    </>
  );
  const canOpen = onOpen && state.status === 'done';
  return (
    <li>
      {canOpen ? (
        <button type="button" onClick={onOpen} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-surface-2">
          {content}
        </button>
      ) : (
        <div className="flex items-center gap-3 px-4 py-3">{content}</div>
      )}
    </li>
  );
}
