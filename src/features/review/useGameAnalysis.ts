import { useCallback, useEffect, useRef, useState } from 'react';
import { analyzeGame, DEFAULT_ANALYSIS_SETTINGS } from '../../lib/analysis/analyzer';
import { EMPTY_BOOK, loadOpeningBook } from '../../lib/analysis/book';
import { buildReview, computeStaticFacts } from '../../lib/analysis/review';
import type { GameReview, PositionEval } from '../../lib/analysis/types';
import type { ParsedGame } from '../../lib/chess/game';
import { UciEngine } from '../../lib/engine/engine';
import { engineScriptPath } from '../../lib/engine/flavors';
import { WorkerTransport } from '../../lib/engine/transport';
import { ANALYSIS_FORMAT, analysisStore, gameKey, type SavedAnalysis } from '../../lib/storage/analyses';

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

function engineThreads(): number {
  // Deixa um núcleo livre para a interface continuar fluida.
  return Math.max(1, (navigator.hardwareConcurrency || 2) - 1);
}

function initialState(game: ParsedGame): AnalysisState {
  const review = buildReview(game, computeStaticFacts(game, EMPTY_BOOK), []);
  return { review, phase: 'loading', done: 0, total: 0 };
}

function toRecord(key: string, pgn: string, review: GameReview): SavedAnalysis {
  const { headers } = review;
  return {
    key,
    format: ANALYSIS_FORMAT,
    pgn,
    summary: {
      white: headers.White ?? 'Brancas',
      black: headers.Black ?? 'Pretas',
      whiteElo: headers.WhiteElo,
      blackElo: headers.BlackElo,
      result: headers.Result,
      date: headers.Date,
      opening: review.opening?.name,
      link: headers.Link,
      plies: review.positions.length - 1,
      accuracy: review.accuracy,
    },
    evals: review.evals as PositionEval[],
    settings: DEFAULT_ANALYSIS_SETTINGS,
    analyzedAt: Date.now(),
  };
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

        engine = await UciEngine.start(new WorkerTransport(engineScriptPath('full')), {
          Threads: engineThreads(),
          Hash: HASH_MB,
        });
        if (controller.signal.aborted) return;
        const review = await analyzeGame({
          game,
          engine,
          book,
          signal: controller.signal,
          onProgress: ({ phase, done, total, review: partial }) => setState({ review: partial, phase, done, total }),
        });
        setState((previous) => ({ ...previous, review, phase: 'done', gameKey: key }));
        await store.put(toRecord(key, pgn, review)).catch((error) => {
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
