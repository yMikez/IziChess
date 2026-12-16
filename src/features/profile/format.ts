import type { GameFacts, GameResult, Record3 } from '../../lib/profile/profile';

export const RESULT_LABELS: Record<GameResult, string> = { win: 'Vitória', draw: 'Empate', loss: 'Derrota' };

export const formatPercent = (value: number | undefined) =>
  value === undefined ? '–' : `${value.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`;

export const formatDate = (ms: number) => new Date(ms).toLocaleDateString('pt-BR');

/** "12/12/2026 · contra Rival, de pretas" */
export const gameLine = (game: GameFacts) =>
  `${formatDate(game.date)} · contra ${game.opponent}, de ${game.color === 'w' ? 'brancas' : 'pretas'}`;

/** "3V 1E 2D" */
export const recordText = (record: Record3) => `${record.win}V ${record.draw}E ${record.loss}D`;
