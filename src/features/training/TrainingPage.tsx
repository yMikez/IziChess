import { Chess } from 'chess.js';
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { Chessboard } from 'react-chessboard';
import { formatLine, playLine, toPtSan, uciLineToSan, type LinePosition } from '../../lib/chess/notation';
import { explainSolution } from '../../lib/coach/explain';
import type { PocotoMood } from '../../lib/mascot/pocoto';
import { exerciseStore } from '../../lib/storage/exercises';
import { refreshBadge } from '../../lib/training/badge';
import {
  afterAttempt,
  dailyQueue,
  hintFor,
  judgeByEval,
  judgeMove,
  MAX_ATTEMPTS,
  nextReviewAt,
  promptFor,
  restart,
  revealProgress,
  solutionSan,
  trainingQueue,
  type Exercise,
  type MoveVerdict,
} from '../../lib/training/exercises';
import { savedWeakThemes } from '../../lib/training/puzzles';
import { PUZZLE_THEMES } from '../../lib/training/themes';
import { useCoach } from '../coach/useCoach';
import { CoachAvatar } from '../mascot/CoachAvatar';
import { useEngineCheck } from './useEngineCheck';

interface TrainingPageProps {
  /** Só os exercícios desta partida (vindo da revisão); sem ele, todos. */
  gameKey?: string;
  onBack: () => void;
}

type Phase = 'playing' | 'checking' | 'solved' | 'revealed';

interface Feedback {
  mood: PocotoMood;
  paragraphs: string[];
}

const LAST_MOVE: CSSProperties = { backgroundColor: 'rgba(250, 204, 21, 0.32)' };
const HINT: CSSProperties = { boxShadow: 'inset 0 0 0 4px rgba(251, 191, 36, 0.95)' };
const SELECTED: CSSProperties = { backgroundColor: 'rgba(56, 189, 248, 0.38)' };
const SOLUTION_ARROW = '#0aac23';
/** Quanto tempo o lance errado fica no tabuleiro antes de voltar. */
const WRONG_FLASH_MS = 900;

const pct = (value: number) => `${Math.round(value)}%`;

/** "amanhã", "em 3 dias" */
function whenText(at: number, now = Date.now()): string {
  const days = Math.max(1, Math.ceil((at - now) / (24 * 60 * 60 * 1000)));
  return days === 1 ? 'amanhã' : `em ${days} dias`;
}

/** Depois do treino do dia: problemas do tema mais fraco (ou a lista de temas). */
function puzzleLink(): { label: string; href: string } {
  const [weak] = savedWeakThemes();
  return weak
    ? { label: `Problemas de ${PUZZLE_THEMES[weak].label.toLowerCase()}`, href: `#/temas/${weak}` }
    : { label: 'Problemas por tema', href: '#/temas' };
}

