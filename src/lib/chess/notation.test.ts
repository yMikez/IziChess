import { describe, expect, it } from 'vitest';
import { formatLine, toPtSan, uciLineToSan } from './notation';

describe('toPtSan', () => {
  it('troca as letras das peças', () => {
    expect(toPtSan('Nf3')).toBe('Cf3');
    expect(toPtSan('Rxd4')).toBe('Txd4');
    expect(toPtSan('Qb8+')).toBe('Db8+');
    expect(toPtSan('Kxa3')).toBe('Rxa3');
    expect(toPtSan('Bxd7+')).toBe('Bxd7+');
    expect(toPtSan('e8=Q#')).toBe('e8=D#');
    expect(toPtSan('O-O-O')).toBe('O-O-O');
    expect(toPtSan('exd5')).toBe('exd5');
  });
});

describe('uciLineToSan', () => {
  const start = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

  it('converte a linha do motor', () => {
    expect(uciLineToSan(start, ['e2e4', 'e7e5', 'g1f3'])).toEqual(['e4', 'e5', 'Cf3']);
  });

  it('para no primeiro lance inválido', () => {
    expect(uciLineToSan(start, ['e2e4', 'e2e4', 'g1f3'])).toEqual(['e4']);
  });
});

describe('formatLine', () => {
  it('numera a partir das brancas', () => {
    expect(formatLine('8/8/8/8/8/8/8/k6K w - - 0 17', ['Cf3', 'Cc6', 'Bc4'])).toBe('17. Cf3 Cc6 18. Bc4');
  });

  it('numera a partir das pretas', () => {
    expect(formatLine('8/8/8/8/8/8/8/k6K b - - 0 17', ['Cc6', 'Bc4'])).toBe('17... Cc6 18. Bc4');
  });
});
