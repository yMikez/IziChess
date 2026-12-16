import { useCallback, useEffect, useRef, useState } from 'react';
import { analyzeGame } from '../../lib/analysis/analyzer';
import { EMPTY_BOOK, loadOpeningBook } from '../../lib/analysis/book';
import { buildReview, computeStaticFacts } from '../../lib/analysis/review';
import type { GameReview } from '../../lib/analysis/types';
import type { ParsedGame } from '../../lib/chess/game';
import type { UciEngine } from '../../lib/engine/engine';
import { startFullEngine } from '../../lib/engine/start';
import { analysisRecord, analysisStore, gameKey } from '../../lib/storage/analyses';

export type AnalysisPhase = 'loading' | 'quick' | 'deep' | 'done' | 'error';

export interface AnalysisState {
  review: GameReview;
  phase: AnalysisPhase;
  done: number;
  total: number;
  error?: string;
  /** Quando a análise veio do banco local: o momento em que foi feita. */
  savedAt?: number;
  /** Identidade da partida no banco local (ver gameKey). */
  gameKey?: string;
}

/** Hash do motor na análise de partidas (MB). */
const HASH_MB = 256;

function initialState(game: ParsedGame): AnalysisState {
  const review = buildReview(game, computeStaticFacts(game, EMPTY_BOOK), []);
  return { review, phase: 'loading', done: 0, total: 0 };
}

/**
 * Analisa a partida com o Stockfish completo, ou reabre a análise salva no
 * banco local. A classificação é sempre refeita a partir das avaliações
 * guardadas, então regras novas valem também para partidas antigas.
 * Encerra o motor ao trocar de partida ou sair da página.
 */
export function useGameAnalysis(game: ParsedGame, pgn: string): AnalysisState & { reanalyze: () => void } {
  const [state, setState] = useState(() => initialState(game));
  const [run, setRun] = useState(0);
  // Na próxima rodada, ignora a análise salva.
  const force = useRef(false);

  useEffect(() => {
    setState(initialState(game));
    const controller = new AbortController();
    const ignoreSaved = force.current;
    force.current = false;
    let engine: UciEngine | undefined;

    (async () => {
      try {
        const store = analysisStore();
        const [book, key] = await Promise.all([loadOpeningBook(), gameKey(game)]);
        // O banco local é um atalho: se falhar, analisa do zero.
        const saved = ignoreSaved ? undefined : await store.get(key).catch(() => undefined);
        if (controller.signal.aborted) return;
        if (saved && saved.evals.length === game.positions.length) {
          const review = buildReview(game, computeStaticFacts(game, book), saved.evals);
          setState({ review, phase: 'done', done: 0, total: 0, savedAt: saved.analyzedAt, gameKey: key });
          return;
        }

        engine = await startFullEngine(HASH_MB);
        if (controller.signal.aborted) return;
        const review = await analyzeGame({
          game,
          engine,
          book,
          signal: controller.signal,
          onProgress: ({ phase, done, total, review: partial }) => setState({ review: partial, phase, done, total }),
        });
        setState((previous) => ({ ...previous, review, phase: 'done', gameKey: key }));
        await store.put(analysisRecord(key, pgn, review)).catch((error) => {
          console.warn('[IziChess] não deu para salvar a análise', error);
        });
      } catch (error) {
        if (controller.signal.aborted) return;
        setState((previous) => ({ ...previous, phase: 'error', error: (error as Error).message }));
      } finally {
        engine?.quit();
      }
    })();

    return () => {
      controller.abort();
      engine?.quit();
    };
  }, [game, pgn, run]);

  const reanalyze = useCallback(() => {
    force.current = true;
    setRun((value) => value + 1);
  }, []);

  return { ...state, reanalyze };
}