export function TrainingPage({ gameKey, onBack }: TrainingPageProps) {
  const [queue, setQueue] = useState<Exercise[] | null>(null);
  const [nextReview, setNextReview] = useState<number | undefined>();
  const [loadError, setLoadError] = useState<string | null>(null);
  const [index, setIndex] = useState(0);
  const [session, setSession] = useState({ solved: 0, revealed: 0 });
  const [total, setTotal] = useState(0);
  const link = useMemo(puzzleLink, []);

  useEffect(() => {
    const store = exerciseStore();
    (gameKey ? store.forGame(gameKey) : store.all())
      .then((items) => {
        // De uma partida: todos os erros dela. Sem partida: o treino do dia.
        setQueue(gameKey ? trainingQueue(items, { includeSolved: true }) : dailyQueue(items));
        setNextReview(nextReviewAt(items));
        setTotal(items.length);
      })
      .catch((error: Error) => setLoadError(error.message));
  }, [gameKey]);

  const exercise = queue?.[index];
  const finished = queue !== null && index >= queue.length;

  return (
    <div className="mx-auto max-w-[1300px] px-6 py-6">
      <header className="mb-5 flex flex-wrap items-center gap-x-4 gap-y-2">
        <button
          type="button"
          onClick={onBack}
          className="rounded-lg border border-stone-700 px-3 py-1.5 text-sm text-stone-300 hover:border-stone-500"
        >
          ← Voltar
        </button>
        <div className="min-w-0">
          <h1 className="text-lg font-semibold text-stone-50">{gameKey ? 'Refaça seus erros' : 'Treino do dia'}</h1>
          <p className="text-sm text-stone-400">
            {gameKey
              ? 'Os erros desta partida. Ache um lance melhor do que o da partida.'
              : 'Erros das suas partidas: os novos e os que voltam para revisão (em 1, 3, 7 e 30 dias, enquanto você acertar).'}
          </p>
        </div>
        {queue && queue.length > 0 && !finished && (
          <span className="ml-auto text-sm text-stone-400 tabular-nums">
            Exercício {index + 1} de {queue.length}
          </span>
        )}
      </header>

      {loadError && <EmptyState mood="worried" title="Não deu para abrir os exercícios." text={loadError} onBack={onBack} />}
      {!loadError && queue === null && <EmptyState mood="analyzing" title="Carregando os exercícios…" />}
      {queue?.length === 0 && total === 0 && (
        <EmptyState
          mood="sleeping"
          title="Nenhum erro para refazer."
          text="Analise uma partida sua: os erros, erros graves e chances perdidas viram exercícios aqui. Enquanto isso, treine com problemas."
          onBack={onBack}
          link={link}
        />
      )}
      {queue?.length === 0 && total > 0 && (
        <EmptyState
          mood="happy"
          title="Nada para revisar hoje."
          text={`${nextReview ? `A próxima revisão é ${whenText(nextReview)}. ` : ''}Que tal uns problemas enquanto isso?`}
          onBack={onBack}
          link={link}
        />
      )}
      {finished && queue.length > 0 && (
        <EmptyState
          mood="celebrate"
          title={gameKey ? 'Você passou por todos os exercícios!' : 'Treino de hoje feito!'}
          text={`Nesta rodada: ${session.solved} ${session.solved === 1 ? 'resolvido' : 'resolvidos'}, ${session.revealed} com a solução mostrada.${gameKey ? '' : ' Cada acerto de primeira aumenta o intervalo até a próxima revisão (1, 3, 7, 30 dias); com ajuda ou erro, volta amanhã.'}`}
          onBack={onBack}
          action={gameKey ? { label: 'Recomeçar', onClick: () => setIndex(0) } : undefined}
          link={gameKey ? undefined : link}
        />
      )}
      {exercise && (
        <ExerciseView
          key={`${exercise.id}-${index}`}
          exercise={exercise}
          onResult={(result) =>
            setSession((current) => ({ ...current, [result]: current[result] + 1 }))
          }
          onNext={() => setIndex((current) => current + 1)}
        />
      )}
    </div>
  );
}

