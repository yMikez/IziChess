import { useEffect, useMemo, useState } from 'react';
import type { GameReview, MoveReview } from '../../lib/analysis/types';
import type { ParsedGame } from '../../lib/chess/game';
import { playLine, type LinePosition } from '../../lib/chess/notation';
import type { ShowLine } from '../../lib/coach/explain';
import { gamePhases, keyMoments, nextMoment, phaseAccuracy, summarizeGame } from '../../lib/coach/moments';
import { syncExercises } from '../../lib/training/sync';
import { BoardPanel } from './BoardPanel';
import { CoachPanel } from './CoachPanel';
import { EvalGraph } from './EvalGraph';
import { ExportPanel } from './ExportPanel';
import { MoveList } from './MoveList';
import { PlayerSummary } from './PlayerSummary';
import { STRENGTHS } from '../../lib/analysis/strength';
import { useGameAnalysis, type AnalysisState, type Reanalyze } from './useGameAnalysis';

interface ReviewPageProps {
  game: ParsedGame;
  /** O PGN original, guardado com a análise para reabrir pelo histórico. */
  pgn: string;
  orientation?: 'white' | 'black';
  onBack: () => void;
}

/** Resumo da revisão lido por scripts de validação (scripts/validate.mjs). */
interface ReviewReport {
  phase: AnalysisState['phase'];
  fromCache: boolean;
  done: number;
  total: number;
  error?: string;
  accuracy: GameReview['accuracy'];
  opening?: string;
  moves: Array<Partial<MoveReview> & { ply: number; san: string }>;
  summary: string[];
  moments: number[];
  phases?: ReturnType<typeof phaseAccuracy>;
}

declare global {
  interface Window {
    __izichessReview?: ReviewReport;
  }
}

export function ReviewPage({ game, pgn, orientation: initialOrientation = 'white', onBack }: ReviewPageProps) {
  const analysis = useGameAnalysis(game, pgn);
  const { review } = analysis;
  const lastPly = review.positions.length - 1;
  const [ply, setPly] = useState(0);
  const [orientation, setOrientation] = useState(initialOrientation);
  // Variante sendo mostrada no tabuleiro (uma linha do coach), por cima da partida.
  const [variant, setVariant] = useState<Variant | null>(null);
  const insights = useMemo(() => {
    const lastBook = review.moves.reduce((last, move) => (move?.classification === 'book' ? move.ply : last), 0);
    const moments = keyMoments(review);
    const phases = phaseAccuracy(review, gamePhases(review.positions, lastBook));
    return { moments, phases, summary: summarizeGame(review, moments, phases) };
  }, [review]);
  // Análise pronta: os erros de quem treina viram exercícios do "Refaça seus erros".
  const [exerciseCount, setExerciseCount] = useState(0);
  const { phase, gameKey: key } = analysis;
  useEffect(() => {
    if (phase !== 'done' || !key) return;
    let current = true;
    syncExercises(review, key)
      .then((count) => current && setExerciseCount(count))
      .catch((error) => console.warn('[IziChess] não deu para guardar os exercícios', error));
    return () => {
      current = false;
    };
  }, [phase, key, review]);

  const goToNextMoment = () => {
    const next = nextMoment(insights.moments, ply);
    if (next) go(next.ply);
  };

  const go = (target: number) => {
    setVariant(null);
    setPly(Math.min(lastPly, Math.max(0, target)));
  };
  const showLine = (line: ShowLine) =>
    setVariant({ line, positions: playLine(line.fen, line.moves), step: 0, playing: true });
  const stepVariant = (delta: number) =>
    setVariant((current) =>
      current && { ...current, playing: false, step: Math.min(current.positions.length, Math.max(0, current.step + delta)) },
    );

  // Toca a variante sozinha, um lance por vez.
  useEffect(() => {
    if (!variant?.playing || variant.step >= variant.positions.length) return;
    const timer = setTimeout(
      () => setVariant((current) => current && { ...current, step: current.step + 1 }),
      variant.step === 0 ? 450 : 950,
    );
    return () => clearTimeout(timer);
  }, [variant]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return;
      const inVariant = variant !== null;
      const actions: Record<string, () => void> = inVariant
        ? {
            ArrowLeft: () => stepVariant(-1),
            ArrowRight: () => stepVariant(1),
            Escape: () => setVariant(null),
          }
        : {
            ArrowLeft: () => setPly((current) => Math.max(0, current - 1)),
            ArrowRight: () => setPly((current) => Math.min(lastPly, current + 1)),
            Home: () => setPly(0),
            End: () => setPly(lastPly),
            m: goToNextMoment,
            M: goToNextMoment,
          };
      actions.f = () => setOrientation((current) => (current === 'white' ? 'black' : 'white'));
      const action = actions[event.key];
      if (action) {
        event.preventDefault();
        action();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lastPly, variant, insights, ply]);

  useEffect(() => {
    window.__izichessReview = {
      phase: analysis.phase,
      fromCache: analysis.savedAt !== undefined,
      done: analysis.done,
      total: analysis.total,
      error: analysis.error,
      accuracy: review.accuracy,
      opening: review.opening?.name,
      moves: review.moves.map((move, index) =>
        move ? { ...move } : { ply: index + 1, san: review.positions[index + 1]!.lastMove!.san },
      ),
      summary: insights.summary,
      moments: insights.moments.map((moment) => moment.ply),
      phases: insights.phases,
    };
  }, [analysis, review, insights]);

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
        {exerciseCount > 0 && key && (
          <a
            href={`#/treino/${key}`}
            className="rounded-lg border border-amber-400/50 px-3 py-1.5 text-sm text-amber-200 hover:border-amber-300"
            title="Volte às posições dos seus erros e ache o lance certo"
          >
            Refaça seus erros ({exerciseCount})
          </a>
        )}
        <AnalysisStatus analysis={analysis} />
      </header>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,auto)_minmax(380px,1fr)]">
        <div className="min-w-0 space-y-4">
          <BoardPanel review={review} ply={ply} orientation={orientation} variant={variantBoard(variant)} />
          {variant ? (
            <VariantBar variant={variant} onStep={stepVariant} onClose={() => setVariant(null)} />
          ) : (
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
              {insights.moments.length > 0 && (
                <button
                  type="button"
                  onClick={goToNextMoment}
                  title="Próximo momento-chave (M)"
                  className="flex h-10 items-center gap-2 rounded-lg border border-amber-400/40 bg-stone-900 px-3 text-sm text-amber-200 hover:border-amber-300 hover:bg-stone-800"
                >
                  <span aria-hidden>⚑</span>
                  Próximo momento-chave
                </button>
              )}
            </div>
          )}
          <section className="rounded-2xl border border-stone-800 bg-stone-900 p-4">
            <EvalGraph review={review} selectedPly={ply} onSelect={go} />
          </section>
        </div>

        <div className="min-w-0 space-y-4">
          <CoachPanel
            review={review}
            ply={ply}
            summary={insights.summary}
            moments={insights.moments}
            activeLine={variant?.line}
            onShowLine={showLine}
            onSelectPly={go}
          />
          <section className="rounded-2xl border border-stone-800 bg-stone-900 p-3">
            <MoveList review={review} selectedPly={ply} onSelect={go} />
          </section>
          <PlayerSummary review={review} phases={insights.phases} />
          {analysis.phase === 'done' && <ExportPanel review={review} />}
        </div>
      </div>
    </div>
  );
}

