import { describe, expect, it } from 'vitest';
import { analyzeGame, type AnalysisSettings } from '../src/lib/analysis/analyzer';
import { createOpeningBook } from '../src/lib/analysis/book';
import openings from '../src/data/openings.json';
import { parsePgn } from '../src/lib/chess/game';
import { OPERA_GAME_1858 } from '../src/lib/chess/sample-games';
import { UciEngine } from '../src/lib/engine/engine';
import { NodeTransport } from './helpers/node-transport';

/** Orçamento pequeno: o motor de teste é o lite single-thread no Node. */
const TEST_SETTINGS: AnalysisSettings = {
  quickNodes: 60_000,
  quickMultiPv: 2,
  deepNodes: 250_000,
  deepMultiPv: 3,
  maxDeepFraction: 0.4,
  maxDeepRounds: 2,
};

describe('analyzeGame com Stockfish', () => {
  it('revisa a Ópera de Morphy', async () => {
    const engine = await UciEngine.start(new NodeTransport(), { Hash: 32 });
    const phases = new Set<string>();
    try {
      const review = await analyzeGame({
        game: parsePgn(OPERA_GAME_1858.pgn),
        engine,
        book: createOpeningBook(openings),
        settings: TEST_SETTINGS,
        onProgress: (progress) => phases.add(progress.phase),
      });

      expect(phases).toEqual(new Set(['quick', 'deep']));
      expect(review.moves.every((move) => move !== undefined)).toBe(true);
      const bySan = (ply: number) => review.moves[ply - 1]!;

      // 1. e4 e5 2. Nf3 d6: Defesa Philidor, teoria.
      expect(review.opening?.name).toMatch(/Philidor/);
      expect(bySan(1).classification).toBe('book');
      expect(bySan(4).classification).toBe('book');

      // 16. Db8+!! entrega a dama para dar mate.
      expect(bySan(31).san).toBe('Qb8+');
      expect(bySan(31).classification).toBe('brilliant');
      // 17. Td8# é o melhor lance (e o único que dá mate).
      expect(bySan(33).san).toBe('Rd8#');
      expect(['best', 'great']).toContain(bySan(33).classification);

      // As brancas jogaram bem melhor que as pretas.
      expect(review.accuracy.w).toBeGreaterThan(review.accuracy.b!);
      // A posição final é mate: 100% para as brancas.
      expect(review.evals.at(-1)?.whiteWin).toBe(100);
    } finally {
      engine.quit();
    }
  }, 120_000);
});
