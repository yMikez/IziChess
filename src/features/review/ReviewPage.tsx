import { useEffect, useState } from 'react';
import type { GameReview, MoveReview } from '../../lib/analysis/types';
import type { ParsedGame } from '../../lib/chess/game';
import { BoardPanel } from './BoardPanel';
import { CoachPanel } from './CoachPanel';
import { EvalGraph } from './EvalGraph';
import { MoveList } from './MoveList';
import { PlayerSummary } from './PlayerSummary';
import { useGameAnalysis, type AnalysisState } from './useGameAnalysis';

interface ReviewPageProps {
  game: ParsedGame;
  orientation?: 'white' | 'black';
  onBack: () => void;
}

/** Resumo da revisão lido por scripts de validação (scripts/validate.mjs). */
interface ReviewReport {
  phase: AnalysisState['phase'];
  done: number;
  total: number;
  error?: string;
  accuracy: GameReview['accuracy'];
  opening?: string;
  moves: Array<Partial<MoveReview> & { ply: number; san: string }>;
}

declare global {
  interface Window {
    __izichessReview?: ReviewReport;
  }
}

export function ReviewPage({ game, orientation: initialOrientation = 'white', onBack }: ReviewPageProps) {
  const analysis = useGameAnalysis(game);
  const { review } = analysis;
  const lastPly = review.positions.length - 1;
  const [ply, setPly] = useState(0);
  const [orientation, setOrientation] = useState(initialOrientation);

  const go = (target: number) => setPly(Math.min(lastPly, Math.max(0, target)));

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return;
      const actions: Record<string, () => void> = {
        ArrowLeft: () => setPly((current) => Math.max(0, current - 1)),
        ArrowRight: () => setPly((current) => Math.min(lastPly, current + 1)),
        Home: () => setPly(0),
        End: () => setPly(lastPly),
        f: () => setOrientation((current) => (current === 'white' ? 'black' : 'white')),
      };
      const action = actions[event.key];
      if (action) {
        event.preventDefault();
        action();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lastPly]);

  useEffect(() => {
    window.__izichessReview = {
      phase: analysis.phase,
      done: analysis.done,
      total: analysis.total,
      error: analysis.error,
      accuracy: review.accuracy,
      opening: review.opening?.name,
      moves: review.moves.map((move, index) =>
        move ? { ...move } : { ply: index + 1, san: review.positions[index + 1]!.lastMove!.san },
      ),
    };
  }, [analysis, review]);

  const { headers } = review;

  return (
    <div className="mx-auto max-w-[1400px] px-6 py-6">
      <header className="mb-5 flex flex-wrap items-center gap-x-4 gap-y-2">
        <button
          type="button"
          onClick={onBack}
          className="rounded-lg border border-stone-700 px-3 py-1.5 text-sm text-stone-300 hover:border-stone-500"
        >
          ← Voltar
        </button>
        <div className="min-w-0">
          <h1 className="truncate text-lg font-semibold text-stone-50">
            {headers.White ?? 'Brancas'} × {headers.Black ?? 'Pretas'}
            {headers.Result && headers.Result !== '*' && (
              <span className="ml-2 font-normal text-stone-400">{headers.Result.replace('1/2', '½')}</span>
            )}
          </h1>
          <p className="truncate text-sm text-stone-400">
            {[review.opening && `${review.opening.eco} · ${review.opening.name}`, headers.Event, headers.Date?.replace(/\.\?\?/g, '')]
              .filter(Boolean)
              .join(' · ')}
            {headers.Link?.startsWith('https://www.chess.com/') && (
              <>
                {' · '}
                <a href={headers.Link} target="_blank" rel="noreferrer" className="text-amber-300 hover:underline">
                  ver no chess.com
                </a>
              </>
            )}
          </p>
        </div>
        <AnalysisStatus analysis={analysis} />
      </header>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,auto)_minmax(380px,1fr)]">
        <div className="min-w-0 space-y-4">
          <BoardPanel review={review} ply={ply} orientation={orientation} />
          <div className="flex items-center justify-center gap-2">
            <NavButton label="Início" onClick={() => go(0)}>⏮</NavButton>
            <NavButton label="Lance anterior" onClick={() => go(ply - 1)}>◀</NavButton>
            <NavButton label="Próximo lance" onClick={() => go(ply + 1)}>▶</NavButton>
            <NavButton label="Fim" onClick={() => go(lastPly)}>⏭</NavButton>
            <NavButton
              label="Virar o tabuleiro (F)"
              onClick={() => setOrientation((current) => (current === 'white' ? 'black' : 'white'))}
            >
              ⇅
            </NavButton>
          </div>
          <section className="rounded-2xl border border-stone-800 bg-stone-900 p-4">
            <EvalGraph review={review} selectedPly={ply} onSelect={go} />
          </section>
        </div>

        <div className="min-w-0 space-y-4">
          <CoachPanel review={review} ply={ply} />
          <section className="rounded-2xl border border-stone-800 bg-stone-900 p-3">
            <MoveList review={review} selectedPly={ply} onSelect={go} />
          </section>
          <PlayerSummary review={review} />
        </div>
      </div>
    </div>
  );
}

function AnalysisStatus({ analysis }: { analysis: AnalysisState }) {
  const { phase, done, total, error } = analysis;
  const text = {
    loading: 'Carregando o motor…',
    quick: `Análise rápida · ${done} de ${total} posições`,
    deep: `Refinando os lances importantes · ${done} de ${total}`,
    done: 'Análise completa',
    error: `Falhou: ${error}`,
  }[phase];
  const fraction = phase === 'done' ? 1 : total ? done / total : 0;

  return (
    <div className="ml-auto w-72" role="status">
      <div className={`mb-1 text-right text-xs ${phase === 'error' ? 'text-rose-300' : 'text-stone-400'}`}>{text}</div>
      {phase !== 'error' && (
        <div className="h-1.5 overflow-hidden rounded-full bg-stone-800">
          <div
            className={`h-full transition-[width] ${phase === 'deep' ? 'bg-sky-400' : phase === 'done' ? 'bg-emerald-500' : 'bg-amber-400'}`}
            style={{ width: `${fraction * 100}%` }}
          />
        </div>
      )}
    </div>
  );
}

function NavButton({ label, onClick, children }: { label: string; onClick: () => void; children: string }) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      onClick={onClick}
      className="flex size-10 items-center justify-center rounded-lg border border-stone-700 bg-stone-900 text-stone-200 hover:border-stone-500 hover:bg-stone-800"
    >
      {children}
    </button>
  );
}