function ExerciseView({
  exercise: initial,
  onResult,
  onNext,
}: {
  exercise: Exercise;
  onResult: (result: 'solved' | 'revealed') => void;
  onNext: () => void;
}) {
  const [exercise, setExercise] = useState<Exercise>(() => ({ ...initial, progress: restart(initial.progress) }));
  const [phase, setPhase] = useState<Phase>('playing');
  const [fen, setFen] = useState(initial.fen);
  const [lastMove, setLastMove] = useState<string | undefined>();
  const [selected, setSelected] = useState<string | null>(null);
  const [hintLevel, setHintLevel] = useState<0 | 1 | 2>(0);
  const [feedback, setFeedback] = useState<Feedback>({ mood: 'thinking', paragraphs: [] });
  const [line, setLine] = useState<{ positions: LinePosition[]; step: number } | null>(null);
  const { warmUp, winAfterMove } = useEngineCheck();
  const [coach] = useCoach();
  const flash = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    // O motor leva alguns segundos para carregar: já começa enquanto a pessoa pensa.
    void warmUp().catch(() => undefined);
    return () => clearTimeout(flash.current);
  }, [warmUp]);

  const solution = useMemo(() => {
    const best = exercise.lines[0];
    return {
      san: solutionSan(exercise),
      text: best ? explainSolution(exercise.fen, best.moves, { previous: exercise.previous, mate: best.mate }) : undefined,
    };
  }, [exercise]);

  const save = (next: Exercise) => {
    setExercise(next);
    void exerciseStore()
      .put(next)
      .then(() => refreshBadge())
      .catch((error) => console.warn('[IziChess] não deu para salvar o progresso', error));
  };

  const resolve = (verdict: Exclude<MoveVerdict, { kind: 'illegal' | 'unknown' }>, uci: string) => {
    const correct = verdict.kind === 'correct';
    const progress = afterAttempt(exercise.progress, correct);
    save({ ...exercise, progress });

    if (correct) {
      setPhase('solved');
      onResult('solved');
      const firstTry = progress.misses === 0 && hintLevel === 0;
      const isBest = exercise.lines[0]?.moves[0] === uci;
      setFeedback({
        mood: 'celebrate',
        paragraphs: [
          `${firstTry ? 'De primeira!' : 'Isso!'} ${toPtSan(verdict.san)} ${isBest ? 'é o lance do motor.' : `também serve: fica a ${pct(verdict.loss)} do melhor.`}`,
          ...(isBest
            ? solution.text
              ? [solution.text]
              : []
            : [`O motor preferia ${solution.san}.${solution.text ? ` ${solution.text}` : ''}`]),
        ],
      });
      return;
    }

    const san = toPtSan(verdict.san);
    const why =
      verdict.reason === 'played'
        ? `${san} foi o lance da partida: esse a gente já sabe que não funciona.`
        : `${san} não resolve: perde ${pct(verdict.loss ?? 0)} de chance de vitória em relação ao melhor.`;

    if (progress.status === 'revealed') {
      setPhase('revealed');
      onResult('revealed');
      setFeedback({
        mood: 'neutral',
        paragraphs: [why, `A solução era ${solution.san}.`, ...(solution.text ? [solution.text] : [])],
      });
      flash.current = setTimeout(() => {
        setFen(exercise.fen);
        setLastMove(undefined);
      }, WRONG_FLASH_MS);
      return;
    }

    const left = MAX_ATTEMPTS - progress.misses;
    setFeedback({
      mood: 'worried',
      paragraphs: [why, `Tente de novo: ${left} ${left === 1 ? 'tentativa' : 'tentativas'} antes da solução.`],
    });
    setPhase('checking');
    flash.current = setTimeout(() => {
      setFen(exercise.fen);
      setLastMove(undefined);
      setPhase('playing');
    }, WRONG_FLASH_MS);
  };

  const tryMove = (from: string, to: string): boolean => {
    if (phase !== 'playing') return false;
    const board = new Chess(exercise.fen);
    const piece = board.get(from as never);
    const promotion = piece?.type === 'p' && (to[1] === '8' || to[1] === '1') ? 'q' : '';
    const uci = `${from}${to}${promotion}`;
    const verdict = judgeMove(exercise, uci);
    if (verdict.kind === 'illegal') return false;

    setSelected(null);
    setFen(board.move({ from, to, promotion: promotion || undefined }).after);
    setLastMove(uci);

    if (verdict.kind !== 'unknown') {
      resolve(verdict, uci);
      return true;
    }
    setPhase('checking');
    setFeedback({ mood: 'analyzing', paragraphs: [`Conferindo ${toPtSan(verdict.san)} com o Stockfish…`] });
    winAfterMove(verdict.fenAfter)
      .then((win) => resolve(judgeByEval(exercise, verdict.san, win) as Exclude<MoveVerdict, { kind: 'illegal' | 'unknown' }>, uci))
      .catch((error: Error) => {
        setFeedback({ mood: 'worried', paragraphs: [`Não deu para conferir o lance: ${error.message}`] });
        setFen(exercise.fen);
        setLastMove(undefined);
        setPhase('playing');
      });
    return true;
  };

  const onSquareClick = ({ piece, square }: { piece: { pieceType: string } | null; square: string }) => {
    if (phase !== 'playing') return;
    if (piece && piece.pieceType[0] === exercise.color) {
      setSelected(square === selected ? null : square);
      return;
    }
    if (selected) {
      if (!tryMove(selected, square)) setSelected(null);
    }
  };

  const showHint = () => {
    const level = (hintLevel + 1) as 1 | 2;
    const hint = hintFor(exercise, level);
    if (!hint) return;
    setHintLevel(level);
    save({ ...exercise, progress: { ...exercise.progress, hints: level } });
    setFeedback({ mood: 'thinking', paragraphs: [`Dica: ${hint.text}`] });
  };

  const reveal = () => {
    save({ ...exercise, progress: revealProgress(exercise.progress) });
    setPhase('revealed');
    onResult('revealed');
    setFeedback({ mood: 'neutral', paragraphs: [`A solução era ${solution.san}.`, ...(solution.text ? [solution.text] : [])] });
  };

  const playSolution = useCallback(() => {
    const best = exercise.lines[0];
    if (!best) return;
    setLine({ positions: playLine(exercise.fen, best.moves.slice(0, 8)), step: 0 });
  }, [exercise]);

  // Toca a linha da solução, um lance por vez.
  useEffect(() => {
    if (!line || line.step >= line.positions.length) return;
    const timer = setTimeout(() => setLine((current) => current && { ...current, step: current.step + 1 }), line.step === 0 ? 300 : 900);
    return () => clearTimeout(timer);
  }, [line]);

  const linePosition = line && line.step > 0 ? line.positions[line.step - 1] : undefined;
  const boardFen = line ? (linePosition?.fen ?? exercise.fen) : fen;
  const boardLastMove = line ? linePosition?.uci : lastMove;

  const squareStyles: Record<string, CSSProperties> = {};
  if (boardLastMove) {
    squareStyles[boardLastMove.slice(0, 2)] = LAST_MOVE;
    squareStyles[boardLastMove.slice(2, 4)] = LAST_MOVE;
  }
  if (selected) squareStyles[selected] = SELECTED;
  if (phase === 'playing') {
    for (let level = 1; level <= hintLevel; level++) {
      const hint = hintFor(exercise, level as 1 | 2);
      if (hint) squareStyles[hint.square] = { ...squareStyles[hint.square], ...HINT };
    }
  }
  const best = exercise.lines[0]?.moves[0];
  const arrows =
    phase === 'revealed' && best && !line
      ? [{ startSquare: best.slice(0, 2), endSquare: best.slice(2, 4), color: SOLUTION_ARROW }]
      : [];

  const toMove = exercise.color === 'w' ? 'Brancas' : 'Pretas';
  const moveNumber = Math.ceil(exercise.ply / 2);
  const { game } = exercise;
  const solutionLine = exercise.lines[0]
    ? formatLine(exercise.fen, uciLineToSan(exercise.fen, exercise.lines[0].moves.slice(0, 8)))
    : '';

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,auto)_minmax(380px,1fr)]">
      <div className="min-w-0">
        <div className="aspect-square w-full max-w-[min(72vh,620px)] overflow-hidden rounded-lg shadow-2xl shadow-black/40">
          <Chessboard
            options={{
              id: 'izichess-training',
              position: boardFen,
              boardOrientation: exercise.color === 'w' ? 'white' : 'black',
              allowDragging: phase === 'playing' && !line,
              canDragPiece: ({ piece }) => piece.pieceType[0] === exercise.color,
              onPieceDrop: ({ sourceSquare, targetSquare }) => (targetSquare ? tryMove(sourceSquare, targetSquare) : false),
              onSquareClick,
              allowDrawingArrows: false,
              arrows,
              animationDurationInMs: 160,
              lightSquareStyle: { backgroundColor: '#ecd9b0' },
              darkSquareStyle: { backgroundColor: '#a9805a' },
              squareRenderer: ({ square, children }) => (
                <div className="relative size-full" style={squareStyles[square]}>
                  {children}
                </div>
              ),
            }}
          />
        </div>
      </div>

      <section className="h-fit rounded-2xl border border-stone-800 bg-stone-900 p-4" aria-live="polite">
        <div className="flex items-start gap-3">
          <CoachAvatar key={`${phase}-${feedback.mood}`} coach={coach.id} mood={feedback.mood} size={64} />
          <div className="min-w-0 flex-1">
            <h2 className="font-semibold text-stone-50">
              {phase === 'solved' ? 'Resolvido!' : phase === 'revealed' ? 'Solução' : `${toMove} jogam`}
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-stone-300">{promptFor(exercise)}</p>
            {feedback.paragraphs.map((paragraph) => (
              <p key={paragraph} className="mt-2 text-sm leading-relaxed text-stone-200">
                {paragraph}
              </p>
            ))}
          </div>
        </div>

        <div className="mt-4 flex items-center gap-2 text-xs text-stone-400" aria-label="Tentativas">
          {Array.from({ length: MAX_ATTEMPTS }, (_, attempt) => (
            <span
              key={attempt}
              className={`size-2.5 rounded-full ${attempt < exercise.progress.misses ? 'bg-amber-500' : 'bg-stone-700'}`}
            />
          ))}
          <span className="ml-1">
            {exercise.progress.misses} de {MAX_ATTEMPTS} tentativas erradas
            {hintLevel > 0 && ` · ${hintLevel} ${hintLevel === 1 ? 'dica' : 'dicas'}`}
          </span>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {(phase === 'playing' || phase === 'checking') && (
            <>
              <button
                type="button"
                onClick={showHint}
                disabled={hintLevel >= 2 || phase !== 'playing'}
                className="rounded-lg border border-amber-400/50 px-3 py-2 text-sm text-amber-200 hover:border-amber-300 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {hintLevel === 0 ? 'Dica: qual peça?' : 'Dica: para onde?'}
              </button>
              <button
                type="button"
                onClick={reveal}
                disabled={phase !== 'playing'}
                className="rounded-lg border border-stone-700 px-3 py-2 text-sm text-stone-300 hover:border-stone-500 disabled:opacity-40"
              >
                Mostrar solução
              </button>
            </>
          )}
          {(phase === 'solved' || phase === 'revealed') && (
            <>
              <button
                type="button"
                onClick={playSolution}
                className="rounded-lg border border-sky-500/50 px-3 py-2 text-sm text-sky-200 hover:border-sky-400"
                title={solutionLine}
              >
                ▶ Ver a linha
              </button>
              <button
                type="button"
                onClick={onNext}
                className="rounded-lg bg-amber-400 px-4 py-2 text-sm font-semibold text-stone-900 hover:bg-amber-300"
              >
                Próximo exercício
              </button>
            </>
          )}
          {phase === 'playing' && (
            <button type="button" onClick={onNext} className="ml-auto px-2 py-2 text-sm text-stone-500 hover:text-stone-300">
              Pular
            </button>
          )}
        </div>

        {line && (
          <p className="mt-3 font-mono text-xs text-sky-200">
            {formatLine(exercise.fen, line.positions.slice(0, Math.max(1, line.step)).map((position) => position.san))}
          </p>
        )}

        <p className="mt-4 border-t border-stone-800 pt-3 text-xs text-stone-500">
          {game.white} × {game.black}
          {game.date && !game.date.includes('?') && ` · ${game.date}`} · lance {moveNumber}
          {game.opening && ` · ${game.opening}`}
        </p>
      </section>
    </div>
  );
}

