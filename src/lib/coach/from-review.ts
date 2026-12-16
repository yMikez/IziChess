import type { Square } from 'chess.js';
import type { GameReview } from '../analysis/types';
import { Position } from '../tactics/position';
import type { Coach } from './coaches';
import { explainMove, type Explanation, type MoveInput } from './explain';

/** Junta, da revisão, o que a explicação do lance `ply` precisa. */
export function moveInput(review: GameReview, ply: number): MoveInput | undefined {
  const move = review.moves[ply - 1];
  const before = review.positions[ply - 1];
  const after = review.positions[ply];
  if (!move || !before || !after) return undefined;

  const bestLine = review.evals[ply - 1]?.lines[0];
  const replyLine = review.evals[ply]?.lines[0];
  // As pontuações são do ponto de vista de quem joga naquela posição.
  const replyMate = replyLine?.score.kind === 'mate' && replyLine.score.value > 0 ? replyLine.score.value : undefined;
  const bestMate = bestLine?.score.kind === 'mate' && bestLine.score.value > 0 ? bestLine.score.value : undefined;

  const previousMove = before.lastMove;
  const twoBack = review.positions[ply - 2];
  const previousCaptured =
    previousMove && twoBack ? new Position(twoBack.fen).at(previousMove.uci.slice(2, 4) as Square)?.type : undefined;

  return {
    move,
    fenBefore: before.fen,
    fenAfter: after.fen,
    bestLine: bestLine?.moves,
    reply: replyLine?.moves,
    replyMate,
    bestMate,
    previous: previousMove ? { uci: previousMove.uci, captured: previousCaptured } : undefined,
    opponentLoss: review.moves[ply - 2]?.loss,
    evalBefore: review.evals[ply - 1]?.scoreText,
    evalAfter: review.evals[ply]?.scoreText,
    openingName: review.opening?.name,
  };
}

/** Explicação do lance `ply` (undefined enquanto o lance não foi analisado). */
export function explainPly(review: GameReview, ply: number, coach?: Coach): Explanation | undefined {
  const input = moveInput(review, ply);
  return input ? explainMove(input, coach) : undefined;
}
