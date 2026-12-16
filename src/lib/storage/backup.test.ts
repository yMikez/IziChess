import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it } from 'vitest';
import { DEFAULT_ANALYSIS_SETTINGS } from '../analysis/analyzer';
import type { Exercise } from '../training/exercises';
import { ANALYSIS_FORMAT, type SavedAnalysis } from './analyses';
import { backupFileName, clearEverything, createBackup, parseBackup, restoreBackup, storageCounts } from './backup';
import { openDatabase, STORES } from './db';

/** localStorage em memória, com a mesma interface. */
class MemoryStorage {
  private items = new Map<string, string>();
  get length() {
    return this.items.size;
  }
  key(index: number) {
    return [...this.items.keys()][index] ?? null;
  }
  getItem(key: string) {
    return this.items.get(key) ?? null;
  }
  setItem(key: string, value: string) {
    this.items.set(key, value);
  }
  removeItem(key: string) {
    this.items.delete(key);
  }
}

function analysis(key: string, analyzedAt: number, format = ANALYSIS_FORMAT): SavedAnalysis {
  return {
    key,
    format,
    pgn: '1. e4 *',
    summary: { white: 'A', black: 'B', plies: 1, accuracy: {} },
    evals: [],
    settings: DEFAULT_ANALYSIS_SETTINGS,
    analyzedAt,
  };
}

function exercise(id: string, updatedAt?: number): Exercise {
  return {
    id,
    gameKey: 'g',
    ply: 1,
    fen: '8/8/8/8/8/8/8/8 w - - 0 1',
    color: 'w',
    played: { san: 'e4', uci: 'e2e4', classification: 'blunder', loss: 30 },
    bestWin: 60,
    lines: [],
    game: { white: 'A', black: 'B' },
    createdAt: 1,
    progress: { status: updatedAt ? 'solved' : 'new', misses: 0, hints: 0, solvedCount: updatedAt ? 1 : 0, updatedAt },
  };
}

async function seed(db: IDBDatabase, analyses: SavedAnalysis[], exercises: Exercise[]) {
  const tx = db.transaction([STORES.analyses, STORES.exercises], 'readwrite');
  for (const record of analyses) tx.objectStore(STORES.analyses).put(record);
  for (const record of exercises) tx.objectStore(STORES.exercises).put(record);
  await new Promise((resolve) => (tx.oncomplete = resolve));
}

const freshDb = () => openDatabase(new IDBFactory());

describe('backup', () => {
  it('exporta e restaura tudo numa instalação vazia', async () => {
    const source = await freshDb();
    await seed(source, [analysis('a', 10)], [exercise('a:1', 5)]);
    const local = new MemoryStorage();
    local.setItem('izichess:coach', 'vovo-torre');
    local.setItem('outra-coisa', 'fica de fora');

    const backup = await createBackup(source, local, 123);
    expect(backup.exportedAt).toBe(123);
    expect(Object.keys(backup.settings)).toEqual(['izichess:coach']);

    const target = await freshDb();
    const otherLocal = new MemoryStorage();
    const result = await restoreBackup(target, parseBackup(JSON.stringify(backup)), otherLocal);
    expect(result).toEqual({ analyses: 1, exercises: 1, settings: 1 });
    expect(await storageCounts(target)).toEqual({ analyses: 1, exercises: 1 });
    expect(otherLocal.getItem('izichess:coach')).toBe('vovo-torre');
  });

  it('não troca o que aqui é mais novo', async () => {
    const db = await freshDb();
    await seed(db, [analysis('a', 20), analysis('old-format', 99, 0)], [exercise('x', 50), exercise('y', 10)]);
    const local = new MemoryStorage();
    local.setItem('izichess:coach', 'pocoto');
    local.setItem('izichess:puzzles', JSON.stringify({ rating: 1300, played: 5, results: {} }));

    const backup = parseBackup(
      JSON.stringify({
        app: 'izichess',
        version: 1,
        exportedAt: 1,
        analyses: [analysis('a', 10), analysis('old-format', 1), analysis('b', 1)],
        exercises: [exercise('x', 40), exercise('y', 30)],
        settings: {
          'izichess:coach': 'mestre-bispo',
          'izichess:puzzles': JSON.stringify({ rating: 1500, played: 40, results: {} }),
        },
      }),
    );
    const result = await restoreBackup(db, backup, local);
    // 'a' aqui é mais nova; 'old-format' aqui não vale mais; 'b' não existia.
    expect(result.analyses).toBe(2);
    // 'x' aqui tem progresso mais recente; 'y' não.
    expect(result.exercises).toBe(1);
    // O coach escolhido aqui fica; o progresso nos problemas vem de quem jogou mais.
    expect(local.getItem('izichess:coach')).toBe('pocoto');
    expect(JSON.parse(local.getItem('izichess:puzzles')!).played).toBe(40);
  });

  it('recusa arquivos que não são backup', () => {
    expect(() => parseBackup('não é json')).toThrow(/não é um backup/);
    expect(() => parseBackup('{"app":"outro"}')).toThrow(/não é um backup/);
    expect(() => parseBackup('{"app":"izichess","version":2}')).toThrow(/versão mais nova/);
    // Registros quebrados e chaves de fora são ignorados.
    const parsed = parseBackup(
      JSON.stringify({ app: 'izichess', version: 1, analyses: [{ key: 1 }], exercises: 'x', settings: { evil: 'x' } }),
    );
    expect(parsed).toMatchObject({ analyses: [], exercises: [], settings: {} });
  });

  it('apaga tudo', async () => {
    const db = await freshDb();
    await seed(db, [analysis('a', 1)], [exercise('x')]);
    const local = new MemoryStorage();
    local.setItem('izichess:coach', 'pocoto');
    local.setItem('outra-coisa', 'fica');
    await clearEverything(db, local);
    expect(await storageCounts(db)).toEqual({ analyses: 0, exercises: 0 });
    expect(local.getItem('izichess:coach')).toBeNull();
    expect(local.getItem('outra-coisa')).toBe('fica');
  });

  it('nomeia o arquivo pela data', () => {
    expect(backupFileName(new Date(2026, 11, 6))).toBe('izichess-backup-2026-12-06.json');
  });
});
