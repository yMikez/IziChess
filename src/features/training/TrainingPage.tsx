import { Chess } from 'chess.js';
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { Chessboard } from 'react-chessboard';
import { formatLine, playLine, toPtSan, uciLineToSan, type LinePosition } from '../../lib/chess/notation';
import { explainSolution } from '../../lib/coach/explain';
import type { Pose } from '../../lib/coach/poses';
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
import { CoachFigure } from '../coach/CoachFigure';
import { HINT_STYLE, lastMoveStyle, SELECTED_STYLE, SOLUTION_ARROW } from '../ui/board';
import { MoveTargetMark, playFree, turnOf, useMoveInput } from '../ui/moveInput';
import { playSound, useMoveSounds } from '../ui/sound';
import { useBoardOptions } from '../ui/BoardFrame';
import { Button, LinkButton } from '../ui/Button';
import { ArrowCounterClockwiseIcon, ArrowLeftIcon, ArrowRightIcon, EyeIcon, LightbulbIcon, PlayIcon } from '../ui/icons';
import { AttemptMarks, ExploreStatus, TrainingLayout, TrainingPanel, type SessionResult } from './TrainingPanel';
import { useEngineCheck } from './useEngineCheck';

interface TrainingPageProps {
  /** Só os exercícios desta partida (vindo da revisão); sem ele, todos. */
  gameKey?: string;
  onBack: () => void;
}

type Phase = 'playing' | 'checking' | 'solved' | 'revealed';

interface Feedback {
  pose: Pose;
  paragraphs: string[];
}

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
  const [results, setResults] = useState<SessionResult[]>([]);
  const session = {
    solved: results.filter((result) => result === 'ok').length,
    revealed: results.filter((result) => result === 'fail').length,
  };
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
        <Button variant="ghost" size="sm" icon={ArrowLeftIcon} onClick={onBack} className="-ml-2">
          Voltar
        </Button>
        <div className="min-w-0">
          <h1 className="font-title text-xl font-extrabold text-fg">{gameKey ? 'Refaça seus erros' : 'Treino do dia'}</h1>
          <p className="text-sm text-subtle">
            {gameKey
              ? 'Os erros desta partida. Ache um lance melhor do que o da partida.'
              : 'Erros das suas partidas: os novos e os que voltam para revisão (em 1, 3, 7 e 30 dias, enquanto você acertar).'}
          </p>
        </div>
        {queue && queue.length > 0 && !finished && (
          <span className="ml-auto text-sm text-subtle">
            Exercício <span className="font-num">{index + 1}</span> de <span className="font-num">{queue.length}</span>
          </span>
        )}
      </header>

      {loadError && <EmptyState pose="erro" title="Não deu para abrir os exercícios." text={loadError} onBack={onBack} />}
      {!loadError && queue === null && <EmptyState pose="analisando" title="Carregando os exercícios…" />}
      {queue?.length === 0 && total === 0 && (
        <EmptyState
          pose="vazio"
          title="Nenhum erro para refazer."
          text="Analise uma partida sua: os erros, erros graves e chances perdidas viram exercícios aqui. Enquanto isso, treine com problemas."
          onBack={onBack}
          link={link}
        />
      )}
      {queue?.length === 0 && total > 0 && (
        <EmptyState
          pose="dormindo"
          title="Nada para revisar hoje."
          text={`${nextReview ? `A próxima revisão é ${whenText(nextReview)}. ` : ''}Que tal uns problemas enquanto isso?`}
          onBack={onBack}
          link={link}
        />
      )}
      {finished && queue.length > 0 && (
        <EmptyState
          pose="vitoria"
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
          results={results}
          onResult={(result) => setResults((current) => [...current, result === 'solved' ? 'ok' : 'fail'])}
          onNext={() => setIndex((current) => current + 1)}
        />
      )}
    </div>
  );
}

