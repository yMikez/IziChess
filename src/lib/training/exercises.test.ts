import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it } from 'vitest';
import type { GameReview, MoveReview, PositionEval } from '../analysis/types';
import { parsePgn } from '../chess/game';
import { OPERA_GAME_1858 } from '../chess/sample-games';
import { openDatabase } from '../storage/db';
import { ExerciseStore } from '../storage/exercises';
import {
  afterAttempt,
  dailyQueue,
  dueAtOf,
  exercisesFromReview,
  isMastered,
  nextReviewAt,
  revealProgress,
  hintFor,
  judgeByEval,
  judgeMove,
  promptFor,
  solutionSan,
  trainingQueue,
  type Exercise,
  type ExerciseProgress,
} from './exercises';

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

function exercise(overrides: Partial<Exercise> = {}): Exercise {
  return {
    id: 'g:1',
    gameKey: 'g',
    ply: 1,
    fen: START,
    color: 'w',
    played: { san: 'f3', uci: 'f2f3', classification: 'mistake', loss: 12 },
    bestWin: 55,
    lines: [
      { moves: ['e2e4', 'e7e5'], win: 55 },
      { moves: ['d2d4'], win: 54 },
      { moves: ['g1f3'], win: 46 },
    ],
    game: { white: 'Ana', black: 'Bia' },
    createdAt: 1,
    progress: { status: 'new', misses: 0, hints: 0, solvedCount: 0 },
    ...overrides,
  };
}

describe('judgeMove', () => {
  it('aceita o melhor lance e os que ficam perto dele', () => {
    expect(judgeMove(exercise(), 'e2e4')).toEqual({ kind: 'correct', san: 'e4', loss: 0 });
    expect(judgeMove(exercise(), 'd2d4')).toEqual({ kind: 'correct', san: 'd4', loss: 1 });
  });

  it('recusa lances piores, e o lance da partida', () => {
    expect(judgeMove(exercise(), 'g1f3')).toEqual({ kind: 'wrong', san: 'Nf3', loss: 9, reason: 'worse' });
    expect(judgeMove(exercise(), 'f2f3')).toEqual({ kind: 'wrong', san: 'f3', loss: 12, reason: 'played' });
  });

  it('pede o motor para lances fora das linhas', () => {
    const verdict = judgeMove(exercise(), 'a2a3');
    expect(verdict).toMatchObject({ kind: 'unknown', san: 'a3' });
    expect(verdict.kind === 'unknown' && verdict.fenAfter).toContain('P7/1PPPPPPP');
  });

  it('lance ilegal não conta', () => {
    expect(judgeMove(exercise(), 'e2e5')).toEqual({ kind: 'illegal' });
  });

  it('mate é sempre solução', () => {
    const fen = 'rnbqkbnr/pppp1ppp/8/4p3/6P1/5P2/PPPPP2P/RNBQKBNR b KQkq g3 0 2';
    const mate = exercise({ fen, color: 'b', lines: [{ moves: ['d8h4'], win: 100 }], bestWin: 100 });
    expect(judgeMove(mate, 'd8h4')).toEqual({ kind: 'correct', san: 'Qh4#', loss: 0 });
  });

  it('pelo motor: perto do melhor resolve', () => {
    expect(judgeByEval(exercise(), 'a3', 51).kind).toBe('correct');
    expect(judgeByEval(exercise(), 'a3', 40)).toEqual({ kind: 'wrong', san: 'a3', loss: 15, reason: 'worse' });
  });
});

describe('dicas e textos', () => {
  it('primeiro a peça, depois a casa', () => {
    expect(hintFor(exercise(), 1)).toEqual({ square: 'e2', text: 'Mexa o peão de e2.' });
    expect(hintFor(exercise(), 2)).toEqual({ square: 'e4', text: 'O peão vai para e4.' });
  });

  it('solução e enunciado em português', () => {
    expect(solutionSan(exercise({ lines: [{ moves: ['g1f3'], win: 50 }] }))).toBe('Cf3');
    expect(promptFor(exercise())).toBe('Na partida você jogou f3? nesta posição. Ache um lance melhor.');
    const miss = exercise({ played: { san: 'Nc3', uci: 'b1c3', classification: 'miss', loss: 20 } });
    expect(promptFor(miss)).toContain('Ache o lance que pune o adversário.');
  });
});

describe('progresso', () => {
  it('três erros revelam a solução; acertar resolve', () => {
    let progress = exercise().progress;
    progress = afterAttempt(progress, false, 5);
    progress = afterAttempt(progress, false, 6);
    expect(progress.status).toBe('new');
    progress = afterAttempt(progress, false, 7);
    expect(progress).toMatchObject({ status: 'revealed', misses: 3, updatedAt: 7 });
    expect(afterAttempt(exercise().progress, true, 8)).toMatchObject({ status: 'solved', solvedCount: 1 });
  });

  it('fila: novos, depois revelados; resolvidos só se pedir', () => {
    const items = [
      exercise({ id: 'a', createdAt: 1, progress: { status: 'solved', misses: 0, hints: 0, solvedCount: 1 } }),
      exercise({ id: 'b', createdAt: 2, progress: { status: 'revealed', misses: 3, hints: 2, solvedCount: 0 } }),
      exercise({ id: 'c', createdAt: 1 }),
      exercise({ id: 'd', createdAt: 3 }),
    ];
    expect(trainingQueue(items).map((item) => item.id)).toEqual(['d', 'c', 'b']);
    expect(trainingQueue(items, { includeSolved: true }).map((item) => item.id)).toEqual(['d', 'c', 'b', 'a']);
  });
});

