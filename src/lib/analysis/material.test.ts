import { describe, expect, it } from 'vitest';
import { parsePgn } from '../chess/game';
import { KASPAROV_TOPALOV_1999, OPERA_GAME_1858 } from '../chess/sample-games';
import { analyzeMoveMaterial, findSacrifice, staticExchange } from './material';

/** FEN antes do meio-lance `ply` (1 = primeiro lance das brancas). */
function fenBefore(pgn: string, ply: number): string {
  return parsePgn(pgn).positions[ply - 1]!.fen;
}

describe('staticExchange', () => {
  it('peça indefesa: ganha a peça inteira', () => {
    // Dama branca em d1 toma o cavalo solto em d5.
    expect(staticExchange('4k3/8/8/3n4/8/8/8/3QK3 w - - 0 1', 'd1', 'd5')).toBe(3);
  });

  it('peça defendida por peão: tomar com a dama perde material', () => {
    // Cavalo em d5 defendido pelo peão de e6: Dxd5 exd5 = +3 -9.
    expect(staticExchange('4k3/8/4p3/3n4/8/8/8/3QK3 w - - 0 1', 'd1', 'd5')).toBe(-6);
  });

  it('troca de peças iguais dá zero', () => {
    // Cavalo branco em f3 toma cavalo em e5 defendido pelo peão de d6.
    expect(staticExchange('4k3/8/3p4/4n3/8/5N2/8/4K3 w - - 0 1', 'f3', 'e5')).toBe(0);
  });

  it('o rei não recaptura numa casa defendida', () => {
    // Torre toma o peão de f7; o rei de g8 não pode retomar porque o bispo de c4 defende f7.
    expect(staticExchange('6k1/5p2/8/8/2B5/8/8/5RK1 w - - 0 1', 'f1', 'f7')).toBe(1);
  });
});

describe('findSacrifice', () => {
  it('Ópera de Morphy: 16. Db8+ entrega a dama', () => {
    const sacrifice = findSacrifice(fenBefore(OPERA_GAME_1858.pgn, 31), 'b3b8');
    expect(sacrifice).toEqual({ square: 'b8', material: 9 });
  });

  it('Kasparov x Topalov: 24. Txd4 entrega a torre', () => {
    const sacrifice = findSacrifice(fenBefore(KASPAROV_TOPALOV_1999.pgn, 47), 'd1d4');
    expect(sacrifice?.square).toBe('d4');
    // Torre (5) por dois peões: d4 agora e d4 de novo, quando a dama retoma.
    expect(sacrifice?.material).toBe(3);
  });

  it('Kasparov x Topalov: 25. Te7+ e 37. Td7 oferecem a torre', () => {
    expect(findSacrifice(fenBefore(KASPAROV_TOPALOV_1999.pgn, 49), 'e1e7')?.square).toBe('e7');
    expect(findSacrifice(fenBefore(KASPAROV_TOPALOV_1999.pgn, 73), 'b7d7')?.square).toBe('d7');
  });

  it('peça que já estava pendurada não é oferta nova', () => {
    // 26. Dxd4+: o cavalo de a5 já estava atacado pelo rei desde 25... Rb6.
    expect(findSacrifice(fenBefore(KASPAROV_TOPALOV_1999.pgn, 51), 'f4d4')).toBeNull();
    // 28. Dc3: a torre de e7 já estava atacada pela dama de d6.
    expect(findSacrifice(fenBefore(KASPAROV_TOPALOV_1999.pgn, 55), 'd4c3')).toBeNull();
  });

  it('troca simples não é sacrifício', () => {
    expect(findSacrifice('4k3/8/3p4/4n3/8/5N2/8/4K3 w - - 0 1', 'f3e5')).toBeNull();
  });

  it('sacrifício de peão não conta', () => {
    // 1. e4 d5 2. d3: o peão de e4 segue atacado, mas agora está defendido.
    expect(findSacrifice('rnbqkbnr/ppp1pppp/8/3p4/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2', 'd2d3')).toBeNull();
  });

  it('lance que dá mate não é sacrifício', () => {
    expect(findSacrifice('6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1', 'a1a8')).toBeNull();
  });
});

describe('analyzeMoveMaterial', () => {
  it('tomar a dama solta é captura que ganha material', () => {
    // 38. Bxc4 bxc4: bispo pela dama.
    expect(analyzeMoveMaterial(fenBefore(KASPAROV_TOPALOV_1999.pgn, 75), 'f1c4').isWinningCapture).toBe(true);
  });

  it('tirar a dama atacada do perigo é salvar peça', () => {
    // 23... Dd6: depois de 23. exd5, a torre de e1 ataca a dama de e7.
    expect(analyzeMoveMaterial(fenBefore(KASPAROV_TOPALOV_1999.pgn, 46), 'e7d6').savesAttackedPiece).toBe(true);
  });

  it('lance tranquilo não é nada disso', () => {
    const start = parsePgn(OPERA_GAME_1858.pgn).positions[0]!.fen;
    expect(analyzeMoveMaterial(start, 'e2e4')).toEqual({
      sacrifice: null,
      isWinningCapture: false,
      savesAttackedPiece: false,
    });
  });
});
