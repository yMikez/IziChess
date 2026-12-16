import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { GameReview, MoveReview } from '../../lib/analysis/types';
import type { ParsedGame } from '../../lib/chess/game';
import { formatLine, playLine, type LinePosition } from '../../lib/chess/notation';
import type { ShowLine } from '../../lib/coach/explain';
import { gamePhases, keyMoments, nextMoment, phaseAccuracy, summarizeGame } from '../../lib/coach/moments';
import { syncExercises } from '../../lib/training/sync';
import { formatBarScore } from '../../lib/eval/score';
import { useEngineCheck } from '../training/useEngineCheck';
import { playFree } from '../ui/moveInput';
import { playMoveSound, playSound } from '../ui/sound';
import { BoardPanel } from './BoardPanel';
import { CoachPanel } from './CoachPanel';
import { EvalGraph } from './EvalGraph';
import { ExportPanel } from './ExportPanel';
import { MoveList } from './MoveList';
import { PlayerSummary } from './PlayerSummary';
import { STRENGTHS } from '../../lib/analysis/strength';
import { Button, IconButton, LinkButton } from '../ui/Button';
import {
  ArrowLeftIcon,
  ArrowSquareOutIcon,
  ArrowsDownUpIcon,
  CaretDownIcon,
  CaretLeftIcon,
  CaretRightIcon,
  FlagIcon,
  SkipBackIcon,
  SkipForwardIcon,
  TargetIcon,
  XIcon,
} from '../ui/icons';
import { ProgressBar } from '../ui/Layout';
import { FULL_QUERY, useMediaQuery } from '../ui/useMediaQuery';
import { useGameAnalysis, type AnalysisState, type Reanalyze } from './useGameAnalysis';

