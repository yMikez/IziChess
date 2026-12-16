import { Chess, type PieceSymbol } from 'chess.js';
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { Chessboard } from 'react-chessboard';
import { formatLine, toPtSan } from '../../lib/chess/notation';
import { explainSolution } from '../../lib/coach/explain';
import type { Pose } from '../../lib/coach/poses';
import {
  checkPuzzleMove,
  puzzleMate,
  puzzlePosition,
  setupCapture,
  solverColor,
  type Puzzle,
} from '../../lib/training/puzzles';
import { HINT_STYLE, lastMoveStyle, SELECTED_STYLE } from '../ui/board';
import { MoveTargetMark, playFree, turnOf, useMoveInput } from '../ui/moveInput';
import { playSound, useMoveSounds } from '../ui/sound';
import { useBoardOptions } from '../ui/BoardFrame';
import { Button } from '../ui/Button';
import { ArrowCounterClockwiseIcon, ArrowRightIcon, EyeIcon, LightbulbIcon } from '../ui/icons';
import { ExploreStatus, TrainingLayout, TrainingPanel, type SessionResult } from '../training/TrainingPanel';

interface PuzzleViewProps {
  puzzle: Puzzle;
  /** Chamado uma vez por problema: `ok` só se resolveu sem dica nem erro. */
  onResult: (ok: boolean) => void;
  onNext: () => void;
  /** Os problemas já feitos nesta sessão. */
  results: SessionResult[];
  /** O que aparece no rodapé (nível, variação). */
  footer?: string;
}

type Phase = 'intro' | 'playing' | 'waiting' | 'solved' | 'revealed';

const WRONG_FLASH_MS = 800;
const REPLY_MS = 450;

function apply(fen: string, uci: string): string {
  const board = new Chess(fen);
  board.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] as PieceSymbol | undefined });
  return board.fen();
}

