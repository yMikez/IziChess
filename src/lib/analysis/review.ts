import { Chess, DEFAULT_POSITION, type Square } from 'chess.js';
import type { ParsedGame } from '../chess/game';
import { positionKey } from '../chess/fen';
import type { Color } from '../eval/score';
import { gameAccuracy, moveAccuracy } from './accuracy';
import type { OpeningBook } from './book';
import { classify } from './classify';
import { analyzeMoveMaterial, staticExchange, type Sacrifice } from './material';
import type { GameReview, MoveReview, OpeningInfo, PositionEval } from './types';

/** O que dá para saber de cada lance sem motor. */
export interface StaticMoveFacts {
  isBook: boolean;
  isForced: boolean;
  sacrifice: Sacrifice | null;
  isRecapture: boolean;
  /** Retomada, aceitar peça oferecida, captura de material solto ou peça atacada posta a salvo. */
  isObvious: boolean;
  wasInCheck: boolean;
}

export interface StaticFacts {
  /** moves[i] é o lance que leva de positions[i] a positions[i + 1]. */
  moves: StaticMoveFacts[];
  opening?: OpeningInfo;
}

/** Calcula uma vez por partida os fatos que não dependem do motor. */
export function computeStaticFacts(game: ParsedGame, book: OpeningBook): StaticFacts {
  const { positions } = game;
  const fromStart = positionKey(positions[0]?.fen ?? '') === positionKey(DEFAULT_POSITION);
  const moves: StaticMoveFacts[] = [];
  let opening: OpeningInfo | undefined;
  let stillInBook = fromStart;

  for (let i = 0; i < positions.length - 1; i++) {
    const before = positions[i]!;
    const after = positions[i + 1]!;
    const move = after.lastMove!;
    const board = new Chess(before.fen);

    const entry = stillInBook ? book.lookup(after.fen) : undefined;
    stillInBook = entry !== undefined;
    if (entry) opening = entry;

    const previous = before.lastMove;
    const material = analyzeMoveMaterial(before.fen, move.uci);
    const from = move.uci.slice(0, 2) as Square;
    const to = move.uci.slice(2, 4) as Square;
    // Captura a peça que o adversário acabou de mover.
    const takesLastMoved = previous !== undefined && move.san.includes('x') && previous.uci.slice(2, 4) === to;
    const isRecapture = takesLastMoved && previous.san.includes('x');
    // Aceitar uma peça oferecida numa troca que não perde material é o lance natural.
    const acceptsOffer = takesLastMoved && staticExchange(before.fen, from, to) >= 0;
    moves.push({
      isBook: stillInBook,
      isForced: board.moves().length === 1,
      sacrifice: material.sacrifice,
      isRecapture,
      isObvious: isRecapture || acceptsOffer || material.isWinningCapture || material.savesAttackedPiece,
      wasInCheck: board.inCheck(),
    });
  }

  return { moves, opening };
}

/**
 * Monta a revisão a partir das avaliações disponíveis. Pode ser chamada com a
 * análise pela metade: lances sem as duas avaliações ficam pendentes.
 */
export function buildReview(
  game: ParsedGame,
  facts: StaticFacts,
  evals: Array<PositionEval | undefined>,
): GameReview {
  const { positions } = game;
  const moves: Array<MoveReview | undefined> = [];

  for (let i = 0; i < positions.length - 1; i++) {
    const before = positions[i]!;
    const after = positions[i + 1]!;
    const evalBefore = evals[i];
    const evalAfter = evals[i + 1];
    const staticFacts = facts.moves[i]!;
    if (!evalBefore || !evalAfter) {
      moves.push(undefined);
      continue;
    }

    const color = before.sideToMove;
    const move = after.lastMove!;
    const pov = (whiteWin: number) => forColor(whiteWin, color);

    const bestWin = pov(evalBefore.whiteWin);
    // Se o lance jogado está entre as linhas calculadas na posição anterior, usa
    // a avaliação dessa mesma busca: compara lances avaliados nas mesmas condições.
    const playedLine = evalBefore.lines.find((line) => line.moves[0] === move.uci);
    const winAfter = playedLine ? pov(playedLine.whiteWin) : pov(evalAfter.whiteWin);
    const playedIsBest = evalBefore.bestMove === move.uci;
    // Mate forçado para quem jogou: na linha do lance (ponto de vista de quem
    // joga) ou, sem ela, na posição seguinte (ponto de vista do adversário).
    const afterScore = evalAfter.lines[0]?.score;
    const forcesMate = playedLine
      ? playedLine.score.kind === 'mate' && playedLine.score.value > 0
      : afterScore?.kind === 'mate' && afterScore.value < 0;
    const neutral = staticFacts.isBook || staticFacts.isForced;
    const loss = playedIsBest || neutral ? 0 : Math.max(0, bestWin - winAfter);

    const [first, second] = evalBefore.lines;
    const secondBestGap = first && second ? pov(first.whiteWin) - pov(second.whiteWin) : undefined;
    const previous = moves[i - 1];
    const confirmed = evalBefore.quality !== 'quick' && evalAfter.quality !== 'quick';

    const classification = classify({
      loss,
      playedIsBest,
      winBefore: bestWin,
      winAfter,
      secondBestGap,
      isBook: staticFacts.isBook,
      isForced: staticFacts.isForced,
      isSacrifice: staticFacts.sacrifice !== null,
      isRecapture: staticFacts.isRecapture,
      isObvious: staticFacts.isObvious,
      confirmed,
      wasInCheck: staticFacts.wasInCheck,
      forcesMate,
      opportunity: previous ? previous.loss : 0,
    });

    moves.push({
      ply: i + 1,
      color,
      san: move.san,
      uci: move.uci,
      classification,
      loss,
      accuracy: moveAccuracy(loss),
      winBefore: bestWin,
      winAfter,
      bestMove: playedIsBest || !evalBefore.bestMove ? undefined : evalBefore.bestMove,
      secondBestGap,
      isSacrifice: staticFacts.sacrifice !== null,
      isObvious: staticFacts.isObvious,
      deep: confirmed,
    });
  }

  const complete = moves.every((move) => move !== undefined);
  const accuracy = complete
    ? gameAccuracy(
        moves.map((move) => ({ color: move!.color, loss: move!.loss })),
        evals.map((evaluation) => evaluation!.whiteWin),
      )
    : {};

  return { headers: game.headers, positions, evals, moves, accuracy, opening: facts.opening };
}

/** Chance de vitória do ponto de vista de uma cor, a partir da das brancas. */
export function forColor(whiteWin: number, color: Color): number {
  return color === 'w' ? whiteWin : 100 - whiteWin;
}
