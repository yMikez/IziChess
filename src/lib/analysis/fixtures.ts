import { parsePgn } from '../chess/game';
import type { Classification, EngineLine, GameReview, MoveReview, PositionEval } from './types';

/** Revisões prontas para os testes (não entram na extensão). */

const line = (moves: string[], score: EngineLine['score']): EngineLine => ({ score, whiteWin: 50, scoreText: '0.00', moves });

/**
 * O mate pastor: as pretas jogam 3...Cf6?? e levam 4.Dxf7#. Avaliações
 * sintéticas, só o que o professor precisa para nomear o erro.
 */
export function scholarsMate(): GameReview {
  const game = parsePgn(
    '[White "Ana"]\n[Black "Bia"]\n[Result "1-0"]\n[TimeControl "180+2"]\n[UTCDate "2026.12.01"]\n\n1. e4 e5 2. Qh5 Nc6 3. Bc4 Nf6 4. Qxf7# 1-0',
  );
  const classifications: Classification[] = ['book', 'book', 'good', 'good', 'good', 'blunder', 'best'];
  const evals: PositionEval[] = game.positions.map((_position, ply) => ({
    ply,
    quality: 'deep',
    whiteWin: ply === 6 ? 100 : 55,
    scoreText: ply === 6 ? 'M1' : '+0.30',
    bestMove: null,
    lines:
      ply === 5
        ? [line(['g7g6', 'h5f3'], { kind: 'cp', value: -30 })]
        : ply === 6
          ? [line(['h5f7'], { kind: 'mate', value: 1 })]
          : [],
    nodes: 0,
    depth: 0,
  }));
  const moves: MoveReview[] = game.positions.slice(1).map((position, index) => ({
    ply: index + 1,
    color: index % 2 === 0 ? 'w' : 'b',
    san: position.lastMove!.san,
    uci: position.lastMove!.uci,
    classification: classifications[index]!,
    loss: classifications[index] === 'blunder' ? 45 : 0,
    accuracy: classifications[index] === 'blunder' ? 10 : 100,
    winBefore: 50,
    winAfter: classifications[index] === 'blunder' ? 0 : 50,
    bestMove: classifications[index] === 'blunder' ? 'g7g6' : undefined,
    isSacrifice: false,
    isObvious: false,
    deep: true,
  }));
  return {
    headers: game.headers,
    positions: game.positions,
    evals,
    moves,
    accuracy: { w: 95, b: 40 },
    opening: { eco: 'C20', name: "King's Pawn Game: Wayward Queen Attack" },
  };
}