/** Um problema do Lichess: o adversário joga, você acha a sequência. */
export function PuzzleView({ puzzle, onResult, onNext, results, footer }: PuzzleViewProps) {
  const color = solverColor(puzzle);
  const [phase, setPhase] = useState<Phase>('intro');
  const [step, setStep] = useState(1);
  const [fen, setFen] = useState(puzzle.fen);
  const [lastMove, setLastMove] = useState<string | undefined>();
  const [hint, setHint] = useState(false);
  // Problema terminado: lances livres a partir de `start` (para voltar).
  const [free, setFree] = useState<{ start: { fen: string; lastMove?: string }; sans: string[] } | null>(null);
  const [pose, setPose] = useState<Pose>('neutro');
  const boardOptions = useBoardOptions();
  const [message, setMessage] = useState<string[]>([]);
  const failed = useRef(false);
  const reported = useRef(false);
  const timers = useRef<Array<ReturnType<typeof setTimeout>>>([]);

  const later = (ms: number, action: () => void) => timers.current.push(setTimeout(action, ms));
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  // O lance do adversário que arma o problema.
  const playSetup = () =>
    later(500, () => {
      setFen(puzzlePosition(puzzle, 1));
      setLastMove(puzzle.moves[0]);
      setPhase('playing');
    });
  useEffect(() => {
    playSetup();
  }, [puzzle]);

  const explanation = useMemo(
    () =>
      explainSolution(puzzlePosition(puzzle, 1), puzzle.moves.slice(1), {
        previous: { uci: puzzle.moves[0]!, captured: setupCapture(puzzle) },
        mate: puzzleMate(puzzle),
      }),
    [puzzle],
  );

  const report = (ok: boolean) => {
    if (reported.current) return;
    reported.current = true;
    onResult(ok);
  };

  const finish = (solved: boolean) => {
    setPhase(solved ? 'solved' : 'revealed');
    setPose(solved ? 'acertou' : 'neutro');
    report(solved && !failed.current);
  };

  const tryMove = (from: string, to: string): boolean => {
    if (phase !== 'playing') return false;
    const position = puzzlePosition(puzzle, step);
    const board = new Chess(position);
    const piece = board.get(from as never);
    if (!piece || piece.color !== color) return false;
    const expected = puzzle.moves[step]!;
    const promotes = piece.type === 'p' && (to[1] === '8' || to[1] === '1');
    // Promoção: vale a peça da solução quando o lance é o dela; senão, dama.
    const promotion = promotes ? (expected.startsWith(`${from}${to}`) ? (expected[4] ?? 'q') : 'q') : '';
    const uci = `${from}${to}${promotion}`;
    const verdict = checkPuzzleMove(puzzle, step, uci);
    if (verdict.kind === 'illegal') return false;
    setFen(apply(position, uci));
    setLastMove(uci);

    if (verdict.kind === 'wrong') {
      playSound('wrong', 0.12);
      failed.current = true;
      report(false);
      setPose('errou');
      setMessage([`${toPtSan(verdict.san)} não é o lance. Tente de novo, ou peça uma dica.`]);
      setPhase('waiting');
      later(WRONG_FLASH_MS, () => {
        setFen(position);
        setLastMove(puzzle.moves[step - 1]);
        setPhase('playing');
      });
      return true;
    }

    setHint(false);
    if (verdict.done) {
      playSound('correct', 0.12);
      setMessage([
        `${toPtSan(verdict.san)}${failed.current ? '' : ' de primeira'}. Resolvido!`,
        ...(explanation ? [explanation] : []),
      ]);
      finish(true);
      return true;
    }
    setPose('melhor');
    setMessage([`Isso, ${toPtSan(verdict.san)}! Agora o adversário responde… continue.`]);
    setPhase('waiting');
    later(REPLY_MS, () => {
      const after = apply(apply(position, uci), verdict.reply!);
      setFen(after);
      setLastMove(verdict.reply);
      setStep(step + 2);
      setPhase('playing');
      setPose('neutro');
    });
    return true;
  };

  useMoveSounds(fen, lastMove);
  const finished = phase === 'solved' || phase === 'revealed';

  /** Lance livre depois de terminar (qualquer lado, na vez dele). */
  const freeMove = (from: string, to: string): boolean => {
    const next = playFree(fen, from, to);
    if (!next) return false;
    setFree((current) => ({ start: current?.start ?? { fen, lastMove }, sans: [...(current?.sans ?? []), next.san] }));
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

  /** Do zero, valendo só como prática: o resultado do problema já foi contado. */
  const tryAgain = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    reported.current = true;
    setFree(null);
    setHint(false);
    setStep(1);
    setFen(puzzle.fen);
    setLastMove(undefined);
    setPose('neutro');
    setMessage(['De novo! Esta tentativa é só para praticar: não mexe no seu nível.']);
    setPhase('intro');
    playSetup();
  };

  const input = useMoveInput({
    fen,
    color: phase === 'playing' ? color : finished ? turnOf(fen) : null,
    onMove: (from, to) => (finished ? freeMove(from, to) : tryMove(from, to)),
  });
  const { selected } = input;

  const showHint = () => {
    failed.current = true;
    report(false);
    setHint(true);
    playSound('hint');
    setPose('dica');
    setMessage(['Dica: a peça marcada é a que joga agora.']);
  };

  const reveal = () => {
    failed.current = true;
    setPhase('waiting');
    setHint(false);
    let position = puzzlePosition(puzzle, step);
    puzzle.moves.slice(step).forEach((uci, index) => {
      later(350 + index * 700, () => {
        position = apply(position, uci);
        setFen(position);
        setLastMove(uci);
      });
    });
    later(350 + (puzzle.moves.length - step) * 700, () => {
      const board = new Chess(puzzlePosition(puzzle, 1));
      const sans = puzzle.moves.slice(1).map((uci) => toPtSan(board.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] as PieceSymbol | undefined }).san));
      setMessage([`A solução: ${sans.join(' ')}.`, ...(explanation ? [explanation] : [])]);
      finish(false);
    });
  };

  const squareStyles: Record<string, CSSProperties> = {};
  if (lastMove) {
    squareStyles[lastMove.slice(0, 2)] = lastMoveStyle(lastMove.slice(0, 2));
    squareStyles[lastMove.slice(2, 4)] = lastMoveStyle(lastMove.slice(2, 4));
  }
  if (selected) squareStyles[selected] = SELECTED_STYLE;
  const hintSquare = puzzle.moves[step]?.slice(0, 2);
  if (hint && phase === 'playing' && hintSquare) squareStyles[hintSquare] = { ...squareStyles[hintSquare], ...HINT_STYLE };

  const toMove = color === 'w' ? 'Brancas' : 'Pretas';
  const title =
    phase === 'solved' ? 'Resolvido!' : phase === 'revealed' ? 'Solução' : phase === 'intro' ? 'O adversário joga…' : `${toMove} jogam`;

  const board = (
    <Chessboard
      options={{
        id: 'izichess-puzzle',
        position: fen,
        boardOrientation: color === 'w' ? 'white' : 'black',
        ...input.options,
        allowDrawingArrows: false,
        animationDurationInMs: 200,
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
        <Button icon={ArrowCounterClockwiseIcon} onClick={tryAgain}>
          Tentar de novo
        </Button>
        <Button variant="primary" iconAfter={ArrowRightIcon} onClick={onNext}>
          Próximo problema
        </Button>
      </>
    ) : (
      <>
        <Button icon={LightbulbIcon} onClick={showHint} disabled={hint || phase !== 'playing'}>
          Dica
        </Button>
        <Button variant="ghost" icon={EyeIcon} onClick={reveal} disabled={phase !== 'playing'}>
          Mostrar solução
        </Button>
      </>
    );

  return (
    <TrainingLayout
      board={board}
      panel={
        <TrainingPanel
          pose={pose}
          title={title}
          prompt={`${color === 'w' ? 'Você está de brancas.' : 'Você está de pretas.'} Ache a melhor sequência depois do lance do adversário.`}
          messages={message}
          status={finished ? <ExploreStatus line={free ? formatLine(free.start.fen, free.sans) : null} onReset={backToStart} /> : undefined}
          actions={actions}
          results={results}
          footer={footer}
        />
      }
    />
  );
}
