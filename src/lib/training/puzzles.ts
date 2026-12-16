import { Chess, type PieceSymbol, type Square } from 'chess.js';
import type { Color } from '../eval/score';
import { PUZZLE_THEME_ORDER, type PuzzleTheme } from './themes';

/**
 * Um problema do banco do Lichess. A posição é a de antes do lance do
 * adversário: `moves[0]` é esse lance, e a solução são os lances seguintes,
 * alternando quem resolve e as respostas do adversário.
 */
export interface Puzzle {
  id: string;
  fen: string;
  moves: string[];
  rating: number;
}

export interface PuzzleData {
  puzzles: Array<[id: string, fen: string, moves: string, rating: number]>;
  themes: Record<PuzzleTheme, number[]>;
}

export type PuzzleSet = Record<PuzzleTheme, Puzzle[]>;

export function createPuzzleSet(data: PuzzleData): PuzzleSet {
  const all = data.puzzles.map(([id, fen, moves, rating]) => ({ id, fen, moves: moves.split(' '), rating }));
  return Object.fromEntries(
    PUZZLE_THEME_ORDER.map((theme) => [theme, (data.themes[theme] ?? []).map((index) => all[index]!)]),
  ) as PuzzleSet;
}

let cached: Promise<PuzzleSet> | undefined;

/** Os problemas embutidos (~120 KB), carregados sob demanda, uma vez só. */
export function loadPuzzles(): Promise<PuzzleSet> {
  cached ??= import('../../data/puzzles.json').then((module) => createPuzzleSet(module.default as unknown as PuzzleData));
  return cached;
}

function play(board: Chess, uci: string) {
  return board.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] as PieceSymbol | undefined });
}

/** A posição antes do lance `step` (0 = antes do lance do adversário). */
export function puzzlePosition(puzzle: Puzzle, step: number): string {
  const board = new Chess(puzzle.fen);
  for (const uci of puzzle.moves.slice(0, step)) play(board, uci);
  return board.fen();
}

/** Quem resolve: quem joga depois do lance do adversário. */
export function solverColor(puzzle: Puzzle): Color {
  return puzzle.fen.split(' ')[1] === 'w' ? 'b' : 'w';
}

/** A peça que o lance do adversário capturou (para as explicações de "retome"). */
export function setupCapture(puzzle: Puzzle): PieceSymbol | undefined {
  const board = new Chess(puzzle.fen);
  return board.get(puzzle.moves[0]!.slice(2, 4) as Square)?.type;
}

export type PuzzleVerdict =
  | { kind: 'illegal' }
  | { kind: 'wrong'; san: string }
  /** `reply`: a resposta do adversário, se o problema continua. */
  | { kind: 'correct'; san: string; done: boolean; reply?: string };

/**
 * Confere o lance de quem resolve no passo `step` (1, 3, 5...). Vale o lance
 * da solução ou qualquer outro que dê mate na hora, como no Lichess.
 */
export function checkPuzzleMove(puzzle: Puzzle, step: number, uci: string): PuzzleVerdict {
  const board = new Chess(puzzlePosition(puzzle, step));
  let move;
  try {
    move = play(board, uci);
  } catch {
    return { kind: 'illegal' };
  }
  const expected = puzzle.moves[step];
  if (uci !== expected && !board.isCheckmate()) return { kind: 'wrong', san: move.san };
  const done = board.isCheckmate() || step + 1 >= puzzle.moves.length;
  return { kind: 'correct', san: move.san, done, reply: done ? undefined : puzzle.moves[step + 1] };
}

/** Mate forçado na solução? Em quantos lances de quem resolve. */
export function puzzleMate(puzzle: Puzzle): number | undefined {
  const board = new Chess(puzzle.fen);
  for (const uci of puzzle.moves) play(board, uci);
  return board.isCheckmate() ? puzzle.moves.length / 2 : undefined;
}

// ---------------------------------------------------------------- progresso

export interface PuzzleResult {
  ok: boolean;
  at: number;
}

export interface PuzzleProgress {
  /** Estimativa do nível de quem treina, na escala dos puzzles do Lichess. */
  rating: number;
  played: number;
  results: Record<string, PuzzleResult>;
}

