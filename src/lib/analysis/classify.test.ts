import { describe, expect, it } from 'vitest';
import { categoryByLoss, classify, type MoveFacts } from './classify';

const base: MoveFacts = {
  loss: 0,
  playedIsBest: false,
  winBefore: 50,
  winAfter: 50,
  secondBestGap: 3,
  isBook: false,
  isForced: false,
  isSacrifice: false,
  isRecapture: false,
  isObvious: false,
  confirmed: true,
  wasInCheck: false,
  forcesMate: false,
  opportunity: 0,
};

describe('categoryByLoss', () => {
  it.each([
    [0, 'excellent'],
    [2, 'excellent'],
    [2.1, 'good'],
    [5, 'good'],
    [7, 'inaccuracy'],
    [10, 'inaccuracy'],
    [15, 'mistake'],
    [20, 'mistake'],
    [20.5, 'blunder'],
  ] as const)('perda de %s p.p. é %s', (loss, expected) => {
    expect(categoryByLoss(loss)).toBe(expected);
  });
});

describe('classify', () => {
  it('livro e lance forçado vêm antes de tudo', () => {
    expect(classify({ ...base, isBook: true, loss: 30 })).toBe('book');
    expect(classify({ ...base, isForced: true, loss: 30 })).toBe('forced');
  });

  it('melhor lance', () => {
    expect(classify({ ...base, playedIsBest: true })).toBe('best');
  });

  it('brilhante: sacrifício correto em posição disputada', () => {
    expect(classify({ ...base, playedIsBest: true, isSacrifice: true, winBefore: 60, winAfter: 62 })).toBe(
      'brilliant',
    );
  });

  it('sacrifício que perde não é brilhante', () => {
    expect(classify({ ...base, isSacrifice: true, loss: 25, winAfter: 25 })).toBe('blunder');
  });

  it('sacrifício que deixa quem jogou perdido não é brilhante', () => {
    expect(classify({ ...base, playedIsBest: true, isSacrifice: true, winBefore: 35, winAfter: 35 })).toBe('best');
  });

  it('sacrifício que mantém o equilíbrio é brilhante (24. Txd4 de Kasparov)', () => {
    expect(classify({ ...base, playedIsBest: true, isSacrifice: true, winBefore: 47.5, winAfter: 47.5 })).toBe(
      'brilliant',
    );
  });

  it('sem confirmação da análise profunda, nada de brilhante nem lance único', () => {
    expect(classify({ ...base, confirmed: false, playedIsBest: true, isSacrifice: true, winAfter: 60 })).toBe('best');
    expect(classify({ ...base, confirmed: false, playedIsBest: true, secondBestGap: 40 })).toBe('best');
  });

  it('em posição já ganha, sacrifício só é brilhante se for a única forma de ganhar', () => {
    const winning = { ...base, playedIsBest: true, isSacrifice: true, winBefore: 97, winAfter: 100 };
    expect(classify({ ...winning, secondBestGap: 2 })).toBe('best');
    expect(classify({ ...winning, secondBestGap: 25 })).toBe('brilliant');
  });

  it('sacrifício que força mate é brilhante mesmo em posição ganha (16. Db8+ da Ópera)', () => {
    const winning = { ...base, playedIsBest: true, isSacrifice: true, winBefore: 100, winAfter: 100 };
    expect(classify({ ...winning, secondBestGap: 12, forcesMate: true })).toBe('brilliant');
    expect(classify({ ...winning, secondBestGap: 12, forcesMate: true, confirmed: false })).toBe('best');
  });

  it('retomar material não é brilhante nem lance único', () => {
    const recapture = { ...base, playedIsBest: true, isRecapture: true, isObvious: true, secondBestGap: 30 };
    expect(classify({ ...recapture, isSacrifice: true })).toBe('best');
    expect(classify(recapture)).toBe('best');
  });

  it('lance único: o melhor, e a alternativa muda o rumo da partida', () => {
    // 50% → 25%: de indefinido para perdendo.
    expect(classify({ ...base, playedIsBest: true, secondBestGap: 25 })).toBe('great');
    // Distância pequena demais.
    expect(classify({ ...base, playedIsBest: true, secondBestGap: 15 })).toBe('best');
    // 95% → 73%: continua ganhando, então não é único.
    expect(classify({ ...base, playedIsBest: true, secondBestGap: 22, winBefore: 95 })).toBe('best');
  });

  it('lance óbvio ou saída de xeque não é lance único', () => {
    expect(classify({ ...base, playedIsBest: true, secondBestGap: 40, isObvious: true })).toBe('best');
    expect(classify({ ...base, playedIsBest: true, secondBestGap: 40, wasInCheck: true })).toBe('best');
  });

  it('chance perdida: não aproveitou o erro do adversário', () => {
    expect(classify({ ...base, loss: 12, opportunity: 20 })).toBe('miss');
    // Erro grave continua sendo erro grave.
    expect(classify({ ...base, loss: 25, opportunity: 30 })).toBe('blunder');
    // Devolveu pouco do que ganhou: é só a categoria da perda.
    expect(classify({ ...base, loss: 6, opportunity: 30 })).toBe('inaccuracy');
  });
});
