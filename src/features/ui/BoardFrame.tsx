import { useMemo, type ReactNode } from 'react';
import { BOARD_SQUARES } from './board';
import { IZICHESS_PIECES } from './pieces';
import { useBoardSettings } from './useBoardSettings';

/**
 * As opções visuais do react-chessboard: casas e coordenadas dos tokens, e o
 * jogo de peças escolhido. No 3D, sem coordenadas: a biblioteca as posiciona
 * de um jeito que sai uma casa deslocado com a perspectiva.
 */
export function useBoardOptions() {
  const { pieces, threeD } = useBoardSettings();
  return useMemo(
    () => ({ ...BOARD_SQUARES, showNotation: !threeD, ...(pieces === 'izichess' ? { pieces: IZICHESS_PIECES } : {}) }),
    [pieces, threeD],
  );
}

/**
 * A moldura de todo tabuleiro (guia, 2.3): contorno de tinta de 2 px e sombra
 * dura. Com o 3D ligado nas configurações, o tabuleiro deita e as peças
 * ficam de pé.
 */
export function BoardFrame({ children, className = '' }: { children: ReactNode; className?: string }) {
  const { threeD } = useBoardSettings();
  return <div className={`board-frame ${threeD ? 'board-3d' : ''} ${className}`}>{children}</div>;
}
