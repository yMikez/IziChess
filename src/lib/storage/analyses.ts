import type { AnalysisSettings } from '../analysis/analyzer';
import type { PositionEval } from '../analysis/types';
import type { ParsedGame } from '../chess/game';
import { done, openDatabase, request, STORES } from './db';

/**
 * Formato das avaliações guardadas. Mudou o que o analisador grava (não as
 * regras de classificação, que rodam de novo ao abrir)? Aumente: as análises
 * antigas deixam de valer e são refeitas.
 */
export const ANALYSIS_FORMAT = 1;

/** O que aparece na lista de análises, sem precisar ler o PGN. */
export interface AnalysisSummary {
  white: string;
  black: string;
  whiteElo?: string;
  blackElo?: string;
  result?: string;
  date?: string;
  opening?: string;
  link?: string;
  plies: number;
  accuracy: { w?: number; b?: number };
}

export interface SavedAnalysis {
  /** Identidade da partida: posição inicial + lances (ver gameKey). */
  key: string;
  format: number;
  pgn: string;
  summary: AnalysisSummary;
  /** evals[i] avalia positions[i]. Classificação e precisão são recalculadas a partir daqui. */
  evals: PositionEval[];
  settings: AnalysisSettings;
  analyzedAt: number;
}

/**
 * Identidade de uma partida pelos lances, não pelo texto do PGN: a mesma
 * partida colada ou importada do chess.com cai na mesma análise.
 */
export async function gameKey(game: ParsedGame): Promise<string> {
  const start = game.positions[0]?.fen ?? '';
  const moves = game.positions.slice(1).map((position) => position.lastMove?.uci ?? '');
  const bytes = new TextEncoder().encode(`${start}|${moves.join(' ')}`);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

export class AnalysisStore {
  constructor(private readonly db: Promise<IDBDatabase>) {}

  /** A análise salva da partida, se existir no formato atual. */
  async get(key: string): Promise<SavedAnalysis | undefined> {
    const db = await this.db;
    const record = await request<SavedAnalysis | undefined>(
      db.transaction(STORES.analyses).objectStore(STORES.analyses).get(key),
    );
    return record?.format === ANALYSIS_FORMAT ? record : undefined;
  }

  async put(record: SavedAnalysis): Promise<void> {
    const db = await this.db;
    const tx = db.transaction(STORES.analyses, 'readwrite');
    tx.objectStore(STORES.analyses).put(record);
    await done(tx);
  }

  async delete(key: string): Promise<void> {
    const db = await this.db;
    const tx = db.transaction(STORES.analyses, 'readwrite');
    tx.objectStore(STORES.analyses).delete(key);
    await done(tx);
  }

  /** As análises mais recentes primeiro. */
  async recent(limit = 20): Promise<SavedAnalysis[]> {
    const db = await this.db;
    const index = db.transaction(STORES.analyses).objectStore(STORES.analyses).index('analyzedAt');
    const records: SavedAnalysis[] = [];
    await new Promise<void>((resolve, reject) => {
      const cursor = index.openCursor(null, 'prev');
      cursor.onerror = () => reject(cursor.error);
      cursor.onsuccess = () => {
        const current = cursor.result;
        if (!current || records.length >= limit) return resolve();
        const record = current.value as SavedAnalysis;
        if (record.format === ANALYSIS_FORMAT) records.push(record);
        current.continue();
      };
    });
    return records;
  }
}

let shared: AnalysisStore | undefined;

/** O banco das páginas da extensão, aberto uma vez. */
export function analysisStore(): AnalysisStore {
  shared ??= new AnalysisStore(openDatabase());
  return shared;
}
