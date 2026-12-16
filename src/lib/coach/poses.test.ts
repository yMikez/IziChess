import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { POSE_FILES, POSE_ALT, poseAlt, poseForClassification } from './poses';

const ASSETS = resolve(import.meta.dirname, '../../assets/personagens');

describe('poses', () => {
  it('toda pose de todo coach aponta para uma arte que existe', () => {
    for (const poses of Object.values(POSE_FILES)) {
      for (const file of Object.values(poses)) {
        expect(existsSync(resolve(ASSETS, `${file}.webp`)), file).toBe(true);
      }
    }
  });

  it('não usa a torre cinza confusa (fora da paleta)', () => {
    const all = Object.values(POSE_FILES).flatMap((poses) => Object.values(poses));
    expect(all).not.toContain('elenco/torre-confusa');
  });

  it('toda pose tem texto alternativo', () => {
    for (const pose of Object.keys(POSE_FILES.pocoto)) expect(POSE_ALT[pose as keyof typeof POSE_ALT]).toBeTruthy();
  });

  it('o texto alternativo do elenco descreve a arte, não a pose do Pocotó', () => {
    expect(poseAlt('pocoto', 'Pocotó', 'vitoria')).toBe('Pocotó erguendo um troféu');
    expect(poseAlt('vovo-torre', 'Vovó Torre', 'vitoria')).toBe('Vovó Torre acenando');
    expect(poseAlt('mestre-bispo', 'Mestre Bispo', 'erro-grave')).toBe('Mestre Bispo coçando a cabeça');
    for (const [coach, poses] of Object.entries(POSE_FILES)) {
      if (coach === 'pocoto') continue;
      for (const pose of Object.keys(poses)) {
        expect(poseAlt(coach as 'vovo-torre', 'X', pose as 'neutro')).not.toMatch(/troféu|lupa|livro|placa/);
      }
    }
  });

  it('lance único aponta; erro grave assusta', () => {
    expect(poseForClassification('great')).toBe('lance-unico');
    expect(poseForClassification('blunder')).toBe('erro-grave');
    expect(poseForClassification('excellent')).toBe('melhor');
  });
});
