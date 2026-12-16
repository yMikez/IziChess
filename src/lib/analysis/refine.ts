import { LOSS_LIMITS, ONLY_MOVE_GAP } from './classify';
import type { GameReview } from './types';

/** Limites onde um erro de avaliação muda a categoria de um jeito que importa. */
const DECISIVE_LIMITS = [LOSS_LIMITS.good, LOSS_LIMITS.inaccuracy, LOSS_LIMITS.mistake];
/** Margem em torno de um limite que ainda pede confirmação (p.p.). */
const NEAR_LIMIT = 2.5;

/**
 * Escolhe as posições que merecem a análise profunda, da mais importante
 * para a menos importante:
 * - candidatos a brilhante (sacrifício quase sem perda) e a lance único;
 * - lances de imprecisão para pior, para confirmar o erro antes de acusá-lo;
 * - lances perto de um limite de categoria.
 *
 * Um lance depende de duas posições (antes e depois), então os dois lados
 * entram juntos. Posições já aprofundadas e terminais ficam de fora.
 */
export function planRefinements(review: GameReview, alreadyDeep: ReadonlySet<number>, budget: number): number[] {
  if (budget <= 0) return [];
  const priority = new Map<number, number>();
  const want = (ply: number, score: number) => {
    if (alreadyDeep.has(ply) || review.positions[ply]?.isTerminal) return;
    priority.set(ply, Math.max(priority.get(ply) ?? 0, score));
  };

  for (const move of review.moves) {
    if (!move || move.classification === 'book' || move.classification === 'forced') continue;
    const before = move.ply - 1;
    const after = move.ply;

    if (move.isSacrifice && move.loss <= LOSS_LIMITS.good) {
      want(before, 100);
      want(after, 100);
    }
    if (move.loss === 0 && !move.isObvious && (move.secondBestGap ?? 0) >= ONLY_MOVE_GAP - 5) {
      want(before, 80);
      want(after, 80);
    }
    if (move.loss > LOSS_LIMITS.good) {
      want(before, 50 + Math.min(move.loss, 40));
      want(after, 50 + Math.min(move.loss, 40));
    } else if (DECISIVE_LIMITS.some((limit) => Math.abs(move.loss - limit) <= NEAR_LIMIT)) {
      want(before, 20);
      want(after, 20);
    }
  }

  return [...priority.entries()]
    .sort((a, b) => b[1] - a[1] || a[0] - b[0])
    .slice(0, budget)
    .map(([ply]) => ply)
    .sort((a, b) => a - b);
}
