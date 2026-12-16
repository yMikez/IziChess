import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it } from 'vitest';
import { DEFAULT_ANALYSIS_SETTINGS } from '../analysis/analyzer';
import { parsePgn } from '../chess/game';
import { OPERA_GAME_1858 } from '../chess/sample-games';
import { ANALYSIS_FORMAT, AnalysisStore, gameKey, type SavedAnalysis } from './analyses';
import { openDatabase } from './db';

const freshStore = () => new AnalysisStore(openDatabase(new IDBFactory()));

function record(key: string, analyzedAt: number, overrides: Partial<SavedAnalysis> = {}): SavedAnalysis {
  return {
    key,
    format: ANALYSIS_FORMAT,
    pgn: '1. e4 *',
    summary: { white: 'A', black: 'B', plies: 1, accuracy: {} },
    evals: [],
    settings: DEFAULT_ANALYSIS_SETTINGS,
    analyzedAt,
    ...overrides,
  };
}

describe('gameKey', () => {
  it('é a mesma para o mesmo jogo, venha o PGN como vier', async () => {
    const withHeaders = parsePgn(OPERA_GAME_1858.pgn);
    const movesOnly = parsePgn(withHeaders.positions.slice(1).map((p) => p.lastMove!.san).join(' '));
    expect(await gameKey(withHeaders)).toBe(await gameKey(movesOnly));
  });

  it('muda quando um lance muda', async () => {
    expect(await gameKey(parsePgn('1. e4 e5'))).not.toBe(await gameKey(parsePgn('1. e4 c5')));
  });
});

describe('AnalysisStore', () => {
  it('guarda, lê e apaga', async () => {
    const store = freshStore();
    expect(await store.get('x')).toBeUndefined();
    await store.put(record('x', 1));
    expect((await store.get('x'))?.summary.white).toBe('A');
    await store.delete('x');
    expect(await store.get('x')).toBeUndefined();
  });

  it('ignora análises num formato antigo', async () => {
    const store = freshStore();
    await store.put(record('velha', 1, { format: ANALYSIS_FORMAT - 1 }));
    expect(await store.get('velha')).toBeUndefined();
    expect(await store.recent()).toEqual([]);
  });

  it('lista as mais recentes primeiro', async () => {
    const store = freshStore();
    await store.put(record('a', 100));
    await store.put(record('b', 300));
    await store.put(record('c', 200));
    expect((await store.recent()).map((r) => r.key)).toEqual(['b', 'c', 'a']);
    expect((await store.recent(2)).map((r) => r.key)).toEqual(['b', 'c']);
  });

  it('reanalisar a mesma partida substitui a análise', async () => {
    const store = freshStore();
    await store.put(record('a', 100));
    await store.put(record('a', 500, { summary: { white: 'Nova', black: 'B', plies: 1, accuracy: {} } }));
    const all = await store.recent();
    expect(all).toHaveLength(1);
    expect(all[0]!.summary.white).toBe('Nova');
  });

  it('sabe quais partidas do chess.com já foram analisadas', async () => {
    const store = freshStore();
    const summary = (link?: string) => ({ summary: { white: 'A', black: 'B', plies: 1, accuracy: {}, link } });
    await store.put(record('a', 1, summary('https://www.chess.com/game/live/123')));
    await store.put(record('b', 2, summary('https://www.chess.com/game/daily/456')));
    await store.put(record('c', 3, summary('https://lichess.org/abc')));
    await store.put(record('d', 4, summary()));
    expect([...(await store.chessComIds())].sort()).toEqual(['daily/456', 'live/123']);
  });
});
