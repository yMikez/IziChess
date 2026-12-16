import { describe, expect, it } from 'vitest';
import type { Classification, GameReview, MoveReview, PositionEval } from '../analysis/types';
import { parsePgn } from '../chess/game';
import { KASPAROV_TOPALOV_1999, OPERA_GAME_1858 } from '../chess/sample-games';
import { gamePhases, keyMoments, moveLabel, nextMoment, phaseAccuracy, phaseOfMove, summarizeGame } from './moments';

describe('gamePhases', () => {
  it('a Ópera tem abertura e meio-jogo; o final só chega no mate, com 6 peças', () => {
    const game = parsePgn(OPERA_GAME_1858.pgn);
    const bounds = gamePhases(game.positions, 6);
    expect(bounds.middlegame).toBeGreaterThanOrEqual(6);
    expect(bounds.middlegame).toBeLessThanOrEqual(20);
    expect(bounds.endgame).toBe(32);
  });

  it('Kasparov × Topalov chega ao final', () => {
    const game = parsePgn(KASPAROV_TOPALOV_1999.pgn);
    const bounds = gamePhases(game.positions);
    expect(bounds.middlegame).toBeDefined();
    expect(bounds.endgame).toBeGreaterThan(bounds.middlegame!);
  });

  it('o meio-jogo não começa antes do fim da teoria', () => {
    const game = parsePgn(KASPAROV_TOPALOV_1999.pgn);
    expect(gamePhases(game.positions, 28).middlegame).toBeGreaterThanOrEqual(28);
  });

  it('o lance pertence à fase da posição em que foi jogado', () => {
    const bounds = { middlegame: 10, endgame: 40 };
    expect(phaseOfMove(10, bounds)).toBe('opening');
    expect(phaseOfMove(11, bounds)).toBe('middlegame');
    expect(phaseOfMove(41, bounds)).toBe('endgame');
  });
});

/** Revisão sintética: cada lance com classificação e perda dadas. */
function fakeReview(specs: Array<[Classification, number, number?]>, result = '1-0'): GameReview {
  const evals: PositionEval[] = [];
  let white = 50;
  const evalAt = (ply: number, whiteWin: number): PositionEval => ({
    ply,
    quality: 'deep',
    whiteWin,
    scoreText: '0.00',
    bestMove: null,
    lines: [],
    nodes: 0,
    depth: 0,
  });
  evals.push(evalAt(0, white));
  const moves: MoveReview[] = specs.map(([classification, loss, gap], index) => {
    const ply = index + 1;
    const color = ply % 2 === 1 ? 'w' : 'b';
    white = color === 'w' ? white - loss : white + loss;
    evals.push(evalAt(ply, white));
    return {
      ply,
      color,
      san: 'e4',
      uci: 'e2e4',
      classification,
      loss,
      accuracy: 100 - loss,
      winBefore: 50,
      winAfter: 50 - loss,
      secondBestGap: gap,
      isSacrifice: false,
      isObvious: false,
      deep: true,
    };
  });
  return {
    headers: { White: 'Ana', Black: 'Bia', Result: result },
    positions: [],
    evals,
    moves,
    accuracy: { w: 90, b: 70 },
  };
}

describe('keyMoments', () => {
  const review = fakeReview([
    ['book', 0],
    ['book', 0],
    ['inaccuracy', 9],
    ['best', 0],
    ['great', 0, 30],
    ['mistake', 15],
    ['best', 0],
    ['blunder', 40],
    ['brilliant', 0, 10],
    ['inaccuracy', 12],
    ['good', 3],
    ['miss', 20],
  ]);

  it('pega os lances que viraram o jogo, em ordem, sem imprecisões quando há lances fortes', () => {
    const moments = keyMoments(review);
    expect(moments.map((moment) => moment.ply)).toEqual([5, 6, 8, 9, 12]);
    expect(moments.find((moment) => moment.ply === 8)?.impact).toBe(40);
  });

  it('respeita o máximo, com os erros na frente', () => {
    expect(keyMoments(review, 3).map((moment) => moment.ply)).toEqual([6, 8, 12]);
  });

  it('numa partida limpa usa as imprecisões', () => {
    const clean = fakeReview([
      ['best', 0],
      ['inaccuracy', 9],
      ['good', 3],
      ['best', 0],
    ]);
    expect(keyMoments(clean).map((moment) => moment.ply)).toEqual([2]);
  });

  it('o próximo momento-chave volta ao primeiro no fim', () => {
    const moments = keyMoments(review);
    expect(nextMoment(moments, 0)?.ply).toBe(5);
    expect(nextMoment(moments, 8)?.ply).toBe(9);
    expect(nextMoment(moments, 12)?.ply).toBe(5);
  });

  it('formata o lance como na notação', () => {
    expect(moveLabel({ ply: 47, san: 'Rxd4' })).toBe('24. Txd4');
    expect(moveLabel({ ply: 48, san: 'cxd4' })).toBe('24... cxd4');
  });
});

describe('summarizeGame', () => {
  it('conta quem venceu, o momento decisivo e a fase mais fraca', () => {
    const review = fakeReview([
      ['book', 0],
      ['book', 0],
      ['best', 0],
      ['mistake', 15],
      ['best', 0],
      ['blunder', 30],
    ]);
    const moments = keyMoments(review);
    const phases = phaseAccuracy(review, { middlegame: 2 });
    const [result, turning, weakest, extra] = summarizeGame(review, moments, phases);
    expect(result).toBe('Ana venceu com 90% de precisão, contra 70% de Bia.');
    expect(turning).toBe('O momento decisivo foi 3... e4??, de Bia: a chance de vitória caiu de 35% para 5%.');
    expect(weakest).toMatch(/^Bia sofreu mais no meio-jogo \(\d+(,\d)?%\)\.$/);
    expect(extra).toBeUndefined();
  });

  it('destaca o lance brilhante', () => {
    const review = fakeReview([
      ['best', 0],
      ['best', 0],
      ['brilliant', 0, 12],
      ['great', 0, 40],
      ['best', 0],
    ]);
    expect(summarizeGame(review, keyMoments(review))).toEqual([
      'Ana venceu com 90% de precisão, contra 70% de Bia.',
      'O lance mais bonito foi 2. e4!!, de Ana: um sacrifício que funciona.',
    ]);
  });

  it('sem análise completa não há resumo', () => {
    const review = fakeReview([['best', 0]]);
    review.accuracy = {};
    expect(summarizeGame(review, [])).toEqual([]);
  });
});
