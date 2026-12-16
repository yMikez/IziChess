import { describe, expect, it } from 'vitest';
import { comparisonMatrix, configLabel, formatNodes, pickReference, type BenchConfig, type BenchRun } from './benchmark';

function fakeRun(config: BenchConfig): BenchRun {
  return { config, engineName: 'teste', loadMs: 0, totalMs: 0, positions: [] };
}

describe('rótulos', () => {
  it('formata orçamentos de nós', () => {
    expect(formatNodes(500_000)).toBe('500 mil nós');
    expect(formatNodes(2_000_000)).toBe('2 M nós');
    expect(formatNodes(1_500_000)).toBe('1,5 M nós');
  });

  it('descreve a configuração', () => {
    expect(configLabel({ flavor: 'full', threads: 11, hashMb: 128, nodes: 2_000_000 })).toBe(
      'Completo · 2 M nós · 11 threads',
    );
    expect(configLabel({ flavor: 'lite', threads: 1, hashMb: 16, depth: 12 })).toBe('Lite · prof. 12 · 1 thread');
  });
});

describe('pickReference', () => {
  it('escolhe o motor completo com o maior orçamento de nós', () => {
    const runs = [
      fakeRun({ flavor: 'lite', threads: 8, hashMb: 128, nodes: 50_000_000 }),
      fakeRun({ flavor: 'full', threads: 8, hashMb: 128, nodes: 8_000_000 }),
      fakeRun({ flavor: 'full', threads: 8, hashMb: 128, depth: 30 }),
      fakeRun({ flavor: 'full', threads: 8, hashMb: 128, nodes: 2_000_000 }),
    ];
    expect(pickReference(runs)).toBe(runs[1]);
  });

  it('cai para a maior profundidade quando não há limite de nós', () => {
    const runs = [
      fakeRun({ flavor: 'full', threads: 8, hashMb: 128, depth: 14 }),
      fakeRun({ flavor: 'full', threads: 8, hashMb: 128, depth: 18 }),
    ];
    expect(pickReference(runs)).toBe(runs[1]);
  });

  it('não escolhe nada sem motor completo', () => {
    expect(pickReference([fakeRun({ flavor: 'lite', threads: 1, hashMb: 16, nodes: 1000 })])).toBeUndefined();
  });
});

describe('comparisonMatrix', () => {
  it('usa só limites de nós, com o completo mais fundo por último', () => {
    const matrix = comparisonMatrix(11);
    expect(matrix.every((config) => config.nodes !== undefined && config.depth === undefined)).toBe(true);
    expect(pickReference(matrix.map(fakeRun))?.config).toEqual(matrix.at(-1));
  });
});
