import { describe, expect, it } from 'vitest';
import { DEFAULT_SOUND, loadSoundSettings, saveSoundSettings, SOUND_KEY } from './settings';
import { moveSoundKind } from './synth';

const storage = (value: string | null) => ({ getItem: (key: string) => (key === SOUND_KEY ? value : null) });

describe('moveSoundKind', () => {
  it('escolhe o som pelo lance, em inglês ou português', () => {
    expect(moveSoundKind('e4')).toBe('move');
    expect(moveSoundKind('Cf3')).toBe('move');
    expect(moveSoundKind('Nxe5')).toBe('capture');
    expect(moveSoundKind('Txd4')).toBe('capture');
    expect(moveSoundKind('O-O')).toBe('castle');
    expect(moveSoundKind('O-O-O')).toBe('castle');
    expect(moveSoundKind('e8=D')).toBe('promote');
  });

  it('xeque ganha de captura, roque e promoção', () => {
    expect(moveSoundKind('Dxf7#')).toBe('check');
    expect(moveSoundKind('O-O+')).toBe('check');
    expect(moveSoundKind('a8=Q+')).toBe('check');
  });
});

describe('configuração dos sons', () => {
  it('começa ligada, no volume padrão', () => {
    expect(loadSoundSettings(storage(null))).toEqual(DEFAULT_SOUND);
    expect(loadSoundSettings(storage('lixo{'))).toEqual(DEFAULT_SOUND);
  });

  it('valida cada campo e limita o volume', () => {
    expect(loadSoundSettings(storage('{"enabled":false,"volume":0.3}'))).toEqual({ enabled: false, volume: 0.3 });
    expect(loadSoundSettings(storage('{"enabled":"sim","volume":7}'))).toEqual({ enabled: true, volume: 1 });
    expect(loadSoundSettings(storage('{"volume":-1}'))).toEqual({ enabled: true, volume: 0 });
  });

  it('salva e lê de volta', () => {
    const saved = new Map<string, string>();
    saveSoundSettings({ enabled: false, volume: 0.25 }, { setItem: (key, value) => saved.set(key, value) });
    expect(loadSoundSettings({ getItem: (key) => saved.get(key) ?? null })).toEqual({ enabled: false, volume: 0.25 });
  });
});