interface ReviewPageProps {
  game: ParsedGame;
  /** O PGN original, guardado com a análise para reabrir pelo histórico. */
  pgn: string;
  /** O lado de quem treina, quando a partida é dele: o tabuleiro abre desse lado. */
  side?: 'white' | 'black';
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

export function ReviewPage({ game, pgn, side, onBack }: ReviewPageProps) {
  const analysis = useGameAnalysis(game, pgn);
  const full = useMediaQuery(FULL_QUERY);
  const { review } = analysis;
  const lastPly = review.positions.length - 1;
  const [ply, setPly] = useState(0);
  const [orientation, setOrientation] = useState<'white' | 'black'>(side ?? 'white');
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
  /**
   * Um lance seu no tabuleiro: abre uma linha sua a partir da posição mostrada
   * (da partida ou de uma variante, cortando o que vinha depois).
   */
  const playOwn = (from: string, to: string): boolean => {
    const shown = variantBoard(variant)?.fen ?? review.positions[ply]!.fen;
    const next = playFree(shown, from, to);
    if (!next) return false;
    const before = variant ? variant.positions.slice(0, variant.step) : [];
    const start = variant ? variant.line.fen : shown;
    const positions = [...before, next];
    setVariant({
      line: { label: 'Sua linha', fen: start, moves: positions.map((position) => position.uci) },
      positions,
      step: positions.length,
      playing: false,
      own: true,
    });
    return true;
  };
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

  // Som do lance mostrado: da partida, de uma variante ou da sua linha. Brilhante
  // e erro grave ganham o efeito junto com a reação do coach.
  const shown = variant
    ? {
        key: `v:${variant.line.fen}:${variant.positions.map((position) => position.uci).join(' ')}:${variant.step}`,
        san: variant.step > 0 ? variant.positions[variant.step - 1]!.san : undefined,
        classification: undefined,
      }
    : { key: `p:${ply}`, san: review.positions[ply]?.lastMove?.san, classification: review.moves[ply - 1]?.classification };
  const lastShown = useRef(shown.key);
  useEffect(() => {
    const before = lastShown.current;
    lastShown.current = shown.key;
    // Fechar uma variante volta para um lance já ouvido.
    if (before === shown.key || (before.startsWith('v:') && shown.key.startsWith('p:'))) return;
    if (!shown.san) return;
    playMoveSound(shown.san);
    if (shown.classification === 'brilliant') playSound('brilliant', 0.12);
    if (shown.classification === 'blunder') playSound('blunder', 0.1);
  }, [shown.key]);

  // O motor olha cada posição das suas linhas (sobe só no primeiro lance seu).
  const { evaluate } = useEngineCheck();
  const ownFen = variant?.own ? variantBoard(variant)!.fen : null;
  const [ownEval, setOwnEval] = useState<{ fen: string; whiteWin: number; scoreText: string } | null>(null);
  useEffect(() => {
    if (!ownFen) {
      setOwnEval(null);
      return;
    }
    let current = true;
    // Espera a posição parar: lances rápidos não enfileiram buscas à toa.
    const timer = setTimeout(() => {
      evaluate(ownFen)
        .then((result) => current && setOwnEval({ fen: ownFen, ...result }))
        .catch((error) => console.warn('[IziChess] o motor não avaliou a sua linha', error));
    }, 250);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [ownFen, evaluate]);
  // A barra fica no último valor da sua linha enquanto o motor pensa; o texto mostra "…".
  const variantEval = ownEval && ownEval.fen === ownFen ? ownEval : undefined;

  const board = (
    <BoardPanel
      review={review}
      ply={ply}
      orientation={orientation}
      variant={variantBoard(variant)}
      variantEval={variant?.own ? (ownEval ?? undefined) : undefined}
      onMove={playOwn}
    />
  );
  const controls = variant ? (
    <VariantBar variant={variant} evaluation={variantEval} onStep={stepVariant} onClose={() => setVariant(null)} />
  ) : (
    <div className="flex flex-wrap items-center justify-center gap-2">
      <IconButton label="Início (Home)" icon={SkipBackIcon} onClick={() => go(0)} />
      <IconButton label="Lance anterior (←)" icon={CaretLeftIcon} onClick={() => go(ply - 1)} />
      <IconButton label="Próximo lance (→)" icon={CaretRightIcon} onClick={() => go(ply + 1)} />
      <IconButton label="Fim (End)" icon={SkipForwardIcon} onClick={() => go(lastPly)} />
      <IconButton
        label="Virar o tabuleiro (F)"
        icon={ArrowsDownUpIcon}
        onClick={() => setOrientation((current) => (current === 'white' ? 'black' : 'white'))}
      />
      {insights.moments.length > 0 && (
        <Button icon={FlagIcon} onClick={goToNextMoment} title="Próximo momento-chave (M)">
          Próximo momento-chave
        </Button>
      )}
      <p className="w-full text-center text-xs text-subtle">Mexa as peças no tabuleiro para testar uma linha sua.</p>
    </div>
  );
  const graph = (
    <section className="rounded-card border border-line bg-surface p-4">
      <EvalGraph review={review} selectedPly={ply} onSelect={go} />
    </section>
  );
  const coach = (
    <CoachPanel
      review={review}
      ply={ply}
      summary={insights.summary}
      moments={insights.moments}
      side={side}
      activeLine={variant?.line}
      onShowLine={showLine}
      onSelectPly={go}
    />
  );
  const summary = <PlayerSummary review={review} phases={insights.phases} />;
  const exportPanel = analysis.phase === 'done' ? <ExportPanel review={review} /> : null;

  return (
    <div className="mx-auto max-w-[1400px] px-4 py-4 half:px-6 half:py-6">
      <header className="mb-5 flex flex-wrap items-center gap-x-4 gap-y-2">
        <Button variant="ghost" size="sm" icon={ArrowLeftIcon} onClick={onBack} className="-ml-2">
          Voltar
        </Button>
        <div className="min-w-0">
          <h1 className="truncate font-title text-lg font-extrabold text-fg">
            {headers.White ?? 'Brancas'} × {headers.Black ?? 'Pretas'}
            {headers.Result && headers.Result !== '*' && (
              <span className="ml-2 font-num font-normal text-subtle">{headers.Result.replace('1/2', '½')}</span>
            )}
          </h1>
          <p className="truncate text-sm text-subtle">
            {[review.opening && `${review.opening.eco} · ${review.opening.name}`, headers.Event, headers.Date?.replace(/\.\?\?/g, '')]
              .filter(Boolean)
              .join(' · ')}
            {headers.Link?.startsWith('https://www.chess.com/') && (
              <>
                {' · '}
                <a
                  href={headers.Link}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-muted underline decoration-subtle underline-offset-2 hover:text-fg hover:decoration-fg"
                >
                  ver no chess.com
                  <ArrowSquareOutIcon size={14} aria-hidden />
                </a>
              </>
            )}
          </p>
        </div>
        {exerciseCount > 0 && key && (
          <LinkButton
            size="sm"
            icon={TargetIcon}
            href={`#/treino/${key}`}
            title="Volte às posições dos seus erros e ache o lance certo"
          >
            Refaça seus erros <span className="font-num">({exerciseCount})</span>
          </LinkButton>
        )}
        <AnalysisStatus analysis={analysis} />
      </header>

      {full ? (
        <div className="grid grid-cols-[minmax(0,1fr)_minmax(360px,420px)] gap-6">
          <div className="mx-auto w-full max-w-[calc(min(100vh-11rem,760px)+3rem)] min-w-0 space-y-4">
            {board}
            {controls}
            {graph}
          </div>
          <div className="min-w-0 space-y-4">
            {coach}
            <section className="rounded-card border border-line bg-surface p-3">
              <MoveList review={review} selectedPly={ply} onSelect={go} />
            </section>
            {summary}
            {exportPanel}
          </div>
        </div>
      ) : (
        // Meia tela e menor: uma coluna, com o comentário do coach logo abaixo do tabuleiro.
        <div className="mx-auto max-w-[760px] space-y-4">
          {board}
          {coach}
          {controls}
          <section className="rounded-card border border-line bg-surface p-1">
            <MoveList review={review} selectedPly={ply} onSelect={go} layout="strip" />
          </section>
          <CollapsedGraph>{graph}</CollapsedGraph>
          {summary}
          {exportPanel}
        </div>
      )}
    </div>
  );
}

/** No layout de uma coluna, o gráfico fica atrás de "Ver gráfico". */
function CollapsedGraph({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <Button
        variant="ghost"
        size="sm"
        icon={open ? CaretDownIcon : CaretRightIcon}
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className={open ? 'mb-2' : ''}
      >
        {open ? 'Esconder o gráfico' : 'Ver gráfico'}
      </Button>
      {open && children}
    </div>
  );
}

interface Variant {
  line: ShowLine;
  positions: LinePosition[];
  /** 0 = posição de partida da linha; N = depois do N-ésimo lance. */
  step: number;
  playing: boolean;
  /** Linha feita por você no tabuleiro (não do coach). */
  own?: boolean;
}

function variantBoard(variant: Variant | null) {
  if (!variant) return undefined;
  const current = variant.step > 0 ? variant.positions[variant.step - 1] : undefined;
  return { fen: current?.fen ?? variant.line.fen, lastMove: current?.uci };
}

interface VariantBarProps {
  variant: Variant;
  evaluation?: { scoreText: string };
  onStep: (delta: number) => void;
  onClose: () => void;
}

function VariantBar({ variant, evaluation, onStep, onClose }: VariantBarProps) {
  const { line, positions, step, own } = variant;
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-card border border-info/50 bg-info/10 px-3 py-2 text-sm">
      {own ? (
        <span className="min-w-0 flex-1 text-fg">
          <span className="font-semibold">Sua linha</span>
          <span className="ml-2 font-num text-info">
            {step > 0 ? formatLine(line.fen, positions.slice(0, step).map((position) => position.san)) : 'posição de partida'}
          </span>
          <span className="ml-2 text-muted">
            · motor: <span className="font-num text-fg">{evaluation ? formatBarScore(evaluation.scoreText) : '…'}</span>
          </span>
        </span>
      ) : (
        <span className="min-w-0 flex-1 truncate text-fg">
          <span className="font-semibold">Variante</span> · {line.label}
          <span className="ml-2 font-num text-info">
            {step}/{positions.length}
            {step > 0 && ` · ${positions[step - 1]!.san}`}
          </span>
        </span>
      )}
      <IconButton label="Lance anterior da variante (←)" icon={CaretLeftIcon} onClick={() => onStep(-1)} />
      <IconButton label="Próximo lance da variante (→)" icon={CaretRightIcon} onClick={() => onStep(1)} />
      <Button icon={XIcon} onClick={onClose} title="Voltar à partida (Esc)">
        Voltar à partida
      </Button>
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
      <div className={`mb-1 flex justify-end gap-x-2 text-xs ${phase === 'error' ? 'text-danger' : 'text-subtle'}`}>
        <span>{text}</span>
        {phase === 'done' && strength !== 'deep' && (
          <button
            type="button"
            onClick={() => analysis.reanalyze('deep')}
            title="Roda o Stockfish de novo nesta partida, pensando o dobro em cada posição"
            className="shrink-0 whitespace-nowrap font-semibold text-fg underline decoration-subtle underline-offset-2 hover:decoration-fg"
          >
            Analisar mais fundo
          </button>
        )}
        {phase === 'error' && (
          <button
            type="button"
            onClick={() => analysis.reanalyze()}
            title="Roda o Stockfish de novo nesta partida"
            className="font-semibold text-fg underline decoration-subtle underline-offset-2 hover:decoration-fg"
          >
            Analisar de novo
          </button>
        )}
      </div>
      {phase !== 'error' && <ProgressBar value={fraction} tone={phase === 'done' ? 'success' : 'info'} label="Progresso da análise" />}
    </div>
  );
}