interface Variant {
  line: ShowLine;
  positions: LinePosition[];
  /** 0 = posição de partida da linha; N = depois do N-ésimo lance. */
  step: number;
  playing: boolean;
}

function variantBoard(variant: Variant | null) {
  if (!variant) return undefined;
  const current = variant.step > 0 ? variant.positions[variant.step - 1] : undefined;
  return { fen: current?.fen ?? variant.line.fen, lastMove: current?.uci };
}

function VariantBar({ variant, onStep, onClose }: { variant: Variant; onStep: (delta: number) => void; onClose: () => void }) {
  const { line, positions, step } = variant;
  return (
    <div className="flex items-center gap-2 rounded-xl border border-sky-500/40 bg-sky-500/10 px-3 py-2 text-sm">
      <span className="min-w-0 flex-1 truncate text-sky-100">
        <span className="font-semibold">Variante</span> · {line.label}
        <span className="ml-2 text-sky-300/80 tabular-nums">
          {step}/{positions.length}
          {step > 0 && ` · ${positions[step - 1]!.san}`}
        </span>
      </span>
      <NavButton label="Lance anterior da variante" onClick={() => onStep(-1)}>◀</NavButton>
      <NavButton label="Próximo lance da variante" onClick={() => onStep(1)}>▶</NavButton>
      <button
        type="button"
        onClick={onClose}
        className="rounded-lg border border-stone-700 bg-stone-900 px-3 py-2 text-stone-200 hover:border-stone-500"
      >
        Voltar à partida (Esc)
      </button>
    </div>
  );
}

const savedDate = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

function AnalysisStatus({ analysis }: { analysis: AnalysisState & { reanalyze: Reanalyze } }) {
  const { phase, done, total, error, savedAt, strength } = analysis;
  // A força só aparece quando foge do padrão.
  const strengthText = strength && strength !== 'standard' ? ` · ${STRENGTHS[strength].label.toLowerCase()}` : '';
  const text = {
    loading: 'Carregando o motor…',
    quick: `Análise rápida · ${done} de ${total} posições`,
    deep: `Refinando os lances importantes · ${done} de ${total}`,
    done: (savedAt ? `Análise salva em ${savedDate.format(savedAt).replace('.', '')}` : 'Análise completa') + strengthText,
    error: `Falhou: ${error}`,
  }[phase];
  const fraction = phase === 'done' ? 1 : total ? done / total : 0;

  return (
    <div className="ml-auto w-96 max-w-full" role="status">
      <div className={`mb-1 flex justify-end gap-x-2 text-xs ${phase === 'error' ? 'text-rose-300' : 'text-stone-400'}`}>
        <span>{text}</span>
        {phase === 'done' && strength !== 'deep' && (
          <button
            type="button"
            onClick={() => analysis.reanalyze('deep')}
            title="Roda o Stockfish de novo nesta partida, pensando o dobro em cada posição"
            className="shrink-0 whitespace-nowrap text-amber-300 hover:underline"
          >
            Analisar mais fundo
          </button>
        )}
        {phase === 'error' && (
          <button
            type="button"
            onClick={() => analysis.reanalyze()}
            title="Roda o Stockfish de novo nesta partida"
            className="text-amber-300 hover:underline"
          >
            Analisar de novo
          </button>
        )}
      </div>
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
