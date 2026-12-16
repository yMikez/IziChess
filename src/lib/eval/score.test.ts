import { describe, expect, it } from 'vitest';
import { formatBarScore, formatScore, whiteWinPercent, winPercent } from './score';

describe('winPercent', () => {
  it('é 50% com a posição igual', () => {
    expect(winPercent({ kind: 'cp', value: 0 })).toBe(50);
  });

  it('é simétrica', () => {
    const plus = winPercent({ kind: 'cp', value: 150 });
    const minus = winPercent({ kind: 'cp', value: -150 });
    expect(plus + minus).toBeCloseTo(100, 10);
  });

  it('segue a curva de referência (+1 peão ≈ 59%)', () => {
    expect(winPercent({ kind: 'cp', value: 100 })).toBeCloseTo(59.1, 1);
  });

  it('pesa mais um peão perdido em posição igual do que em posição ganha', () => {
    const lossWhenEqual = winPercent({ kind: 'cp', value: 0 }) - winPercent({ kind: 'cp', value: -200 });
    const lossWhenWinning = winPercent({ kind: 'cp', value: 800 }) - winPercent({ kind: 'cp', value: 600 });
    expect(lossWhenEqual).toBeGreaterThan(lossWhenWinning * 3);
  });

  it('trata mate como certeza', () => {
    expect(winPercent({ kind: 'mate', value: 3 })).toBe(100);
    expect(winPercent({ kind: 'mate', value: -1 })).toBe(0);
    expect(winPercent({ kind: 'mate', value: 0 })).toBe(0);
  });
});

describe('whiteWinPercent', () => {
  it('inverte quando as pretas jogam', () => {
    expect(whiteWinPercent({ kind: 'mate', value: 2 }, 'b')).toBe(0);
    expect(whiteWinPercent({ kind: 'mate', value: 0 }, 'b')).toBe(100);
  });
});

describe('formatScore', () => {
  it('mostra centipeões do ponto de vista das brancas', () => {
    expect(formatScore({ kind: 'cp', value: 125 }, 'w')).toBe('+1.25');
    expect(formatScore({ kind: 'cp', value: 125 }, 'b')).toBe('-1.25');
    expect(formatScore({ kind: 'cp', value: 0 }, 'b')).toBe('0.00');
  });

  it('mostra mates com sinal', () => {
    expect(formatScore({ kind: 'mate', value: 3 }, 'w')).toBe('M3');
    expect(formatScore({ kind: 'mate', value: 3 }, 'b')).toBe('-M3');
    expect(formatScore({ kind: 'mate', value: -2 }, 'b')).toBe('M2');
    expect(formatScore({ kind: 'mate', value: 0 }, 'w')).toBe('#');
  });
});

describe('formatBarScore', () => {
  it('encurta peões para uma casa decimal, sem o sinal de mais', () => {
    expect(formatBarScore('+0.14')).toBe('0.1');
    expect(formatBarScore('-0.14')).toBe('-0.1');
    expect(formatBarScore('+0.19')).toBe('0.2');
    expect(formatBarScore('-0.04')).toBe('0.0');
    expect(formatBarScore('0.00')).toBe('0.0');
  });

  it('a partir de 10 peões, só a parte inteira', () => {
    expect(formatBarScore('+12.35')).toBe('12');
    expect(formatBarScore('-10.80')).toBe('-10');
  });

  it('deixa mate e resultado como estão', () => {
    expect(formatBarScore('M3')).toBe('M3');
    expect(formatBarScore('-M12')).toBe('-M12');
    expect(formatBarScore('#')).toBe('#');
    expect(formatBarScore('1-0')).toBe('1-0');
    expect(formatBarScore('½-½')).toBe('½-½');
  });
});
