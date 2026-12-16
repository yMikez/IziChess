import { describe, expect, it } from 'vitest';
import { parseBestMove, parseInfo } from './uci';

describe('parseInfo', () => {
  it('lê uma linha completa com multipv', () => {
    const info = parseInfo(
      'info depth 14 seldepth 24 multipv 2 score cp -48 nodes 142681 nps 566194 hashfull 47 time 252 pv e7e6 d2d4 d7d5',
    );
    expect(info).toEqual({
      depth: 14,
      seldepth: 24,
      multipv: 2,
      score: { kind: 'cp', value: -48 },
      nodes: 142681,
      nps: 566194,
      hashfull: 47,
      timeMs: 252,
      pv: ['e7e6', 'd2d4', 'd7d5'],
    });
  });

  it('lê mate, limites e WDL', () => {
    const info = parseInfo(
      'info depth 20 seldepth 8 multipv 1 score mate -3 upperbound wdl 0 0 1000 nodes 10 time 1 pv a1a2',
    );
    expect(info?.score).toEqual({ kind: 'mate', value: -3 });
    expect(info?.bound).toBe('upper');
    expect(info?.wdl).toEqual([0, 0, 1000]);
    expect(info?.pv).toEqual(['a1a2']);
  });

  it('assume multipv 1 quando o motor não informa', () => {
    expect(parseInfo('info depth 0 score mate 0')).toEqual({
      depth: 0,
      multipv: 1,
      score: { kind: 'mate', value: 0 },
      pv: [],
    });
  });

  it('ignora linhas sem pontuação', () => {
    expect(parseInfo('info string NNUE evaluation using nn-61e7af4bb97d.nnue')).toBeNull();
    expect(parseInfo('info depth 22 currmove e2e4 currmovenumber 1')).toBeNull();
    expect(parseInfo('bestmove e2e4')).toBeNull();
  });
});

describe('parseBestMove', () => {
  it('lê lance e ponder', () => {
    expect(parseBestMove('bestmove e7e5 ponder g1f3')).toEqual({ bestMove: 'e7e5', ponder: 'g1f3' });
  });

  it('lê promoção sem ponder', () => {
    expect(parseBestMove('bestmove e7e8q')).toEqual({ bestMove: 'e7e8q' });
  });

  it('devolve null quando não há lance legal', () => {
    expect(parseBestMove('bestmove (none)')).toEqual({ bestMove: null });
  });

  it('ignora outras linhas', () => {
    expect(parseBestMove('readyok')).toBeNull();
  });
});
