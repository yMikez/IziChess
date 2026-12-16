import { Chess, type PieceSymbol } from 'chess.js';
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { Chessboard } from 'react-chessboard';
import { toPtSan } from '../../lib/chess/notation';
import { explainSolution } from '../../lib/coach/explain';
import type { PocotoMood } from '../../lib/mascot/pocoto';
import {
  checkPuzzleMove,
  puzzleMate,
  puzzlePosition,
  setupCapture,
  solverColor,
  type Puzzle,
} from '../../lib/training/puzzles';
import { useCoach } from '../coach/useCoach';
import { CoachAvatar } from '../mascot/CoachAvatar';

interface PuzzleViewProps {
  puzzle: Puzzle;
  /** Chamado uma vez por problema: `ok` só se resolveu sem dica nem erro. */
  onResult: (ok: boolean) => void;
  onNext: () => void;
  /** O que aparece no rodapé (nível, variação). */
  footer?: string;
}

type Phase = 'intro' | 'playing' | 'waiting' | 'solved' | 'revealed';

const LAST_MOVE: CSSProperties = { backgroundColor: 'rgba(250, 204, 21, 0.32)' };
const HINT: CSSProperties = { boxShadow: 'inset 0 0 0 4px rgba(251, 191, 36, 0.95)' };
const SELECTED: CSSProperties = { backgroundColor: 'rgba(56, 189, 248, 0.38)' };
const WRONG_FLASH_MS = 800;
const REPLY_MS = 450;

function apply(fen: string, uci: string): string {
  const board = new Chess(fen);
  board.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] as PieceSymbol | undefined });
  return board.fen();
}

/** Um problema do Lichess: o adversário joga, você acha a sequência. */
export function PuzzleView({ puzzle, onResult, onNext, footer }: PuzzleViewProps) {
  const [coach] = useCoach();
  const color = solverColor(puzzle);
  const [phase, setPhase] = useState<Phase>('intro');
  const [step, setStep] = useState(1);
  const [fen, setFen] = useState(puzzle.fen);
  const [lastMove, setLastMove] = useState<string | undefined>();
  const [selected, setSelected] = useState<string | null>(null);
  const [hint, setHint] = useState(false);
  const [mood, setMood] = useState<PocotoMood>('thinking');
  const [message, setMessage] = useState<string[]>([]);
  const failed = useRef(false);
  const reported = useRef(false);
  const timers = useRef<Array<ReturnType<typeof setTimeout>>>([]);

  const later = (ms: number, action: () => void) => timers.current.push(setTimeout(action, ms));
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  // O lance do adversário que arma o problema.
  useEffect(() => {
    later(500, () => {
      setFen(puzzlePosition(puzzle, 1));
      setLastMove(puzzle.moves[0]);
      setPhase('playing');
    });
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
    setMood(solved ? 'celebrate' : 'neutral');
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
    setSelected(null);
    setFen(apply(position, uci));
    setLastMove(uci);

    if (verdict.kind === 'wrong') {
      failed.current = true;
      report(false);
      setMood('worried');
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
      setMessage([
        `${toPtSan(verdict.san)}${failed.current ? '' : ' de primeira'}. Resolvido!`,
        ...(explanation ? [explanation] : []),
      ]);
      finish(true);
      return true;
    }
    setMood('happy');
    setMessage([`Isso, ${toPtSan(verdict.san)}! Agora o adversário responde… continue.`]);
    setPhase('waiting');
    later(REPLY_MS, () => {
      const after = apply(apply(position, uci), verdict.reply!);
      setFen(after);
      setLastMove(verdict.reply);
      setStep(step + 2);
      setPhase('playing');
      setMood('thinking');
    });
    return true;
  };

  const onSquareClick = ({ piece, square }: { piece: { pieceType: string } | null; square: string }) => {
    if (phase !== 'playing') return;
    if (piece && piece.pieceType[0] === color) {
      setSelected(square === selected ? null : square);
      return;
    }
    if (selected && !tryMove(selected, square)) setSelected(null);
  };

  const showHint = () => {
    failed.current = true;
    report(false);
    setHint(true);
    setMood('thinking');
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
    squareStyles[lastMove.slice(0, 2)] = LAST_MOVE;
    squareStyles[lastMove.slice(2, 4)] = LAST_MOVE;
  }
  if (selected) squareStyles[selected] = SELECTED;
  const hintSquare = puzzle.moves[step]?.slice(0, 2);
  if (hint && phase === 'playing' && hintSquare) squareStyles[hintSquare] = { ...squareStyles[hintSquare], ...HINT };

  const toMove = color === 'w' ? 'Brancas' : 'Pretas';
  const title =
    phase === 'solved' ? 'Resolvido!' : phase === 'revealed' ? 'Solução' : phase === 'intro' ? 'O adversário joga…' : `${toMove} jogam`;

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,auto)_minmax(360px,1fr)]">
      <div className="min-w-0">
        <div className="aspect-square w-full max-w-[min(72vh,620px)] overflow-hidden rounded-lg shadow-2xl shadow-black/40">
          <Chessboard
            options={{
              id: 'izichess-puzzle',
              position: fen,
              boardOrientation: color === 'w' ? 'white' : 'black',
              allowDragging: phase === 'playing',
              canDragPiece: ({ piece }) => piece.pieceType[0] === color,
              onPieceDrop: ({ sourceSquare, targetSquare }) => (targetSquare ? tryMove(sourceSquare, targetSquare) : false),
              onSquareClick,
              allowDrawingArrows: false,
              animationDurationInMs: 200,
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
          <CoachAvatar key={`${phase}-${mood}`} coach={coach.id} mood={mood} size={64} />
          <div className="min-w-0 flex-1">
            <h2 className="font-semibold text-stone-50">{title}</h2>
            <p className="mt-1 text-sm leading-relaxed text-stone-300">
              {color === 'w' ? 'Você está de brancas.' : 'Você está de pretas.'} Ache a melhor sequência depois do lance do
              adversário.
            </p>
            {message.map((paragraph) => (
              <p key={paragraph} className="mt-2 text-sm leading-relaxed text-stone-200">
                {paragraph}
              </p>
            ))}
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {(phase === 'playing' || phase === 'intro') && (
            <>
              <button
                type="button"
                onClick={showHint}
                disabled={hint || phase !== 'playing'}
                className="rounded-lg border border-amber-400/50 px-3 py-2 text-sm text-amber-200 hover:border-amber-300 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Dica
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
            <button
              type="button"
              onClick={onNext}
              className="rounded-lg bg-amber-400 px-4 py-2 text-sm font-semibold text-stone-900 hover:bg-amber-300"
            >
              Próximo problema
            </button>
          )}
        </div>

        {footer && <p className="mt-4 border-t border-stone-800 pt-3 text-xs text-stone-500">{footer}</p>}
      </section>
    </div>
  );
}
