import { describe, expect, it } from 'vitest';
import type { SavedAnalysis } from '../storage/analyses';
import { homeSummary, playedAt } from './home';

/** Uma análise salva só com o que o resumo lê. */
function record(options: {
  white: string;
  black: string;
  result: string;
  date: string;
  time?: string;
  whiteElo?: string;
  blackElo?: string;
  accuracy?: { w?: number; b?: number };
  analyzedAt?: number;
}): SavedAnalysis {
  const pgn = [
    `[White "${options.white}"]`,
    `[Black "${options.black}"]`,
    `[Result "${options.result}"]`,
    `[UTCDate "${options.date}"]`,
    ...(options.time ? [`[UTCTime "${options.time}"]`] : []),
    '',
    `1. e4 e5 ${options.result}`,
  ].join('\n');
  return {
    key: `${options.white}-${options.black}-${options.date}-${options.time ?? ''}`,
    format: 1,
    pgn,
    summary: {
      white: options.white,
      black: options.black,
      whiteElo: options.whiteElo,
      blackElo: options.blackElo,
      result: options.result,
      plies: 2,
      accuracy: options.accuracy ?? {},
    },
    evals: [],
    settings: {} as SavedAnalysis['settings'],
    analyzedAt: options.analyzedAt ?? 0,
  };
}

describe('playedAt', () => {
  it('usa a data e a hora do PGN', () => {
    expect(playedAt(record({ white: 'a', black: 'b', result: '1-0', date: '2026.12.15', time: '13:05:00' }))).toBe(
      Date.UTC(2026, 11, 15, 13, 5),
    );
  });

  it('sem data, usa quando foi analisada', () => {
    expect(playedAt(record({ white: 'a', black: 'b', result: '1-0', date: '????.??.??', analyzedAt: 42 }))).toBe(42);
  });
});

describe('homeSummary', () => {
  it('pega a última partida jogada (não a última analisada) e o lado de quem treina', () => {
    const summary = homeSummary(
      [
        record({ white: 'Eu', black: 'Ana', result: '0-1', date: '2026.12.10', analyzedAt: 9, accuracy: { w: 70 } }),
        record({ white: 'Bia', black: 'eu', result: '0-1', date: '2026.12.12', analyzedAt: 1, accuracy: { b: 91.5 } }),
      ],
      'EU',
    );
    expect(summary?.last).toMatchObject({ opponent: 'Bia', color: 'b', result: 'win', accuracy: 91.5, exact: false });
    expect(summary?.games).toBe(2);
    expect(summary?.averageAccuracy).toBeCloseTo(80.75);
  });

  it('o rating das últimas dez, da mais antiga para a mais nova, pulando as sem rating', () => {
    const records = Array.from({ length: 12 }, (_, index) =>
      record({
        white: 'eu',
        black: `rival${index}`,
        result: '1-0',
        date: `2026.11.${String(index + 1).padStart(2, '0')}`,
        whiteElo: index === 5 ? '?' : String(1400 + index),
      }),
    );
    const summary = homeSummary(records, 'eu');
    expect(summary?.games).toBe(10);
    expect(summary?.ratings).toEqual([1402, 1403, 1404, 1406, 1407, 1408, 1409, 1410, 1411]);
  });

  it('ignora partidas de outras pessoas e sem resultado', () => {
    expect(
      homeSummary(
        [
          record({ white: 'Kasparov', black: 'Topalov', result: '1-0', date: '1999.01.20' }),
          record({ white: 'eu', black: 'x', result: '*', date: '2026.12.01' }),
        ],
        'eu',
      ),
    ).toBeUndefined();
  });
});
