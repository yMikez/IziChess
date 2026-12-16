import { describe, expect, it } from 'vitest';
import { estimateRemaining, formatDuration, freshItems } from './queue';

describe('freshItems', () => {
  const analyzed = new Set(['c', 'e']);
  const isAnalyzed = (id: string) => analyzed.has(id);

  it('pega as mais recentes até a primeira já analisada', () => {
    expect(freshItems(['a', 'b', 'c', 'd', 'e'], isAnalyzed)).toEqual(['a', 'b']);
    expect(freshItems(['a', 'b', 'c'], isAnalyzed, 1)).toEqual(['a']);
  });

  it('não sugere nada sem uma analisada como referência, ou com a mais recente já analisada', () => {
    expect(freshItems(['a', 'b'], isAnalyzed)).toEqual([]);
    expect(freshItems(['c', 'a'], isAnalyzed)).toEqual([]);
  });
});

describe('fila do lote', () => {
  it('estima o tempo pela média das partidas já feitas', () => {
    expect(estimateRemaining([], 3)).toBeUndefined();
    expect(estimateRemaining([30_000, 50_000], 0)).toBeUndefined();
    expect(estimateRemaining([30_000, 50_000], 3)).toBe(120_000);
  });

  it('escreve a duração como gente', () => {
    expect(formatDuration(20_000)).toBe('menos de 1 min');
    expect(formatDuration(4 * 60_000)).toBe('~4 min');
    expect(formatDuration(60 * 60_000)).toBe('~1 h');
    expect(formatDuration(70 * 60_000)).toBe('~1 h 10 min');
  });
});
