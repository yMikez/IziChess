import type { CSSProperties } from 'react';

/**
 * Estilos comuns aos tabuleiros (revisão, treino, problemas). As cores vêm de
 * tokens.css: o tema do tabuleiro troca as variáveis, não este arquivo.
 * Coordenadas com 13 px (o mínimo do guia) na fonte dos números.
 */
const COORDINATE: CSSProperties = {
  fontFamily: 'var(--font-figures)',
  fontVariationSettings: 'var(--font-figures-axes)',
  fontSize: 'var(--fs-xs)',
  fontWeight: 700,
  textShadow: 'var(--board-coord-halo)',
  position: 'absolute',
  userSelect: 'none',
};
export const BOARD_SQUARES = {
  lightSquareStyle: { backgroundColor: 'var(--board-light)' },
  darkSquareStyle: { backgroundColor: 'var(--board-dark)' },
  lightSquareNotationStyle: { color: 'var(--board-coord-on-light)' },
  darkSquareNotationStyle: { color: 'var(--board-coord-on-dark)' },
  alphaNotationStyle: { ...COORDINATE, bottom: 1, right: 4 },
  numericNotationStyle: { ...COORDINATE, top: 1, left: 3 },
} satisfies Record<string, CSSProperties>;

/** "e4" é casa clara? (a1 é escura.) */
export const isLightSquare = (square: string) => (square.charCodeAt(0) - 97 + Number(square[1])) % 2 === 0;

/** Casas de saída e chegada do último lance: âmbar sólido, um tom para cada cor de casa. */
export const lastMoveStyle = (square: string): CSSProperties => ({
  backgroundColor: isLightSquare(square) ? 'var(--board-last-move-light)' : 'var(--board-last-move-dark)',
});
/** Lance de uma variante do coach (azul, para não confundir com a partida): véu e anel, que aparecem em qualquer tema. */
export const VARIANT_MOVE_STYLE: CSSProperties = {
  backgroundColor: 'var(--info-overlay)',
  boxShadow: 'inset 0 0 0 3px var(--info)',
};
/** Peça escolhida com um clique, esperando a casa de destino. */
export const SELECTED_STYLE: CSSProperties = VARIANT_MOVE_STYLE;
/** Dica: contorno na casa da peça certa (ou do destino). */
export const HINT_STYLE: CSSProperties = { boxShadow: 'inset 0 0 0 4px var(--board-hint)' };
/** Seta da solução ou do melhor lance. */
export const SOLUTION_ARROW = 'var(--cls-best)';
