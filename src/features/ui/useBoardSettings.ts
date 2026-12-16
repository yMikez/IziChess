import { useSyncExternalStore } from 'react';
import { BOARD_KEY, loadBoardSettings, saveBoardSettings, type BoardSettings, type BoardTheme } from '../../lib/board/settings';

/**
 * A configuração do tabuleiro, compartilhada pelos componentes da página:
 * mudar nas configurações muda todos os tabuleiros abertos, e outra aba
 * da extensão acompanha pelo evento storage.
 */
let current: BoardSettings | undefined;
const listeners = new Set<() => void>();

/** O tema vira data-board na raiz: tokens.css troca as cores das casas. */
export function applyBoardTheme(theme: BoardTheme): void {
  document.documentElement.dataset.board = theme;
}

function read(): BoardSettings {
  current ??= loadBoardSettings();
  return current;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key !== BOARD_KEY) return;
    current = loadBoardSettings();
    applyBoardTheme(current.theme);
    listener();
  };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
}

export function updateBoardSettings(patch: Partial<BoardSettings>): void {
  current = { ...read(), ...patch };
  saveBoardSettings(current);
  applyBoardTheme(current.theme);
  listeners.forEach((listener) => listener());
}

export function useBoardSettings(): BoardSettings {
  return useSyncExternalStore(subscribe, read);
}

/** Na abertura da página, antes do primeiro desenho. */
export function applySavedBoardTheme(): void {
  applyBoardTheme(read().theme);
}
