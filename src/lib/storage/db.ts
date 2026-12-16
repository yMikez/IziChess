/**
 * Banco local do IziChess (IndexedDB), só nas páginas da extensão. Nada sai
 * do computador.
 *
 * Versões do esquema:
 *   1. analyses: avaliações do motor por partida.
 *   2. exercises: "Refaça seus erros", com o progresso de cada um.
 */

export const DB_NAME = 'izichess';
const DB_VERSION = 2;

export const STORES = {
  analyses: 'analyses',
  exercises: 'exercises',
} as const;

function upgrade(db: IDBDatabase, oldVersion: number): void {
  if (oldVersion < 1) {
    const analyses = db.createObjectStore(STORES.analyses, { keyPath: 'key' });
    analyses.createIndex('analyzedAt', 'analyzedAt');
  }
  if (oldVersion < 2) {
    const exercises = db.createObjectStore(STORES.exercises, { keyPath: 'id' });
    exercises.createIndex('gameKey', 'gameKey');
  }
}

/** Promessa de uma requisição do IndexedDB. */
export function request<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

/** Promessa do fim de uma transação (tudo gravado, ou erro). */
export function done(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error ?? new Error('Transação cancelada.'));
  });
}

export function openDatabase(factory: IDBFactory = indexedDB, name = DB_NAME): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = factory.open(name, DB_VERSION);
    req.onupgradeneeded = (event) => upgrade(req.result, event.oldVersion);
    req.onsuccess = () => {
      const db = req.result;
      // Outra aba abriu uma versão nova do esquema: libera esta conexão.
      db.onversionchange = () => db.close();
      resolve(db);
    };
    req.onerror = () => reject(req.error);
    req.onblocked = () => reject(new Error('O banco local está aberto numa versão antiga em outra aba.'));
  });
}

let shared: Promise<IDBDatabase> | undefined;

/** O banco das páginas da extensão, aberto uma vez e dividido por todas as partes. */
export function database(): Promise<IDBDatabase> {
  if (!shared) {
    const opening = openDatabase().then((db) => {
      // Outra aba subiu a versão do esquema e esta conexão fechou: a próxima chamada abre de novo.
      db.addEventListener('versionchange', () => {
        if (shared === opening) shared = undefined;
      });
      return db;
    });
    // Se abrir falhar, a próxima chamada tenta de novo.
    opening.catch(() => {
      if (shared === opening) shared = undefined;
    });
    shared = opening;
  }
  return shared;
}