export const START_RATING = 1200;
/** Um problema errado volta depois de alguns dias. */
const RETRY_DAYS = 3;
const DAY = 24 * 60 * 60 * 1000;

export const emptyPuzzleProgress = (): PuzzleProgress => ({ rating: START_RATING, played: 0, results: {} });

/** Elo simples: mexe mais nas primeiras partidas, para achar o nível rápido. */
export function updateRating(rating: number, puzzleRating: number, ok: boolean, played: number): number {
  const expected = 1 / (1 + 10 ** ((puzzleRating - rating) / 400));
  const k = played < 20 ? 60 : 30;
  return Math.round(Math.max(400, Math.min(3000, rating + k * ((ok ? 1 : 0) - expected))));
}

/** Acertou de primeira (sem dica nem erro) conta como vitória; o resto, derrota. */
export function recordResult(progress: PuzzleProgress, puzzle: Puzzle, ok: boolean, now = Date.now()): PuzzleProgress {
  const first = !(puzzle.id in progress.results);
  return {
    // Só a primeira tentativa de cada problema mexe no nível: repetir não infla.
    rating: first ? updateRating(progress.rating, puzzle.rating, ok, progress.played) : progress.rating,
    played: progress.played + (first ? 1 : 0),
    results: { ...progress.results, [puzzle.id]: { ok, at: now } },
  };
}

/**
 * O próximo problema do tema: um que nunca saiu (ou que errou há mais de
 * alguns dias), com rating perto do seu. Sorteia entre os mais próximos
 * para não ficar sempre na mesma ordem.
 */
export function nextPuzzle(
  puzzles: Puzzle[],
  progress: PuzzleProgress,
  options: { now?: number; exclude?: Set<string>; random?: () => number } = {},
): Puzzle | undefined {
  const { now = Date.now(), exclude, random = Math.random } = options;
  const eligible = puzzles.filter((puzzle) => {
    if (exclude?.has(puzzle.id)) return false;
    const result = progress.results[puzzle.id];
    return !result || (!result.ok && now - result.at >= RETRY_DAYS * DAY);
  });
  const nearest = eligible
    .sort((a, b) => Math.abs(a.rating - progress.rating) - Math.abs(b.rating - progress.rating) || a.id.localeCompare(b.id))
    .slice(0, 5);
  return nearest[Math.floor(random() * nearest.length)];
}

export function themeStats(puzzles: Puzzle[], progress: PuzzleProgress): { solved: number; tried: number; total: number } {
  let solved = 0;
  let tried = 0;
  for (const puzzle of puzzles) {
    const result = progress.results[puzzle.id];
    if (result) tried++;
    if (result?.ok) solved++;
  }
  return { solved, tried, total: puzzles.length };
}

const PROGRESS_KEY = 'izichess:puzzles';

export function loadPuzzleProgress(): PuzzleProgress {
  try {
    const parsed = JSON.parse(localStorage.getItem(PROGRESS_KEY) ?? 'null') as PuzzleProgress | null;
    if (parsed && typeof parsed.rating === 'number' && parsed.results && typeof parsed.results === 'object') return parsed;
  } catch {
    // Progresso ilegível: recomeça.
  }
  return emptyPuzzleProgress();
}

export function savePuzzleProgress(progress: PuzzleProgress): void {
  try {
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress));
  } catch (error) {
    console.warn('[IziChess] não deu para salvar o progresso dos problemas', error);
  }
}

const WEAK_KEY = 'izichess:weak-themes';

/** Os temas mais fracos, calculados no perfil, para o treino do dia. */
export function savedWeakThemes(): PuzzleTheme[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(WEAK_KEY) ?? '[]') as unknown;
    return Array.isArray(parsed) ? parsed.filter((item): item is PuzzleTheme => PUZZLE_THEME_ORDER.includes(item)) : [];
  } catch {
    return [];
  }
}

export function saveWeakThemes(themes: PuzzleTheme[]): void {
  try {
    localStorage.setItem(WEAK_KEY, JSON.stringify(themes));
  } catch {
    // Sem espaço: o treino do dia só não sugere tema.
  }
}
