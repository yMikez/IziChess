import { describe, expect, it } from 'vitest';
import data from '../../data/puzzles.json';
import {
  checkPuzzleMove,
  createPuzzleSet,
  emptyPuzzleProgress,
  nextPuzzle,
  puzzleMate,
  puzzlePosition,
  recordResult,
  setupCapture,
  solverColor,
  themeStats,
  updateRating,
  type Puzzle,
  type PuzzleData,
} from './puzzles';
import { PUZZLE_THEME_ORDER, THEME_FOR_MISTAKE, weakThemes } from './themes';

/** Puzzle 00008 do Lichess: o bispo toma em g3 e as brancas ganham com Txe7. */
const LICHESS: Puzzle = {
  id: '00008',
  fen: 'r6k/pp2r2p/4Rp1Q/3p4/8/1N1P2R1/PqP2bPP/7K b - - 0 24',
  moves: ['f2g3', 'e6e7', 'b2b1', 'b3c1', 'b1c1', 'h6c1'],
  rating: 1866,
};

/** Mate do corredor com duas torres: Ta8# e Tb8# valem. */
const TWO_MATES: Puzzle = {
  id: 'mate2',
  fen: '7k/6pp/8/2p5/8/8/5PPP/RR4K1 b - - 0 1',
  moves: ['c5c4', 'a1a8'],
  rating: 700,
};

describe('checkPuzzleMove', () => {
  it('segue a solução lance a lance, com as respostas do adversário', () => {
    expect(solverColor(LICHESS)).toBe('w');
    expect(setupCapture(LICHESS)).toBe('r');
    expect(checkPuzzleMove(LICHESS, 1, 'e6e7')).toEqual({ kind: 'correct', san: 'Rxe7', done: false, reply: 'b2b1' });
    expect(checkPuzzleMove(LICHESS, 3, 'b3c1')).toEqual({ kind: 'correct', san: 'Nc1', done: false, reply: 'b1c1' });
    expect(checkPuzzleMove(LICHESS, 5, 'h6c1')).toMatchObject({ kind: 'correct', done: true });
  });

  it('lance legal fora da solução está errado; ilegal nem conta', () => {
    expect(checkPuzzleMove(LICHESS, 1, 'h2g3')).toEqual({ kind: 'wrong', san: 'hxg3' });
    expect(checkPuzzleMove(LICHESS, 1, 'e6e8')).toEqual({ kind: 'illegal' });
  });

  it('qualquer mate vale, como no Lichess', () => {
    expect(checkPuzzleMove(TWO_MATES, 1, 'b1b8')).toEqual({ kind: 'correct', san: 'Rb8#', done: true, reply: undefined });
    expect(puzzleMate(TWO_MATES)).toBe(1);
    expect(puzzleMate(LICHESS)).toBeUndefined();
    expect(puzzlePosition(TWO_MATES, 1)).toBe('7k/6pp/8/8/2p5/8/5PPP/RR4K1 w - - 0 2');
  });
});

describe('nível e escolha', () => {
  it('Elo: acertar um problema difícil sobe mais que um fácil', () => {
    expect(updateRating(1200, 1600, true, 0)).toBeGreaterThan(updateRating(1200, 800, true, 0));
    expect(updateRating(1200, 1200, false, 50)).toBe(1185);
  });

  it('só a primeira tentativa mexe no nível', () => {
    let progress = recordResult(emptyPuzzleProgress(), LICHESS, false, 1);
    const rating = progress.rating;
    expect(rating).toBeLessThan(1200);
    progress = recordResult(progress, LICHESS, true, 2);
    expect(progress).toMatchObject({ rating, played: 1, results: { '00008': { ok: true, at: 2 } } });
  });

  it('escolhe o mais perto do seu nível, sem repetir; o errado volta depois de 3 dias', () => {
    const puzzles = [800, 1150, 1300, 1900].map((rating) => ({ ...TWO_MATES, id: String(rating), rating }));
    const progress = { rating: 1200, played: 0, results: { '1150': { ok: true, at: 0 }, '1300': { ok: false, at: 0 } } };
    const day = 24 * 60 * 60 * 1000;
    const first = () => 0;
    expect(nextPuzzle(puzzles, progress, { now: day, random: first })?.id).toBe('800');
    expect(nextPuzzle(puzzles, progress, { now: 3 * day, random: first })?.id).toBe('1300');
    expect(nextPuzzle(puzzles, progress, { now: day, random: first, exclude: new Set(['800', '1900']) })).toBeUndefined();
    expect(themeStats(puzzles, progress)).toEqual({ solved: 1, tried: 2, total: 4 });
  });
});

describe('banco embutido', () => {
  const set = createPuzzleSet(data as unknown as PuzzleData);

  it('todo tema tem problemas, e todos começam com uma posição e lances válidos', () => {
    for (const theme of PUZZLE_THEME_ORDER) {
      expect(set[theme].length, theme).toBeGreaterThanOrEqual(50);
      for (const puzzle of set[theme].slice(0, 10)) {
        const last = puzzle.moves.length - 1;
        expect(checkPuzzleMove(puzzle, last, puzzle.moves[last]!)).toMatchObject({ kind: 'correct', done: true });
      }
    }
  });

  it('cada tipo de erro aponta para um tema; os mais comuns primeiro', () => {
    expect(Object.values(THEME_FOR_MISTAKE).every((theme) => PUZZLE_THEME_ORDER.includes(theme))).toBe(true);
    expect(
      weakThemes([
        { kind: 'double-attack', count: 5 },
        { kind: 'fork', count: 3 },
        { kind: 'mate', count: 2 },
        { kind: 'miss', count: 1 },
        { kind: 'pin', count: 1 },
      ]),
    ).toEqual(['fork', 'mate', 'crushing']);
  });
});
