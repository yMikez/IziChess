import type { PieceRenderObject } from 'react-chessboard';
import { artUrl } from '../../lib/coach/poses';

const TYPES = ['wP', 'wN', 'wB', 'wR', 'wQ', 'wK', 'bP', 'bN', 'bB', 'bR', 'bQ', 'bK'] as const;

/**
 * As peças do IziChess (src/assets/personagens/pecas), no lugar das da
 * biblioteca. Cada arte já vem num quadrado com a altura da peça e apoiada
 * embaixo; a casa chega a 90 px, então a de 160 px serve em tela 1x.
 * O contorno claro (piece-sticker) separa as pretas das casas escuras.
 */
export const IZICHESS_PIECES: PieceRenderObject = Object.fromEntries(
  TYPES.map((type) => {
    const small = artUrl(`pecas/${type}`, 160);
    const large = artUrl(`pecas/${type}`, 360);
    const Piece = () => (
      <img src={small} srcSet={`${small} 1x, ${large} 2x`} alt="" draggable={false} className="piece-sticker block size-full select-none" />
    );
    return [type, Piece];
  }),
);
