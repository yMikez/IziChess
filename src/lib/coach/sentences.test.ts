import { describe, expect, it } from 'vitest';
import { limitSentences, splitSentences } from './sentences';

describe('splitSentences', () => {
  it('divide nas pontuações seguidas de maiúscula', () => {
    expect(splitSentences('Que lance! Txd4 entrega a torre. A compensação é real.')).toEqual([
      'Que lance!',
      'Txd4 entrega a torre.',
      'A compensação é real.',
    ]);
  });

  it('não divide nos números de lance', () => {
    expect(splitSentences('O momento decisivo foi 30... Dc4?, de Topalov. Depois disso, acabou.')).toEqual([
      'O momento decisivo foi 30... Dc4?, de Topalov.',
      'Depois disso, acabou.',
    ]);
    expect(splitSentences('Veja 24. Txd4 e depois 24... Rb6.')).toEqual(['Veja 24. Txd4 e depois 24... Rb6.']);
  });

  it('não divide num lance anotado seguido de minúscula', () => {
    expect(splitSentences('Na partida você jogou g6? nesta posição. Ache um lance melhor.')).toEqual([
      'Na partida você jogou g6? nesta posição.',
      'Ache um lance melhor.',
    ]);
  });
});

describe('limitSentences', () => {
  it('corta no total de frases, entre parágrafos', () => {
    const { shown, more } = limitSentences(['Um. Dois.', 'Três. Quatro.', 'Cinco.'], 3);
    expect(shown).toEqual(['Um. Dois.', 'Três.']);
    expect(more).toBe(true);
  });

  it('sem sobra, nada escondido', () => {
    expect(limitSentences(['Um. Dois.', 'Três.'], 3)).toEqual({ shown: ['Um. Dois.', 'Três.'], more: false });
  });
});
