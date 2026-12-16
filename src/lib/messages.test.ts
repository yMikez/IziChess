import { describe, expect, it } from 'vitest';
import { isOpenGameMessage } from './messages';

describe('isOpenGameMessage', () => {
  it('aceita o pedido do botão', () => {
    expect(isOpenGameMessage({ type: 'izichess:open-chesscom-game', kind: 'live', id: '123' })).toBe(true);
    expect(isOpenGameMessage({ type: 'izichess:open-chesscom-game', kind: 'daily', id: '9' })).toBe(true);
  });

  it('recusa qualquer outra coisa', () => {
    expect(isOpenGameMessage(null)).toBe(false);
    expect(isOpenGameMessage('izichess:open-chesscom-game')).toBe(false);
    expect(isOpenGameMessage({ type: 'outro', kind: 'live', id: '1' })).toBe(false);
    expect(isOpenGameMessage({ type: 'izichess:open-chesscom-game', kind: 'bughouse', id: '1' })).toBe(false);
    // O id vai parar numa URL: só dígitos.
    expect(isOpenGameMessage({ type: 'izichess:open-chesscom-game', kind: 'live', id: '1/../x' })).toBe(false);
    expect(isOpenGameMessage({ type: 'izichess:open-chesscom-game', kind: 'live', id: 1 })).toBe(false);
  });
});
