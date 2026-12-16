import { Chess, type PieceSymbol, type Square } from 'chess.js';
import { forColor } from '../analysis/review';
import type { Classification, GameReview } from '../analysis/types';
import { toPtSan } from '../chess/notation';
import { withArticle } from '../coach/words';
import type { Color } from '../eval/score';
import { Position } from '../tactics/position';

/** Lances que viram exercício: os que custaram caro. */
export const EXERCISE_CLASSES: Classification[] = ['blunder', 'mistake', 'miss'];
/** Um lance resolve o exercício se perde no máximo isto (p.p.) em relação ao melhor. */
export const SOLVE_TOLERANCE = 5;
/** Tentativas antes de mostrar a solução. */
export const MAX_ATTEMPTS = 3;

export interface ExerciseLine {
  moves: string[];
  /** Chance de vitória de quem resolve, depois do primeiro lance da linha. */
  win: number;
  /** Mate forçado (em lances de quem resolve), se houver. */
  mate?: number;
}

export type ExerciseStatus = 'new' | 'solved' | 'revealed';

export interface ExerciseProgress {
  status: ExerciseStatus;
  /** Tentativas erradas na rodada atual. */
  misses: number;
  /** Dicas vistas na rodada atual (0, 1 ou 2). */
  hints: number;
  /** Vezes que acertou (em qualquer rodada). */
  solvedCount: number;
  updatedAt?: number;
}

export interface Exercise {
  /** `${gameKey}:${ply}`. */
  id: string;
  gameKey: string;
  /** Meio-lance do erro na partida. */
  ply: number;
  /** Posição antes do erro: é aqui que se procura o lance. */
  fen: string;
  color: Color;
  played: { san: string; uci: string; classification: Classification; loss: number };
  /** Chance de vitória de quem resolve com o melhor lance. */
  bestWin: number;
  /** Linhas do motor na posição, da melhor para a pior. */
  lines: ExerciseLine[];
  /** Lance anterior do adversário (para as explicações de captura). */
  previous?: { uci: string; captured?: PieceSymbol };
  game: { white: string; black: string; date?: string; opening?: string };
  createdAt: number;
  progress: ExerciseProgress;
}

const NEW_PROGRESS: ExerciseProgress = { status: 'new', misses: 0, hints: 0, solvedCount: 0 };

/**
 * Os erros de `colors` na partida, como exercícios. Precisa da análise
 * completa (avaliações dos dois lados de cada lance).
 */
export function exercisesFromReview(review: GameReview, gameKey: string, colors: Color[], now = Date.now()): Exercise[] {
  const exercises: Exercise[] = [];
  for (const move of review.moves) {
    if (!move || !EXERCISE_CLASSES.includes(move.classification) || !colors.includes(move.color)) continue;
    const before = review.positions[move.ply - 1];
    const evaluation = review.evals[move.ply - 1];
    if (!before || !evaluation?.lines.length) continue;

    const lines = evaluation.lines.map((line) => ({
      moves: line.moves,
      win: forColor(line.whiteWin, move.color),
      mate: line.score.kind === 'mate' && line.score.value > 0 ? line.score.value : undefined,
    }));
    const previousMove = before.lastMove;
    const twoBack = review.positions[move.ply - 2];
    exercises.push({
      id: `${gameKey}:${move.ply}`,
      gameKey,
      ply: move.ply,
      fen: before.fen,
      color: move.color,
      played: { san: move.san, uci: move.uci, classification: move.classification, loss: move.loss },
      bestWin: lines[0]!.win,
      lines,
      previous: previousMove
        ? {
            uci: previousMove.uci,
            captured: twoBack ? new Position(twoBack.fen).at(previousMove.uci.slice(2, 4) as Square)?.type : undefined,
          }
        : undefined,
      game: {
        white: review.headers.White ?? 'Brancas',
        black: review.headers.Black ?? 'Pretas',
        date: review.headers.Date?.replace(/\.\?\?/g, ''),
        opening: review.opening?.name,
      },
      createdAt: now,
      progress: { ...NEW_PROGRESS },
    });
  }
  return exercises;
}

export type MoveVerdict =
  | { kind: 'illegal' }
  | { kind: 'correct'; san: string; loss: number }
  | { kind: 'wrong'; san: string; loss?: number; reason: 'played' | 'worse' }
  /** Lance fora das linhas guardadas: o motor precisa avaliar a posição depois dele. */
  | { kind: 'unknown'; san: string; fenAfter: string };

