import type { CSSProperties } from 'react';
import { Chessboard, defaultArrowOptions } from 'react-chessboard';
import type { GameReview, MoveReview } from '../../lib/analysis/types';
import { formatBarScore } from '../../lib/eval/score';
import { CLASSIFICATIONS } from './classification';
import { ClassificationSymbol } from './ClassificationBadge';
import { lastMoveStyle, SELECTED_STYLE, SOLUTION_ARROW, VARIANT_MOVE_STYLE } from '../ui/board';
import { MoveTargetMark, turnOf, useMoveInput } from '../ui/moveInput';
import { BoardFrame, useBoardOptions } from '../ui/BoardFrame';

interface BoardPanelProps {
  review: GameReview;
  ply: number;
  orientation: 'white' | 'black';
  /** Variante mostrada por cima da partida (linha do coach ou sua). */
  variant?: { fen: string; lastMove?: string };
  /** Avaliação da variante, quando o motor já olhou (só nas suas linhas). */
  variantEval?: Evaluation;
  /** Um lance seu no tabuleiro: começa (ou continua) uma linha sua. */
  onMove?: (from: string, to: string) => boolean;
}

/** A seta do melhor lance leva a cor do lance jogado, a 70%. */
const ARROW_OPTIONS = { ...defaultArrowOptions, opacity: 0.85 };
/** Lances bons o bastante para não mostrar "o melhor era". */
const NO_HINT = new Set(['brilliant', 'great', 'best', 'excellent', 'book', 'forced']);

export function BoardPanel({ review, ply, orientation, variant, variantEval, onMove }: BoardPanelProps) {
  const position = review.positions[ply]!;
  // Numa variante, nada da partida (selo, seta do melhor lance) aparece.
  const move = ply > 0 && !variant ? review.moves[ply - 1] : undefined;
  const lastMove = variant ? variant.lastMove : position.lastMove?.uci;
  const highlight = (square: string) => (variant ? VARIANT_MOVE_STYLE : lastMoveStyle(square));

  const boardFen = variant ? variant.fen : position.fen;
  // Qualquer lado mexe, na vez dele: o lance vira uma linha sua.
  const input = useMoveInput({ fen: boardFen, color: onMove ? turnOf(boardFen) : null, onMove: onMove ?? (() => false) });

  const squareStyles: Record<string, CSSProperties> = {};
  if (lastMove) {
    squareStyles[lastMove.slice(0, 2)] = highlight(lastMove.slice(0, 2));
    squareStyles[lastMove.slice(2, 4)] = highlight(lastMove.slice(2, 4));
  }
  if (input.selected) squareStyles[input.selected] = SELECTED_STYLE;

  // A seta do melhor lance é sempre verde ("o melhor"): na cor do lance jogado, um "Bom" deixava a seta apagada.
  const arrows =
    move?.bestMove && !NO_HINT.has(move.classification)
      ? [{ startSquare: move.bestMove.slice(0, 2), endSquare: move.bestMove.slice(2, 4), color: SOLUTION_ARROW }]
      : [];

  const badgeSquare = lastMove?.slice(2, 4);
  const boardOptions = useBoardOptions();

  return (
    // Uma coluna: o tabuleiro ocupa no máximo 55% da altura, para o coach caber logo abaixo.
    <div className="flex justify-center gap-3">
      <EvalBar review={review} ply={ply} orientation={orientation} override={variant ? variantEval : undefined} />
      <BoardFrame
        className={`aspect-square w-full max-w-[min(55vh,100%)] full:max-w-[min(calc(100vh-11rem),760px)] ${
          variant ? 'outline-2 outline-offset-2 outline-info/70' : ''
        }`}
      >
        <Chessboard
          options={{
            id: 'izichess-review',
            position: boardFen,
            boardOrientation: orientation,
            ...input.options,
            allowDrawingArrows: false,
            arrows,
            arrowOptions: ARROW_OPTIONS,
            animationDurationInMs: 160,
            ...boardOptions,
            squareRenderer: ({ square, children }) => (
              <div className="relative size-full" style={squareStyles[square]}>
                {children}
                <MoveTargetMark kind={input.targets.get(square)} />
                {move && square === badgeSquare && <SquareBadge move={move} />}
              </div>
            ),
          }}
        />
      </BoardFrame>
    </div>
  );
}

function SquareBadge({ move }: { move: MoveReview }) {
  const style = CLASSIFICATIONS[move.classification];
  return (
    <span
      className={`pointer-events-none absolute -top-1.5 -right-1.5 z-10 flex size-[42%] max-h-8 max-w-8 items-center justify-center rounded-full border-2 border-ink text-ink ${style.bg}`}
      title={style.label}
    >
      <ClassificationSymbol classification={move.classification} size={16} />
      <span className="sr-only">{style.label}</span>
    </span>
  );
}

/** Barra vertical: a parte clara é a chance de vitória das brancas. */
interface Evaluation {
  whiteWin: number;
  scoreText: string;
}

function EvalBar({ review, ply, orientation, override }: Pick<BoardPanelProps, 'review' | 'ply' | 'orientation'> & { override?: Evaluation }) {
  const evaluation: Evaluation | undefined = override ?? review.evals[ply];
  const whiteWin = evaluation?.whiteWin ?? 50;
  const whiteOnTop = orientation === 'black';
  const whiteShare = whiteWin / 100;
  // O número fica dentro da parte de quem está melhor, na ponta dela.
  const inWhite = whiteWin >= 50;
  const atTop = inWhite === whiteOnTop;
  const labelClass = `${atTop ? 'top-1' : 'bottom-1'} ${inWhite ? 'text-ink' : 'text-fg'}`;

  return (
    <div
      className="relative w-9 shrink-0 overflow-hidden rounded-chip border-2 border-ink bg-ink"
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
