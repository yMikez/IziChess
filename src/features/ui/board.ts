import type { CSSProperties } from 'react';

/**
 * Estilos comuns aos tabuleiros (revisão, treino, problemas). As cores vêm de
 * tokens.css: o tema do tabuleiro troca as variáveis, não este arquivo.
 * Coordenadas com 13 px (o mínimo do guia) na fonte dos números.
 */
const COORDINATE: CSSProperties = {
  fontFamily: 'var(--font-mono)',
  fontSize: 'var(--fs-xs)',
  fontWeight: 600,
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

/** Casas de saída e chegada do último lance. */
export const LAST_MOVE_STYLE: CSSProperties = { backgroundColor: 'var(--board-last-move)' };
/** Lance de uma variante do coach (azul, para não confundir com a partida). */
export const VARIANT_MOVE_STYLE: CSSProperties = { backgroundColor: 'var(--info-overlay)' };
/** Peça escolhida com um clique, esperando a casa de destino. */
export const SELECTED_STYLE: CSSProperties = { backgroundColor: 'var(--info-overlay)' };
/** Dica: contorno na casa da peça certa (ou do destino). */
export const HINT_STYLE: CSSProperties = { boxShadow: 'inset 0 0 0 4px var(--board-hint)' };
/** Seta da solução ou do melhor lance. */
export const SOLUTION_ARROW = 'var(--cls-best)';
