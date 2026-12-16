import { useCallback, useEffect, useRef, useState } from 'react';
import { analyzeGame } from '../../lib/analysis/analyzer';
import { savedStrength, strengthOf, STRENGTHS, type AnalysisStrength } from '../../lib/analysis/strength';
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
  /** Força da análise (undefined: análise antiga, de antes das configurações). */
  strength?: AnalysisStrength;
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
export type Reanalyze = (strength?: AnalysisStrength) => void;

export function useGameAnalysis(game: ParsedGame, pgn: string): AnalysisState & { reanalyze: Reanalyze } {
  const [state, setState] = useState(() => initialState(game));
  const [run, setRun] = useState(0);
  // Na próxima rodada, ignora a análise salva.
  const force = useRef(false);
  // Força só para a próxima rodada ("Analisar mais fundo"), sem mudar a preferência.
  const override = useRef<AnalysisStrength | undefined>(undefined);

  useEffect(() => {
    setState(initialState(game));
    const controller = new AbortController();
    const ignoreSaved = force.current;
    force.current = false;
    const strength = override.current ?? savedStrength();
    override.current = undefined;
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
          setState({ review, phase: 'done', done: 0, total: 0, savedAt: saved.analyzedAt, gameKey: key, strength: strengthOf(saved.settings) });
          return;
        }

        const { settings } = STRENGTHS[strength];
        engine = await startFullEngine(HASH_MB);
        if (controller.signal.aborted) return;
        const review = await analyzeGame({
          game,
          engine,
          book,
          settings,
          signal: controller.signal,
          onProgress: ({ phase, done, total, review: partial }) => setState({ review: partial, phase, done, total }),
        });
        setState((previous) => ({ ...previous, review, phase: 'done', gameKey: key, strength }));
        await store.put(analysisRecord(key, pgn, review, Date.now(), settings)).catch((error) => {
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

  const reanalyze = useCallback<Reanalyze>((strength) => {
    force.current = true;
    override.current = strength;
    setRun((value) => value + 1);
  }, []);

  return { ...state, reanalyze };
}
