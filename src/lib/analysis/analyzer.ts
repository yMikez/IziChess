import { Chess } from 'chess.js';
import type { GamePosition, ParsedGame } from '../chess/game';
import type { UciEngine } from '../engine/engine';
import type { InfoLine } from '../engine/uci';
import { formatScore, whiteWinPercent } from '../eval/score';
import type { OpeningBook } from './book';
import { planRefinements } from './refine';
import { buildReview, computeStaticFacts } from './review';
import type { EvalQuality, GameReview, PositionEval } from './types';

export interface AnalysisSettings {
  /** Nós por posição na passada rápida (todas as posições). */
  quickNodes: number;
  quickMultiPv: number;
  /** Nós por posição na passada profunda (só as que importam). */
  deepNodes: number;
  deepMultiPv: number;
  /** Fração máxima das posições que pode ir para a passada profunda. */
  maxDeepFraction: number;
  /** Rodadas de refino: aprofundar uma posição pode revelar outro lance que precisa de confirmação. */
  maxDeepRounds: number;
}

/**
 * Orçamento medido no benchmark da fase 1: o motor completo com 500 mil nós
 * analisa uma partida em ~15 s (erro médio de ~6 p.p.); 4 M nós deixam as
 * posições que importam perto da referência.
 */
export const DEFAULT_ANALYSIS_SETTINGS: AnalysisSettings = {
  quickNodes: 500_000,
  quickMultiPv: 2,
  deepNodes: 4_000_000,
  deepMultiPv: 3,
  maxDeepFraction: 0.4,
  maxDeepRounds: 3,
};

export interface AnalysisProgress {
  phase: 'quick' | 'deep';
  done: number;
  total: number;
  review: GameReview;
}

export interface AnalyzeOptions {
  game: ParsedGame;
  engine: UciEngine;
  book: OpeningBook;
  settings?: AnalysisSettings;
  onProgress?: (progress: AnalysisProgress) => void;
  /** Linha a linha do motor, para mostrar a busca acontecendo. */
  onInfo?: (ply: number, info: InfoLine) => void;
  signal?: AbortSignal;
}

/**
 * Analisa a partida em duas passadas: uma rápida em todas as posições e uma
 * profunda, com mais linhas, nas posições que decidem a classificação.
 * Chama onProgress a cada posição, com a revisão parcial.
 */
export async function analyzeGame(options: AnalyzeOptions): Promise<GameReview> {
  const { game, engine, book, onProgress, onInfo, signal } = options;
  const settings = options.settings ?? DEFAULT_ANALYSIS_SETTINGS;
  const { positions } = game;
  const facts = computeStaticFacts(game, book);
  const evals: Array<PositionEval | undefined> = positions.map((position) =>
    position.isTerminal ? terminalEval(position) : undefined,
  );

  const stopSearch = () => engine.stop();
  signal?.addEventListener('abort', stopSearch, { once: true });

  const evaluate = async (ply: number, nodes: number, multiPv: number, quality: EvalQuality) => {
    signal?.throwIfAborted();
    const position = positions[ply]!;
    const result = await engine.search(position.fen, {
      nodes,
      multiPv,
      onInfo: onInfo && ((info) => onInfo(ply, info)),
    });
    signal?.throwIfAborted();
    evals[ply] = toPositionEval(position, result.bestMove, result.lines, quality);
  };

  try {
    await engine.newGame();

    const quickPlies = positions.filter((position) => !position.isTerminal).map((position) => position.ply);
    for (const [index, ply] of quickPlies.entries()) {
      await evaluate(ply, settings.quickNodes, settings.quickMultiPv, 'quick');
      onProgress?.({
        phase: 'quick',
        done: index + 1,
        total: quickPlies.length,
        review: buildReview(game, facts, evals),
      });
    }

    const deep = new Set<number>();
    const budget = Math.ceil(positions.length * settings.maxDeepFraction);
    for (let round = 0; round < settings.maxDeepRounds; round++) {
      const plan = planRefinements(buildReview(game, facts, evals), deep, budget - deep.size);
      if (plan.length === 0) break;
      for (const [index, ply] of plan.entries()) {
        await evaluate(ply, settings.deepNodes, settings.deepMultiPv, 'deep');
        deep.add(ply);
        onProgress?.({
          phase: 'deep',
          done: index + 1,
          total: plan.length,
          review: buildReview(game, facts, evals),
        });
      }
    }

    return buildReview(game, facts, evals);
  } finally {
    signal?.removeEventListener('abort', stopSearch);
  }
}

function toPositionEval(
  position: GamePosition,
  bestMove: string | null,
  lines: InfoLine[],
  quality: EvalQuality,
): PositionEval {
  const main = lines[0];
  if (!main) throw new Error(`O motor não devolveu avaliação para o lance ${position.ply}.`);
  return {
    ply: position.ply,
    quality,
    whiteWin: whiteWinPercent(main.score, position.sideToMove),
    scoreText: formatScore(main.score, position.sideToMove),
    bestMove,
    lines: lines.map((line) => ({
      score: line.score,
      whiteWin: whiteWinPercent(line.score, position.sideToMove),
      scoreText: formatScore(line.score, position.sideToMove),
      moves: line.pv,
    })),
    nodes: main.nodes ?? 0,
    depth: main.depth,
  };
}

/** Mate vale 100% para quem deu; afogamento e empates por regra, 50%. */
function terminalEval(position: GamePosition): PositionEval {
  const mated = new Chess(position.fen).isCheckmate();
  const whiteWin = mated ? (position.sideToMove === 'w' ? 0 : 100) : 50;
  return {
    ply: position.ply,
    quality: 'terminal',
    whiteWin,
    scoreText: mated ? (whiteWin === 100 ? '1-0' : '0-1') : '½-½',
    bestMove: null,
    lines: [],
    nodes: 0,
    depth: 0,
  };
}
