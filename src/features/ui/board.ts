import type { CSSProperties } from 'react';

/**
 * Estilos comuns aos tabuleiros (revisão, treino, problemas). As cores vêm de
 * tokens.css: o tema do tabuleiro troca as variáveis, não este arquivo.
 */
export const BOARD_SQUARES = {
  lightSquareStyle: { backgroundColor: 'var(--board-light)' },
  darkSquareStyle: { backgroundColor: 'var(--board-dark)' },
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
