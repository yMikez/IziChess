import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { compareRuns, runBenchmark, summarize, type BenchConfig } from '../src/lib/bench/benchmark';
import { parsePgn } from '../src/lib/chess/game';
import { OPERA_GAME_1858 } from '../src/lib/chess/sample-games';
import { UciEngine } from '../src/lib/engine/engine';
import { NodeTransport } from './helpers/node-transport';

/** Testes com o Stockfish de verdade (lite, single-thread, no Node). */
describe('UciEngine com Stockfish', () => {
  let engine: UciEngine;

  beforeAll(async () => {
    engine = await UciEngine.start(new NodeTransport(), { Hash: 16 });
  });

  afterAll(() => engine.quit());

  it('identifica o motor', () => {
    expect(engine.name).toMatch(/^Stockfish 19/);
  });

  it('acha o mate em 1 no corredor', async () => {
    const result = await engine.search('6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1', { depth: 8 });
    expect(result.bestMove).toBe('a1a8');
    expect(result.lines[0]!.score).toEqual({ kind: 'mate', value: 1 });
  });

  it('não devolve lance quando quem joga já levou mate', async () => {
    const result = await engine.search('R5k1/5ppp/8/8/8/8/8/6K1 b - - 1 1', { depth: 8 });
    expect(result.bestMove).toBeNull();
    expect(result.lines[0]?.score).toEqual({ kind: 'mate', value: 0 });
  });

  it('devolve as linhas do multipv em ordem', async () => {
    const result = await engine.search('rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1', {
      depth: 10,
      multiPv: 3,
    });
    expect(result.lines.map((line) => line.multipv)).toEqual([1, 2, 3]);
    expect(result.lines.every((line) => line.depth === 10)).toBe(true);
    expect(result.lines[0]!.pv[0]).toBe(result.bestMove);
  });

  it('roda buscas pedidas ao mesmo tempo em fila, na ordem', async () => {
    const order: string[] = [];
    const a = engine.search('6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1', { depth: 6 }).then(() => order.push('a'));
    const b = engine.search('8/8/8/8/8/8/8/k6K w - - 0 1', { depth: 6 }).then(() => order.push('b'));
    await Promise.all([a, b]);
    expect(order).toEqual(['a', 'b']);
  });
});

describe('runBenchmark', () => {
  it('analisa a partida e compara configurações', async () => {
    const game = parsePgn(OPERA_GAME_1858.pgn);
    const base: BenchConfig = { flavor: 'lite', threads: 1, hashMb: 16 };
    const shallow = await runBenchmark(game, { ...base, depth: 6 }, () => new NodeTransport());
    const deeper = await runBenchmark(game, { ...base, nodes: 50_000 }, () => new NodeTransport());

    // 33 meios-lances + posição inicial, menos a posição final de mate.
    expect(shallow.positions).toHaveLength(33);
    expect(summarize(shallow).positions).toBe(33);

    // Antes de 17. Rd8#, as brancas têm mate em 1.
    const beforeMate = deeper.positions.at(-1)!;
    expect(beforeMate.bestMove).toBe('d1d8');
    expect(beforeMate.scoreText).toBe('M1');
    expect(beforeMate.whiteWin).toBe(100);

    const self = compareRuns(deeper, deeper);
    expect(self).toEqual({ bestMoveAgreement: 1, meanWinDiff: 0, maxWinDiff: 0 });

    const cross = compareRuns(shallow, deeper);
    expect(cross.bestMoveAgreement).toBeGreaterThan(0.4);
  });
});
