import type { CSSProperties } from 'react';
import { Chessboard } from 'react-chessboard';
import type { GameReview, MoveReview } from '../../lib/analysis/types';
import { CLASSIFICATIONS } from './classification';

interface BoardPanelProps {
  review: GameReview;
  ply: number;
  orientation: 'white' | 'black';
  /** Variante mostrada por cima da partida (linha do coach). */
  variant?: { fen: string; lastMove?: string };
}

const LAST_MOVE_STYLE: CSSProperties = { backgroundColor: 'rgba(250, 204, 21, 0.32)' };
const VARIANT_MOVE_STYLE: CSSProperties = { backgroundColor: 'rgba(56, 189, 248, 0.38)' };
const BEST_MOVE_ARROW = '#0aac23';
/** Lances bons o bastante para não mostrar "o melhor era". */
const NO_HINT = new Set(['brilliant', 'great', 'best', 'excellent', 'book', 'forced']);

export function BoardPanel({ review, ply, orientation, variant }: BoardPanelProps) {
  const position = review.positions[ply]!;
  // Numa variante, nada da partida (selo, seta do melhor lance) aparece.
  const move = ply > 0 && !variant ? review.moves[ply - 1] : undefined;
  const lastMove = variant ? variant.lastMove : position.lastMove?.uci;
  const highlight = variant ? VARIANT_MOVE_STYLE : LAST_MOVE_STYLE;

  const squareStyles: Record<string, CSSProperties> = {};
  if (lastMove) {
    squareStyles[lastMove.slice(0, 2)] = highlight;
    squareStyles[lastMove.slice(2, 4)] = highlight;
  }

  const arrows =
    move?.bestMove && !NO_HINT.has(move.classification)
      ? [{ startSquare: move.bestMove.slice(0, 2), endSquare: move.bestMove.slice(2, 4), color: BEST_MOVE_ARROW }]
      : [];

  const badgeSquare = lastMove?.slice(2, 4);

  return (
    <div className="flex gap-3">
      <EvalBar review={review} ply={ply} orientation={orientation} />
      <div
        className={`aspect-square w-full max-w-[min(72vh,620px)] overflow-hidden rounded-lg shadow-2xl shadow-black/40 ${
          variant ? 'ring-2 ring-sky-400/70' : ''
        }`}
      >
        <Chessboard
          options={{
            id: 'izichess-review',
            position: variant ? variant.fen : position.fen,
            boardOrientation: orientation,
            allowDragging: false,
            allowDrawingArrows: false,
            arrows,
            animationDurationInMs: 160,
            lightSquareStyle: { backgroundColor: '#ecd9b0' },
            darkSquareStyle: { backgroundColor: '#a9805a' },
            squareRenderer: ({ square, children }) => (
              <div className="relative size-full" style={squareStyles[square]}>
                {children}
                {move && square === badgeSquare && <SquareBadge move={move} />}
              </div>
            ),
          }}
        />
      </div>
    </div>
  );
}

function SquareBadge({ move }: { move: MoveReview }) {
  const style = CLASSIFICATIONS[move.classification];
  return (
    <span
      className="pointer-events-none absolute -top-1 -right-1 z-10 flex size-[38%] max-h-7 max-w-7 items-center justify-center rounded-full text-[clamp(9px,1.4vw,13px)] font-bold text-white shadow-md ring-2 ring-stone-900"
      style={{ backgroundColor: style.color }}
      title={style.label}
    >
      {style.glyph}
    </span>
  );
}

/** Barra vertical: a parte clara é a chance de vitória das brancas. */
function EvalBar({ review, ply, orientation }: BoardPanelProps) {
  const evaluation = review.evals[ply];
  const whiteWin = evaluation?.whiteWin ?? 50;
  const whiteOnTop = orientation === 'black';
  const whiteShare = `${whiteWin}%`;
  // O número fica dentro da parte de quem está melhor, na ponta dela.
  const inWhite = whiteWin >= 50;
  const atTop = inWhite === whiteOnTop;
  const labelClass = `${atTop ? 'top-1' : 'bottom-1'} ${inWhite ? 'text-stone-800' : 'text-stone-100'}`;

  return (
    <div
      className="relative w-6 shrink-0 overflow-hidden rounded-md bg-stone-700"
      role="img"
      aria-label={evaluation ? `Avaliação ${evaluation.scoreText}` : 'Avaliação pendente'}
    >
      <div
        className="absolute inset-x-0 bg-stone-100 transition-[height] duration-300"
        style={{ height: whiteShare, [whiteOnTop ? 'top' : 'bottom']: 0 }}
      />
      {evaluation && (
        <span className={`absolute inset-x-0 text-center text-[10px] font-semibold ${labelClass}`}>
          {evaluation.scoreText.replace(/^\+/, '')}
        </span>
      )}
    </div>
  );
}
