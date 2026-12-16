import type { Exercise } from '../training/exercises';
import { done, openDatabase, request, STORES } from './db';

/** Exercícios do "Refaça seus erros" no banco local, com o progresso de cada um. */
export class ExerciseStore {
  constructor(private readonly db: Promise<IDBDatabase>) {}

  async all(): Promise<Exercise[]> {
    const db = await this.db;
    return request<Exercise[]>(db.transaction(STORES.exercises).objectStore(STORES.exercises).getAll());
  }

  async forGame(gameKey: string): Promise<Exercise[]> {
    const db = await this.db;
    const index = db.transaction(STORES.exercises).objectStore(STORES.exercises).index('gameKey');
    return request<Exercise[]>(index.getAll(gameKey));
  }

  async put(exercise: Exercise): Promise<void> {
    const db = await this.db;
    const tx = db.transaction(STORES.exercises, 'readwrite');
    tx.objectStore(STORES.exercises).put(exercise);
    await done(tx);
  }

  /**
   * Grava os exercícios de uma partida recém-analisada. Os que já existiam
   * ganham as linhas novas do motor, mas guardam o progresso e a data.
   * Exercícios da partida que deixaram de ser erro (análise refeita) saem.
   */
  async syncGame(gameKey: string, exercises: Exercise[]): Promise<void> {
    const db = await this.db;
    const tx = db.transaction(STORES.exercises, 'readwrite');
    const store = tx.objectStore(STORES.exercises);
    const existing = await request<Exercise[]>(store.index('gameKey').getAll(gameKey));
    const byId = new Map(existing.map((exercise) => [exercise.id, exercise]));
    const keep = new Set(exercises.map((exercise) => exercise.id));
    for (const exercise of exercises) {
      const old = byId.get(exercise.id);
      store.put(old ? { ...exercise, createdAt: old.createdAt, progress: old.progress } : exercise);
    }
    for (const old of existing) if (!keep.has(old.id)) store.delete(old.id);
    await done(tx);
  }
}

let shared: ExerciseStore | undefined;

export function exerciseStore(): ExerciseStore {
  shared ??= new ExerciseStore(openDatabase());
  return shared;
}
