import { describe, expect, it } from 'vitest';
import { BOARD_KEY, DEFAULT_BOARD, loadBoardSettings, saveBoardSettings } from './settings';

const memory = (initial?: string) => {
  const data = new Map<string, string>(initial === undefined ? [] : [[BOARD_KEY, initial]]);
  return { getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => void data.set(key, value) };
};

describe('configuração do tabuleiro', () => {
  it('começa no Marfim, peças clássicas, sem 3D', () => {
    expect(loadBoardSettings(memory())).toEqual(DEFAULT_BOARD);
    expect(DEFAULT_BOARD).toEqual({ theme: 'marfim', pieces: 'padrao', threeD: false });
  });

  it('guarda e lê de volta', () => {
    const storage = memory();
    saveBoardSettings({ theme: 'noite', pieces: 'izichess', threeD: true }, storage);
    expect(loadBoardSettings(storage)).toEqual({ theme: 'noite', pieces: 'izichess', threeD: true });
  });

  it('valor estranho volta ao padrão, campo por campo', () => {
    expect(loadBoardSettings(memory('{"theme":"neon","pieces":"izichess","threeD":"sim"}'))).toEqual({
      theme: 'marfim',
      pieces: 'izichess',
      threeD: false,
    });
    expect(loadBoardSettings(memory('não é json'))).toEqual(DEFAULT_BOARD);
  });
});
