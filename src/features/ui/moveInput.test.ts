import { describe, expect, it } from 'vitest';
import { legalTargets, playFree, turnOf, withPromotion } from './moveInput';

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
// Brancas: o peão de e4 pode capturar em d5; a dama de d1 sai em diagonal.
const CAPTURE = 'rnbqkbnr/ppp1pppp/8/3p4/4P3/8/PPPP1PPP/RNBQKBNR w KQkq d6 0 2';
const PROMOTE = '8/4P1k1/8/8/8/8/6K1/8 w - - 0 1';

describe('legalTargets', () => {
  it('marca as casas do cavalo na abertura', () => {
    expect([...legalTargets(START, 'g1').entries()].sort()).toEqual([
      ['f3', 'move'],
      ['h3', 'move'],
    ]);
  });

  it('separa captura de lance simples', () => {
    const targets = legalTargets(CAPTURE, 'e4');
    expect(targets.get('d5')).toBe('capture');
    expect(targets.get('e5')).toBe('move');
  });

  it('não marca nada para a peça de quem não joga, nem para casa vazia', () => {
    expect(legalTargets(START, 'g8').size).toBe(0);
    expect(legalTargets(START, 'e4').size).toBe(0);
  });
});

describe('playFree', () => {
  it('joga e devolve a posição, o UCI e o lance em português', () => {
    const played = playFree(START, 'g1', 'f3');
    expect(played).toMatchObject({ uci: 'g1f3', san: 'Cf3' });
    expect(turnOf(played!.fen)).toBe('b');
  });

  it('promove para dama sozinho', () => {
    expect(withPromotion(PROMOTE, 'e7', 'e8')).toBe('e7e8q');
    expect(playFree(PROMOTE, 'e7', 'e8')).toMatchObject({ uci: 'e7e8q', san: 'e8=D' });
  });

  it('recusa lance ilegal', () => {
    expect(playFree(START, 'e2', 'e5')).toBeNull();
    expect(playFree(START, 'e7', 'e5')).toBeNull();
  });
});
