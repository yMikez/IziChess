import { describe, expect, it } from 'vitest';
import { badgeText, badgeTitle, dueToday, refreshBadge } from './badge';
import type { Exercise } from './exercises';

const DAY = 24 * 60 * 60 * 1000;

function exercise(id: string, progress: Partial<Exercise['progress']>): Exercise {
  return {
    id,
    gameKey: 'g',
    ply: 1,
    fen: '8/8/8/8/8/8/8/8 w - - 0 1',
    color: 'w',
    played: { san: 'e4', uci: 'e2e4', classification: 'blunder', loss: 30 },
    bestWin: 60,
    lines: [],
    game: { white: 'A', black: 'B' },
    createdAt: 1,
    progress: { status: 'new', misses: 0, hints: 0, solvedCount: 0, ...progress },
  };
}

describe('badge', () => {
  it('conta o treino do dia: revisões vencidas e erros novos', () => {
    const now = 10 * DAY;
    const exercises = [
      exercise('novo', {}),
      exercise('vencido', { status: 'solved', solvedCount: 1, box: 1, dueAt: now - 1 }),
      exercise('amanhã', { status: 'solved', solvedCount: 1, box: 1, dueAt: now + DAY }),
    ];
    expect(dueToday(exercises, now)).toBe(2);
  });

  it('escreve o número e a dica do ícone', () => {
    expect(badgeText(0)).toBe('');
    expect(badgeText(7)).toBe('7');
    expect(badgeText(150)).toBe('99+');
    expect(badgeTitle(0)).toBe('Abrir o IziChess');
    expect(badgeTitle(1)).toBe('IziChess · 1 exercício no treino do dia');
    expect(badgeTitle(3)).toBe('IziChess · 3 exercícios no treino do dia');
  });

  it('não quebra fora da extensão', async () => {
    await expect(refreshBadge()).resolves.toBeUndefined();
  });
});
