import { describe, expect, it } from 'vitest';
import { estimateRemaining, formatDuration } from './queue';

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
