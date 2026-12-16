import { describe, expect, it } from 'vitest';
import { parsePgn } from './game';
import { KASPAROV_TOPALOV_1999, OPERA_GAME_1858 } from './sample-games';

describe('parsePgn', () => {
  it('lê todas as posições da partida de exemplo', () => {
    const game = parsePgn(KASPAROV_TOPALOV_1999.pgn);
    // 44 lances das brancas e 43 das pretas, mais a posição inicial.
    expect(game.positions).toHaveLength(88);
    expect(game.headers.White).toBe('Garry Kasparov');
    expect(game.positions[0]!.sideToMove).toBe('w');
    expect(game.positions[1]!.lastMove).toEqual({ san: 'e4', uci: 'e2e4' });
    expect(game.positions[47]!.lastMove?.san).toBe('Rxd4');
    expect(game.positions.at(-1)?.lastMove?.san).toBe('Qa7');
  });

  it('marca a posição de mate como terminal', () => {
    const game = parsePgn(OPERA_GAME_1858.pgn);
    const last = game.positions.at(-1)!;
    expect(last.lastMove?.san).toBe('Rd8#');
    expect(last.isTerminal).toBe(true);
    expect(game.positions.filter((position) => position.isTerminal)).toHaveLength(1);
  });

  it('converte roque e promoção para UCI', () => {
    const game = parsePgn('1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. O-O *');
    expect(game.positions.at(-1)?.lastMove).toEqual({ san: 'O-O', uci: 'e1g1' });

    const promo = parsePgn('[SetUp "1"]\n[FEN "8/P7/8/8/8/8/8/k6K w - - 0 1"]\n\n1. a8=Q+ *');
    expect(promo.positions[0]!.fen).toBe('8/P7/8/8/8/8/8/k6K w - - 0 1');
    expect(promo.positions[1]!.lastMove).toEqual({ san: 'a8=Q+', uci: 'a7a8q' });
  });

  it('recusa PGN com lance ilegal', () => {
    expect(() => parsePgn('1. e4 e5 2. Ke3 *')).toThrow(/PGN inválido/);
  });
});
