import { positionKey } from '../chess/fen';
import type { OpeningInfo } from './types';

/** Livro de aberturas: sabe se uma posição é teoria e, às vezes, o nome dela. */
export interface OpeningBook {
  /** undefined: fora do livro. null: no livro, sem nome próprio. */
  lookup(fen: string): OpeningInfo | null | undefined;
}

/** Formato de src/data/openings.json (gerado por scripts/build-openings.ts). */
export interface OpeningsData {
  /** [eco, nome] */
  names: string[][];
  positions: Record<string, number>;
}

export function createOpeningBook(data: OpeningsData): OpeningBook {
  return {
    lookup(fen) {
      const index = data.positions[positionKey(fen)];
      if (index === undefined) return undefined;
      const [eco, name] = index >= 0 ? (data.names[index] ?? []) : [];
      return eco && name ? { eco, name } : null;
    },
  };
}

let cached: Promise<OpeningBook> | undefined;

/** Carrega o livro (base do Lichess, ~750 KB) sob demanda, uma vez só. */
export function loadOpeningBook(): Promise<OpeningBook> {
  cached ??= import('../../data/openings.json').then((module) => createOpeningBook(module.default));
  return cached;
}

/** Livro vazio, para partidas que começam de uma posição personalizada ou para testes. */
export const EMPTY_BOOK: OpeningBook = { lookup: () => undefined };
