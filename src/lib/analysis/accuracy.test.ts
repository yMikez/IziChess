import { describe, expect, it } from 'vitest';
import { gameAccuracy, moveAccuracy } from './accuracy';

describe('moveAccuracy', () => {
  it('é 100 sem perda', () => {
    expect(moveAccuracy(0)).toBe(100);
    expect(moveAccuracy(-3)).toBe(100);
  });

  it('segue a curva do Lichess', () => {
    expect(moveAccuracy(10)).toBeCloseTo(64.6, 1);
    expect(moveAccuracy(30)).toBeCloseTo(25.8, 1);
  });

  it('nunca fica negativa', () => {
    expect(moveAccuracy(100)).toBe(0);
  });
});

describe('gameAccuracy', () => {
  it('partida sem erros dá 100 para os dois', () => {
    const moves = Array.from({ length: 20 }, (_, i) => ({ color: i % 2 === 0 ? ('w' as const) : ('b' as const), loss: 0 }));
    const wins = Array.from({ length: 21 }, () => 50);
    expect(gameAccuracy(moves, wins)).toEqual({ w: 100, b: 100 });
  });

  it('um erro grave derruba mais que vários pequenos', () => {
    const color = (i: number) => (i % 2 === 0 ? ('w' as const) : ('b' as const));
    const wins = Array.from({ length: 21 }, () => 50);
    const oneBlunder = Array.from({ length: 20 }, (_, i) => ({ color: color(i), loss: i === 10 ? 40 : 0 }));
    const smallSlips = Array.from({ length: 20 }, (_, i) => ({ color: color(i), loss: i % 2 === 0 ? 2 : 0 }));
    const blunderAccuracy = gameAccuracy(oneBlunder, wins).w!;
    expect(blunderAccuracy).toBeLessThan(gameAccuracy(smallSlips, wins).w!);
    expect(gameAccuracy(oneBlunder, wins).b).toBe(100);
  });

  it('exige uma avaliação por posição', () => {
    expect(gameAccuracy([{ color: 'w', loss: 0 }], [50])).toEqual({});
  });
});