function ExerciseView({
  exercise: initial,
  results,
  onResult,
  onNext,
}: {
  exercise: Exercise;
  results: SessionResult[];
  onResult: (result: 'solved' | 'revealed') => void;
  onNext: () => void;
}) {
  const [exercise, setExercise] = useState<Exercise>(() => ({ ...initial, progress: restart(initial.progress) }));
  const [phase, setPhase] = useState<Phase>('playing');
  const [fen, setFen] = useState(initial.fen);
  const [lastMove, setLastMove] = useState<string | undefined>();
  const [hintLevel, setHintLevel] = useState<0 | 1 | 2>(0);
  // "Tentar de novo" depois de terminar: só prática, não mexe no progresso nem na sessão.
  const [practice, setPractice] = useState(false);
  // Exercício terminado: lances livres a partir de `start` (para voltar).
  const [free, setFree] = useState<{ start: { fen: string; lastMove?: string }; sans: string[] } | null>(null);
  const [feedback, setFeedback] = useState<Feedback>({ pose: 'neutro', paragraphs: [] });
  const [line, setLine] = useState<{ positions: LinePosition[]; step: number } | null>(null);
  const { warmUp, winAfterMove } = useEngineCheck();
  const boardOptions = useBoardOptions();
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
    if (practice) return;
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
      playSound('correct', 0.12);
      if (!practice) onResult('solved');
      const firstTry = progress.misses === 0 && hintLevel === 0;
      const isBest = exercise.lines[0]?.moves[0] === uci;
      setFeedback({
        pose: 'acertou',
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

    playSound('wrong', 0.12);
    const san = toPtSan(verdict.san);
    const why =
      verdict.reason === 'played'
        ? `${san} foi o lance da partida: esse a gente já sabe que não funciona.`
        : `${san} não resolve: perde ${pct(verdict.loss ?? 0)} de chance de vitória em relação ao melhor.`;

    if (progress.status === 'revealed') {
      setPhase('revealed');
      if (!practice) onResult('revealed');
      setFeedback({
        pose: 'neutro',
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
      pose: 'errou',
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

    setFen(board.move({ from, to, promotion: promotion || undefined }).after);
    setLastMove(uci);

    if (verdict.kind !== 'unknown') {
      resolve(verdict, uci);
      return true;
    }
    setPhase('checking');
    setFeedback({ pose: 'analisando', paragraphs: [`Conferindo ${toPtSan(verdict.san)} com o Stockfish…`] });
    winAfterMove(verdict.fenAfter)
      .then((win) => resolve(judgeByEval(exercise, verdict.san, win) as Exclude<MoveVerdict, { kind: 'illegal' | 'unknown' }>, uci))
      .catch((error: Error) => {
        setFeedback({ pose: 'erro', paragraphs: [`Não deu para conferir o lance: ${error.message}`] });
        setFen(exercise.fen);
        setLastMove(undefined);
        setPhase('playing');
      });
    return true;
  };

  const showHint = () => {
    const level = (hintLevel + 1) as 1 | 2;
    const hint = hintFor(exercise, level);
    if (!hint) return;
    setHintLevel(level);
    playSound('hint');
    save({ ...exercise, progress: { ...exercise.progress, hints: level } });
    setFeedback({ pose: 'dica', paragraphs: [`Dica: ${hint.text}`] });
  };

  const reveal = () => {
    save({ ...exercise, progress: revealProgress(exercise.progress) });
    setPhase('revealed');
    if (!practice) onResult('revealed');
    setFeedback({ pose: 'neutro', paragraphs: [`A solução era ${solution.san}.`, ...(solution.text ? [solution.text] : [])] });
  };

  const playSolution = useCallback(() => {
    const best = exercise.lines[0];
    if (!best) return;
    setFree(null);
    setLine({ positions: playLine(exercise.fen, best.moves.slice(0, 8)), step: 0 });
  }, [exercise]);

  /** Do zero, valendo só como prática. */
  const tryAgain = () => {
    clearTimeout(flash.current);
    setPractice(true);
    setExercise((current) => ({ ...current, progress: restart(current.progress) }));
    setPhase('playing');
    setFen(exercise.fen);
    setLastMove(undefined);
    setHintLevel(0);
    setLine(null);
    setFree(null);
    setFeedback({ pose: 'neutro', paragraphs: ['De novo! Esta tentativa é só para praticar: não conta no seu progresso.'] });
  };

  // Toca a linha da solução, um lance por vez.
  useEffect(() => {
    if (!line || line.step >= line.positions.length) return;
    const timer = setTimeout(() => setLine((current) => current && { ...current, step: current.step + 1 }), line.step === 0 ? 300 : 900);
    return () => clearTimeout(timer);
  }, [line]);

  const linePosition = line && line.step > 0 ? line.positions[line.step - 1] : undefined;
  const boardFen = line ? (linePosition?.fen ?? exercise.fen) : fen;
  const boardLastMove = line ? linePosition?.uci : lastMove;
  useMoveSounds(boardFen, boardLastMove);
  const finished = phase === 'solved' || phase === 'revealed';
  const linePlaying = line !== null && line.step < line.positions.length;

  /** Lance livre depois de terminar (qualquer lado, na vez dele). */
  const freeMove = (from: string, to: string): boolean => {
    const next = playFree(boardFen, from, to);
    if (!next) return false;
    clearTimeout(flash.current);
    setFree((current) => ({ start: current?.start ?? { fen: boardFen, lastMove: boardLastMove }, sans: [...(current?.sans ?? []), next.san] }));
    setLine(null);
    setFen(next.fen);
    setLastMove(next.uci);
    return true;
  };
  const backToStart = () => {
    if (!free) return;
    setFen(free.start.fen);
    setLastMove(free.start.lastMove);
    setFree(null);
  };

  const input = useMoveInput({
    fen: boardFen,
    color: phase === 'playing' && !line ? exercise.color : finished && !linePlaying ? turnOf(boardFen) : null,
    onMove: (from, to) => (finished ? freeMove(from, to) : tryMove(from, to)),
  });
  const { selected } = input;

  const squareStyles: Record<string, CSSProperties> = {};
  if (boardLastMove) {
    squareStyles[boardLastMove.slice(0, 2)] = lastMoveStyle(boardLastMove.slice(0, 2));
    squareStyles[boardLastMove.slice(2, 4)] = lastMoveStyle(boardLastMove.slice(2, 4));
  }
  if (selected) squareStyles[selected] = SELECTED_STYLE;
  if (phase === 'playing') {
    for (let level = 1; level <= hintLevel; level++) {
      const hint = hintFor(exercise, level as 1 | 2);
      if (hint) squareStyles[hint.square] = { ...squareStyles[hint.square], ...HINT_STYLE };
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

  const board = (
    <Chessboard
      options={{
        id: 'izichess-training',
        position: boardFen,
        boardOrientation: exercise.color === 'w' ? 'white' : 'black',
        ...input.options,
        allowDrawingArrows: false,
        arrows: free ? [] : arrows,
        animationDurationInMs: 160,
        ...boardOptions,
        squareRenderer: ({ square, children }) => (
          <div className="relative size-full" style={squareStyles[square]}>
            {children}
            <MoveTargetMark kind={input.targets.get(square)} />
          </div>
        ),
      }}
    />
  );

  const actions =
    phase === 'solved' || phase === 'revealed' ? (
      <>
        <Button icon={PlayIcon} onClick={playSolution} title={solutionLine}>
          Ver a linha
        </Button>
        <Button icon={ArrowCounterClockwiseIcon} onClick={tryAgain}>
          Tentar de novo
        </Button>
        <Button variant="primary" iconAfter={ArrowRightIcon} onClick={onNext}>
          Próximo exercício
        </Button>
      </>
    ) : (
      <>
        <Button icon={LightbulbIcon} onClick={showHint} disabled={hintLevel >= 2 || phase !== 'playing'}>
          {hintLevel === 0 ? 'Dica: qual peça?' : 'Dica: para onde?'}
        </Button>
        <Button variant="ghost" icon={EyeIcon} onClick={reveal} disabled={phase !== 'playing'}>
          Mostrar solução
        </Button>
        {phase === 'playing' && (
          <Button variant="ghost" className="ml-auto" onClick={onNext}>
            Pular
          </Button>
        )}
      </>
    );

  const status = (
    <>
      <AttemptMarks misses={exercise.progress.misses} max={MAX_ATTEMPTS}>
        <span>
          <span className="font-num">{exercise.progress.misses}</span> de <span className="font-num">{MAX_ATTEMPTS}</span>{' '}
          tentativas erradas
          {hintLevel > 0 && ` · ${hintLevel} ${hintLevel === 1 ? 'dica' : 'dicas'}`}
        </span>
      </AttemptMarks>
      {line && (
        <p className="mt-3 font-num text-sm text-info">
          {formatLine(exercise.fen, line.positions.slice(0, Math.max(1, line.step)).map((position) => position.san))}
        </p>
      )}
      {finished && !linePlaying && (
        <div className="mt-3">
          <ExploreStatus line={free ? formatLine(free.start.fen, free.sans) : null} onReset={backToStart} />
        </div>
      )}
    </>
  );

  return (
    <TrainingLayout
      board={board}
      panel={
        <TrainingPanel
          pose={feedback.pose}
          title={phase === 'solved' ? 'Resolvido!' : phase === 'revealed' ? 'Solução' : `${toMove} jogam`}
          prompt={promptFor(exercise)}
          messages={feedback.paragraphs}
          status={status}
          actions={actions}
          results={results}
          footer={
            <>
              {game.white} × {game.black}
              {game.date && !game.date.includes('?') && ` · ${game.date}`} · lance {moveNumber}
              {game.opening && ` · ${game.opening}`}
            </>
          }
        />
      }
    />
  );
}

function EmptyState({
  pose,
  title,
  text,
  onBack,
  action,
  link,
}: {
  pose: Pose;
  title: string;
  text?: string;
  onBack?: () => void;
  action?: { label: string; onClick: () => void };
  link?: { label: string; href: string };
}) {
  const [coach] = useCoach();
  return (
    <div className="mx-auto flex max-w-md flex-col items-center py-16 text-center">
      <CoachFigure coach={coach.id} pose={pose} size={112} className="mb-4" decorative />
      <h2 className="font-title text-lg font-extrabold text-fg">{title}</h2>
      {text && <p className="mt-2 text-md text-muted">{text}</p>}
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        {action && (
          <Button variant="primary" onClick={action.onClick}>
            {action.label}
          </Button>
        )}
        {link && (
          <LinkButton variant={action ? 'secondary' : 'primary'} href={link.href}>
            {link.label}
          </LinkButton>
        )}
        {onBack && (
          <Button variant="ghost" icon={ArrowLeftIcon} onClick={onBack}>
            Voltar
          </Button>
        )}
      </div>
    </div>
  );
}