describe('repetição espaçada', () => {
  const DAY = 24 * 60 * 60 * 1000;

  it('acerto limpo sobe de caixa: volta em 1, 3, 7 e 30 dias', () => {
    let progress = exercise().progress;
    const dues: number[] = [];
    let now = 0;
    for (let round = 0; round < 5; round++) {
      progress = afterAttempt({ ...progress, misses: 0, hints: 0 }, true, now);
      dues.push((progress.dueAt! - now) / DAY);
      now = progress.dueAt!;
    }
    expect(dues).toEqual([1, 3, 7, 30, 30]);
    expect(isMastered(progress)).toBe(true);
  });

  it('acerto com dica ou depois de errar volta amanhã, na primeira caixa', () => {
    const boxed = { ...exercise().progress, status: 'solved' as const, box: 3, solvedCount: 3 };
    expect(afterAttempt({ ...boxed, hints: 1 }, true, 0)).toMatchObject({ box: 1, dueAt: DAY });
    expect(afterAttempt({ ...boxed, misses: 2 }, true, 0)).toMatchObject({ box: 1, dueAt: DAY });
  });

  it('solução revelada (pedida ou depois de 3 erros) recomeça do zero, amanhã', () => {
    const boxed = { ...exercise().progress, status: 'solved' as const, box: 2 };
    expect(revealProgress(boxed, 10)).toMatchObject({ status: 'revealed', box: 0, dueAt: 10 + DAY });
    let progress: ExerciseProgress = boxed;
    for (const time of [1, 2, 3]) progress = afterAttempt(progress, false, time);
    expect(progress).toMatchObject({ status: 'revealed', box: 0, dueAt: 3 + DAY });
  });

  it('exercícios antigos, sem agenda, voltam um dia depois da última tentativa', () => {
    expect(dueAtOf({ status: 'solved', misses: 0, hints: 0, solvedCount: 1, updatedAt: 5 })).toBe(5 + DAY);
    expect(dueAtOf(exercise().progress)).toBe(0);
  });

  it('treino do dia: revisões vencidas primeiro, depois os novos (com limite)', () => {
    const now = 10 * DAY;
    const review = (id: string, dueAt: number) =>
      exercise({ id, progress: { status: 'solved', misses: 0, hints: 0, solvedCount: 1, box: 1, dueAt } });
    const items = [
      review('futuro', now + DAY),
      review('atrasado', now - 3 * DAY),
      review('hoje', now - 1),
      exercise({ id: 'novo-antigo', createdAt: 1 }),
      exercise({ id: 'novo-recente', createdAt: 2 }),
      exercise({ id: 'novo-velho', createdAt: 0 }),
    ];
    expect(dailyQueue(items, now, 2).map((item) => item.id)).toEqual(['atrasado', 'hoje', 'novo-recente', 'novo-antigo']);
    expect(nextReviewAt(items, now)).toBe(now + DAY);
  });
});

describe('exercisesFromReview', () => {
  it('vira exercício só o erro de quem treina, na posição de antes', () => {
    const game = parsePgn(OPERA_GAME_1858.pgn);
    const evals: PositionEval[] = game.positions.map((position) => ({
      ply: position.ply,
      quality: 'deep',
      whiteWin: 60,
      scoreText: '+0.50',
      bestMove: null,
      lines: [{ score: { kind: 'cp', value: -50 }, whiteWin: 62, scoreText: '+0.50', moves: ['d8f6', 'b1c3'] }],
      nodes: 0,
      depth: 0,
    }));
    const moves = game.positions.slice(1).map(
      (position): MoveReview => ({
        ply: position.ply,
        color: position.ply % 2 === 1 ? 'w' : 'b',
        san: position.lastMove!.san,
        uci: position.lastMove!.uci,
        classification: position.ply === 12 ? 'mistake' : position.ply === 7 ? 'blunder' : 'best',
        loss: position.ply === 12 ? 15 : 0,
        accuracy: 90,
        winBefore: 50,
        winAfter: 40,
        isSacrifice: false,
        isObvious: false,
        deep: true,
      }),
    );
    const review: GameReview = { headers: game.headers, positions: game.positions, evals, moves, accuracy: {} };

    const [only, ...rest] = exercisesFromReview(review, 'k', ['b'], 99);
    expect(rest).toEqual([]);
    expect(only).toMatchObject({
      id: 'k:12',
      ply: 12,
      fen: game.positions[11]!.fen,
      color: 'b',
      bestWin: 38,
      played: { san: 'Nf6', classification: 'mistake', loss: 15 },
      previous: { uci: game.positions[11]!.lastMove!.uci },
      createdAt: 99,
    });
    expect(exercisesFromReview(review, 'k', ['w', 'b']).map((item) => item.ply)).toEqual([7, 12]);
  });
});

describe('ExerciseStore', () => {
  it('sincroniza a partida guardando o progresso e tirando o que deixou de ser erro', async () => {
    const store = new ExerciseStore(openDatabase(new IDBFactory()));
    await store.syncGame('g', [exercise({ id: 'g:1' }), exercise({ id: 'g:3', ply: 3 })]);
    await store.put({ ...exercise({ id: 'g:1' }), progress: { status: 'solved', misses: 1, hints: 1, solvedCount: 1 } });
    await store.syncGame('g', [exercise({ id: 'g:1', bestWin: 60, createdAt: 50 }), exercise({ id: 'g:5', ply: 5 })]);

    const saved = await store.forGame('g');
    expect(saved.map((item) => item.id).sort()).toEqual(['g:1', 'g:5']);
    const first = saved.find((item) => item.id === 'g:1')!;
    expect(first).toMatchObject({ bestWin: 60, createdAt: 1, progress: { status: 'solved', solvedCount: 1 } });
    expect(await store.all()).toHaveLength(2);
  });
});
