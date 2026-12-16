import type { Exercise } from '../training/exercises';
import type { PuzzleProgress } from '../training/puzzles';
import { ANALYSIS_FORMAT, type SavedAnalysis } from './analyses';
import { done, request, STORES } from './db';

/**
 * Backup de tudo o que o IziChess guarda: as análises e os exercícios do
 * banco local e as preferências e o progresso do localStorage. Um arquivo
 * JSON que a pessoa guarda onde quiser; nada vai para a internet.
 */
export interface Backup {
  app: 'izichess';
  version: 1;
  exportedAt: number;
  analyses: SavedAnalysis[];
  exercises: Exercise[];
  /** Chaves `izichess:*` do localStorage. */
  settings: Record<string, string>;
}

/** O que a restauração gravou. */
export interface RestoreResult {
  analyses: number;
  exercises: number;
  settings: number;
}

const LOCAL_PREFIX = 'izichess:';
const PUZZLES_KEY = 'izichess:puzzles';

type KeyedStorage = Pick<Storage, 'length' | 'key' | 'getItem' | 'setItem' | 'removeItem'>;

function localKeys(storage: KeyedStorage): string[] {
  const keys: string[] = [];
  for (let index = 0; index < storage.length; index++) {
    const key = storage.key(index);
    if (key?.startsWith(LOCAL_PREFIX)) keys.push(key);
  }
  return keys;
}

async function readAll(db: IDBDatabase): Promise<{ analyses: SavedAnalysis[]; exercises: Exercise[] }> {
  const tx = db.transaction([STORES.analyses, STORES.exercises]);
  const [analyses, exercises] = await Promise.all([
    request<SavedAnalysis[]>(tx.objectStore(STORES.analyses).getAll()),
    request<Exercise[]>(tx.objectStore(STORES.exercises).getAll()),
  ]);
  return { analyses, exercises };
}

export async function createBackup(db: IDBDatabase, storage: KeyedStorage, now = Date.now()): Promise<Backup> {
  const { analyses, exercises } = await readAll(db);
  const settings: Record<string, string> = {};
  for (const key of localKeys(storage)) settings[key] = storage.getItem(key) ?? '';
  return { app: 'izichess', version: 1, exportedAt: now, analyses, exercises, settings };
}

/** izichess-backup-2026-12-16.json, na data local. */
export function backupFileName(now = new Date()): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `izichess-backup-${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}.json`;
}

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;

/** Lê o arquivo de backup. Lança um erro em português se não for um backup válido. */
export function parseBackup(text: string): Backup {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('Esse arquivo não é um backup do IziChess (não é um JSON válido).');
  }
  if (!isObject(data) || data.app !== 'izichess') throw new Error('Esse arquivo não é um backup do IziChess.');
  if (data.version !== 1) throw new Error('Esse backup é de uma versão mais nova do IziChess.');
  const analyses = Array.isArray(data.analyses) ? data.analyses : [];
  const exercises = Array.isArray(data.exercises) ? data.exercises : [];
  const settings = isObject(data.settings) ? data.settings : {};
  return {
    app: 'izichess',
    version: 1,
    exportedAt: typeof data.exportedAt === 'number' ? data.exportedAt : 0,
    analyses: analyses.filter(
      (record): record is SavedAnalysis =>
        isObject(record) && typeof record.key === 'string' && typeof record.pgn === 'string' && Array.isArray(record.evals),
    ),
    exercises: exercises.filter(
      (record): record is Exercise =>
        isObject(record) && typeof record.id === 'string' && typeof record.fen === 'string' && isObject(record.progress),
    ),
    settings: Object.fromEntries(
      Object.entries(settings).filter(
        (entry): entry is [string, string] => entry[0].startsWith(LOCAL_PREFIX) && typeof entry[1] === 'string',
      ),
    ),
  };
}

const playedOf = (text: string | null): number => {
  try {
    return (JSON.parse(text ?? 'null') as PuzzleProgress | null)?.played ?? -1;
  } catch {
    return -1;
  }
};

/**
 * Junta o backup ao que já está aqui, sem perder nada mais novo:
 * - análises: entra a do backup se não houver uma, ou se a daqui for mais
 *   antiga ou de um formato que não vale mais;
 * - exercícios: entra o do backup se não houver um, ou se o progresso dele
 *   for mais recente;
 * - preferências: só as que faltam aqui; o progresso nos problemas fica com
 *   quem resolveu mais.
 */
export async function restoreBackup(db: IDBDatabase, backup: Backup, storage: KeyedStorage): Promise<RestoreResult> {
  const current = await readAll(db);
  const analysisAt = new Map(
    current.analyses.map((record) => [record.key, record.format === ANALYSIS_FORMAT ? record.analyzedAt : -1]),
  );
  const exerciseAt = new Map(current.exercises.map((record) => [record.id, record.progress.updatedAt ?? 0]));

  const analyses = backup.analyses.filter((record) => {
    const here = analysisAt.get(record.key);
    return record.format === ANALYSIS_FORMAT && (here === undefined || record.analyzedAt > here);
  });
  const exercises = backup.exercises.filter((record) => {
    const here = exerciseAt.get(record.id);
    return here === undefined || (record.progress.updatedAt ?? 0) > here;
  });

  const tx = db.transaction([STORES.analyses, STORES.exercises], 'readwrite');
  for (const record of analyses) tx.objectStore(STORES.analyses).put(record);
  for (const record of exercises) tx.objectStore(STORES.exercises).put(record);
  await done(tx);

  let settings = 0;
  for (const [key, value] of Object.entries(backup.settings)) {
    const here = storage.getItem(key);
    const take = key === PUZZLES_KEY ? playedOf(value) > playedOf(here) : here === null;
    if (take) {
      storage.setItem(key, value);
      settings++;
    }
  }
  return { analyses: analyses.length, exercises: exercises.length, settings };
}

/** Quanto há guardado no banco local. */
export async function storageCounts(db: IDBDatabase): Promise<{ analyses: number; exercises: number }> {
  const tx = db.transaction([STORES.analyses, STORES.exercises]);
  const [analyses, exercises] = await Promise.all([
    request<number>(tx.objectStore(STORES.analyses).count()),
    request<number>(tx.objectStore(STORES.exercises).count()),
  ]);
  return { analyses, exercises };
}

/** Apaga tudo: o banco local e as chaves `izichess:*` do localStorage. */
export async function clearEverything(db: IDBDatabase, storage: KeyedStorage): Promise<void> {
  const tx = db.transaction([STORES.analyses, STORES.exercises], 'readwrite');
  tx.objectStore(STORES.analyses).clear();
  tx.objectStore(STORES.exercises).clear();
  await done(tx);
  for (const key of localKeys(storage)) storage.removeItem(key);
}