function EmptyState({
  mood,
  title,
  text,
  onBack,
  action,
  link,
}: {
  mood: PocotoMood;
  title: string;
  text?: string;
  onBack?: () => void;
  action?: { label: string; onClick: () => void };
  link?: { label: string; href: string };
}) {
  const [coach] = useCoach();
  return (
    <div className="mx-auto flex max-w-md flex-col items-center py-16 text-center">
      <CoachAvatar coach={coach.id} mood={mood} size={112} className="mb-4" decorative />
      <h2 className="text-lg font-semibold text-stone-50">{title}</h2>
      {text && <p className="mt-2 text-sm text-stone-400">{text}</p>}
      <div className="mt-6 flex gap-3">
        {action && (
          <button
            type="button"
            onClick={action.onClick}
            className="rounded-lg bg-amber-400 px-4 py-2 font-semibold text-stone-900 hover:bg-amber-300"
          >
            {action.label}
          </button>
        )}
        {link && (
          <a href={link.href} className="rounded-lg bg-amber-400 px-4 py-2 font-semibold text-stone-900 hover:bg-amber-300">
            {link.label}
          </a>
        )}
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            className="rounded-lg border border-stone-700 px-4 py-2 text-stone-300 hover:border-stone-500"
          >
            Voltar
          </button>
        )}
      </div>
    </div>
  );
}
