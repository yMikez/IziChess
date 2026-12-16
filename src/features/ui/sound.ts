import { Chess, type PieceSymbol } from 'chess.js';
import { useEffect, useRef, useSyncExternalStore } from 'react';
import { loadSoundSettings, saveSoundSettings, SOUND_KEY, type SoundSettings } from '../../lib/sound/settings';
import { createOutput, moveSoundKind, playKind, type SoundKind } from '../../lib/sound/synth';

/**
 * Os sons da página: um AudioContext só, criado no primeiro som (o Chrome só
 * libera o áudio depois de um clique ou tecla, que sempre vem antes).
 */
let settings: SoundSettings | undefined;
const listeners = new Set<() => void>();
let audio: { ctx: AudioContext; out: GainNode } | null = null;

function read(): SoundSettings {
  settings ??= loadSoundSettings();
  return settings;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key !== SOUND_KEY) return;
    settings = loadSoundSettings();
    if (audio) audio.out.gain.value = settings.volume;
    listener();
  };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
}

export function useSoundSettings(): SoundSettings {
  return useSyncExternalStore(subscribe, read);
}

export function updateSoundSettings(patch: Partial<SoundSettings>): void {
  settings = { ...read(), ...patch };
  saveSoundSettings(settings);
  if (audio) audio.out.gain.value = settings.volume;
  listeners.forEach((listener) => listener());
}

/** Toca um som daqui a `delay` segundos (se os sons estiverem ligados). */
export function playSound(kind: SoundKind, delay = 0): void {
  const { enabled, volume } = read();
  if (!enabled || volume <= 0) return;
  try {
    if (!audio) {
      const ctx = new AudioContext();
      audio = { ctx, out: createOutput(ctx, volume) };
    }
    const { ctx, out } = audio;
    if (ctx.state === 'suspended') void ctx.resume();
    playKind(ctx, out, kind, ctx.currentTime + 0.01 + delay);
  } catch (error) {
    // Sem áudio (aba sem permissão, dispositivo ocupado): segue em silêncio.
    console.warn('[IziChess] não deu para tocar o som', error);
  }
}

/** O som de um lance pelo SAN: madeira, captura, roque, xeque ou promoção. */
export function playMoveSound(san: string): void {
  playSound(moveSoundKind(san));
}

/**
 * Toca o som de cada lance que aparece no tabuleiro: quando a posição muda e
 * `lastMove` leva exatamente da posição anterior à nova. Voltas e saltos
 * (desfazer um erro, recomeçar) ficam em silêncio.
 */
export function useMoveSounds(fen: string, lastMove: string | undefined): void {
  const previous = useRef(fen);
  useEffect(() => {
    const before = previous.current;
    previous.current = fen;
    if (!lastMove || before === fen) return;
    try {
      const board = new Chess(before);
      const move = board.move({ from: lastMove.slice(0, 2), to: lastMove.slice(2, 4), promotion: lastMove[4] as PieceSymbol | undefined });
      if (board.fen() === fen) playMoveSound(move.san);
    } catch {
      // O lance não sai da posição anterior: não foi um lance jogado agora.
    }
  }, [fen, lastMove]);
}