/** Julga o lance com o que já se sabe: as linhas do motor, o lance da partida e o mate. */
export function judgeMove(exercise: Exercise, uci: string): MoveVerdict {
  const board = new Chess(exercise.fen);
  let san: string;
  try {
    san = board.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] ?? 'q' }).san;
  } catch {
    return { kind: 'illegal' };
  }
  const normalized = uci.length === 4 && /[18]$/.test(uci.slice(2, 4)) && san.includes('=') ? `${uci}q` : uci;
  if (board.isCheckmate()) return { kind: 'correct', san, loss: 0 };
  // Empate na hora (afogamento, material insuficiente): vale 50%.
  if (board.isDraw()) return judgeByEval(exercise, san, 50);
  if (normalized === exercise.played.uci) return { kind: 'wrong', san, loss: exercise.played.loss, reason: 'played' };

  const line = exercise.lines.find((candidate) => candidate.moves[0] === normalized);
  if (line) {
    const loss = Math.max(0, exercise.bestWin - line.win);
    return loss <= SOLVE_TOLERANCE ? { kind: 'correct', san, loss } : { kind: 'wrong', san, loss, reason: 'worse' };
  }
  return { kind: 'unknown', san, fenAfter: board.fen() };
}

/** Julga um lance pela avaliação do motor depois dele (`winAfter`: de quem resolve). */
export function judgeByEval(exercise: Exercise, san: string, winAfter: number): MoveVerdict {
  const loss = Math.max(0, exercise.bestWin - winAfter);
  return loss <= SOLVE_TOLERANCE ? { kind: 'correct', san, loss } : { kind: 'wrong', san, loss, reason: 'worse' };
}

export interface Hint {
  /** Casa a destacar no tabuleiro. */
  square: Square;
  text: string;
}

/** Dica 1: a peça que se move. Dica 2: para onde ela vai. */
export function hintFor(exercise: Exercise, level: 1 | 2): Hint | undefined {
  const best = exercise.lines[0]?.moves[0];
  if (!best) return undefined;
  const from = best.slice(0, 2) as Square;
  const to = best.slice(2, 4) as Square;
  const piece = new Position(exercise.fen).at(from);
  if (!piece) return undefined;
  if (level === 1) {
    return { square: from, text: `Mexa ${withArticle(piece.type)} de ${from}.` };
  }
  return { square: to, text: `${capitalize(withArticle(piece.type))} vai para ${to}.` };
}

/** A solução em notação portuguesa ("Cxe5"). */
export function solutionSan(exercise: Exercise): string | undefined {
  const best = exercise.lines[0]?.moves[0];
  if (!best) return undefined;
  try {
    const board = new Chess(exercise.fen);
    return toPtSan(board.move({ from: best.slice(0, 2), to: best.slice(2, 4), promotion: best[4] }).san);
  } catch {
    return undefined;
  }
}

/** Progresso depois de uma tentativa. */
export function afterAttempt(progress: ExerciseProgress, correct: boolean, now = Date.now()): ExerciseProgress {
  if (correct) return { ...progress, status: 'solved', solvedCount: progress.solvedCount + 1, updatedAt: now };
  const misses = progress.misses + 1;
  return { ...progress, misses, status: misses >= MAX_ATTEMPTS ? 'revealed' : progress.status, updatedAt: now };
}

/** Recomeça a rodada (para refazer um exercício). */
export function restart(progress: ExerciseProgress): ExerciseProgress {
  return { ...progress, status: progress.status === 'solved' ? 'solved' : 'new', misses: 0, hints: 0 };
}

/**
 * Ordem do treino: primeiro os nunca resolvidos (os que já tiveram a solução
 * revelada voltam depois dos novos), mais recentes antes.
 */
export function trainingQueue(exercises: Exercise[], options: { includeSolved?: boolean } = {}): Exercise[] {
  const weight = (exercise: Exercise) => ({ new: 0, revealed: 1, solved: 2 })[exercise.progress.status];
  return exercises
    .filter((exercise) => options.includeSolved || exercise.progress.status !== 'solved')
    .sort((a, b) => weight(a) - weight(b) || b.createdAt - a.createdAt || a.ply - b.ply);
}

/** Texto do desafio: "Na partida você jogou cxd4? nesta posição. Ache um lance melhor." */
export function promptFor(exercise: Exercise): string {
  const glyph = { blunder: '??', mistake: '?', miss: '' }[exercise.played.classification as 'blunder' | 'mistake' | 'miss'] ?? '';
  const played = `${toPtSan(exercise.played.san)}${glyph}`;
  return exercise.played.classification === 'miss'
    ? `Na partida você jogou ${played} nesta posição e deixou passar uma chance. Ache o lance que pune o adversário.`
    : `Na partida você jogou ${played} nesta posição. Ache um lance melhor.`;
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}
