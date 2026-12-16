import { useEffect, useState } from 'react';
import { analyzeGame } from '../../lib/analysis/analyzer';
import { EMPTY_BOOK, loadOpeningBook } from '../../lib/analysis/book';
import { buildReview, computeStaticFacts } from '../../lib/analysis/review';
import type { GameReview } from '../../lib/analysis/types';
import type { ParsedGame } from '../../lib/chess/game';
import { UciEngine } from '../../lib/engine/engine';
import { engineScriptPath } from '../../lib/engine/flavors';
import { WorkerTransport } from '../../lib/engine/transport';

export type AnalysisPhase = 'loading' | 'quick' | 'deep' | 'done' | 'error';

export interface AnalysisState {
  review: GameReview;
  phase: AnalysisPhase;
  done: number;
  total: number;
  error?: string;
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

/**
 * Analisa a partida com o Stockfish completo assim que ela muda. Encerra o
 * motor ao trocar de partida ou sair da página.
 */
export function useGameAnalysis(game: ParsedGame): AnalysisState {
  const [state, setState] = useState(() => initialState(game));

  useEffect(() => {
    setState(initialState(game));
    const controller = new AbortController();
    let engine: UciEngine | undefined;

    (async () => {
      try {
        const [book, started] = await Promise.all([
          loadOpeningBook(),
          UciEngine.start(new WorkerTransport(engineScriptPath('full')), {
            Threads: engineThreads(),
            Hash: HASH_MB,
          }),
        ]);
        engine = started;
        if (controller.signal.aborted) {
          started.quit();
          return;
        }
        const review = await analyzeGame({
          game,
          engine: started,
          book,
          signal: controller.signal,
          onProgress: ({ phase, done, total, review: partial }) =>
            setState({ review: partial, phase, done, total }),
        });
        setState((previous) => ({ ...previous, review, phase: 'done' }));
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
  }, [game]);

  return state;
}
