import type { CSSProperties } from 'react';
import { Chessboard, defaultArrowOptions } from 'react-chessboard';
import type { GameReview, MoveReview } from '../../lib/analysis/types';
import { formatBarScore } from '../../lib/eval/score';
import { CLASSIFICATIONS } from './classification';
import { ClassificationSymbol } from './ClassificationBadge';

interface BoardPanelProps {
  review: GameReview;
  ply: number;
  orientation: 'white' | 'black';
  /** Variante mostrada por cima da partida (linha do coach). */
  variant?: { fen: string; lastMove?: string };
}

const LAST_MOVE_STYLE: CSSProperties = { backgroundColor: 'var(--board-last-move)' };
const VARIANT_MOVE_STYLE: CSSProperties = { backgroundColor: 'var(--info-overlay)' };
/** A seta do melhor lance leva a cor do lance jogado, a 70%. */
const ARROW_OPTIONS = { ...defaultArrowOptions, opacity: 0.7 };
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
      ? [{ startSquare: move.bestMove.slice(0, 2), endSquare: move.bestMove.slice(2, 4), color: CLASSIFICATIONS[move.classification].color }]
      : [];

  const badgeSquare = lastMove?.slice(2, 4);

  return (
    // Uma coluna: o tabuleiro ocupa no máximo 55% da altura, para o coach caber logo abaixo.
    <div className="flex justify-center gap-3">
      <EvalBar review={review} ply={ply} orientation={orientation} />
      <div
        className={`aspect-square w-full max-w-[min(55vh,100%)] overflow-hidden rounded-chip full:max-w-[min(calc(100vh-11rem),760px)] ${
          variant ? 'ring-2 ring-info/70' : ''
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
            arrowOptions: ARROW_OPTIONS,
            animationDurationInMs: 160,
            lightSquareStyle: { backgroundColor: 'var(--board-light)' },
            darkSquareStyle: { backgroundColor: 'var(--board-dark)' },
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
      className={`pointer-events-none absolute -top-1 -right-1 z-10 flex size-[38%] max-h-7 max-w-7 items-center justify-center rounded-full text-xs text-ink ring-2 ring-ink ${style.bg}`}
      title={style.label}
    >
      <ClassificationSymbol classification={move.classification} size={14} />
      <span className="sr-only">{style.label}</span>
    </span>
  );
}

/** Barra vertical: a parte clara é a chance de vitória das brancas. */
function EvalBar({ review, ply, orientation }: BoardPanelProps) {
  const evaluation = review.evals[ply];
  const whiteWin = evaluation?.whiteWin ?? 50;
  const whiteOnTop = orientation === 'black';
  const whiteShare = whiteWin / 100;
  // O número fica dentro da parte de quem está melhor, na ponta dela.
  const inWhite = whiteWin >= 50;
  const atTop = inWhite === whiteOnTop;
  const labelClass = `${atTop ? 'top-1' : 'bottom-1'} ${inWhite ? 'text-ink' : 'text-fg'}`;

  return (
    <div
      className="relative w-9 shrink-0 overflow-hidden rounded-chip bg-line"
      role="img"
      aria-label={evaluation ? `Avaliação ${evaluation.scoreText}` : 'Avaliação pendente'}
    >
      <div
        className={`absolute inset-0 bg-ivory transition-transform duration-(--dur-slow) ease-(--ease-spring) ${whiteOnTop ? 'origin-top' : 'origin-bottom'}`}
        style={{ transform: `scaleY(${whiteShare})` }}
      />
      {evaluation && (
        <span className={`absolute inset-x-0 text-center font-num text-xs font-semibold ${labelClass}`}>
          {formatBarScore(evaluation.scoreText)}
        </span>
      )}
    </div>
  );
}
