import type { Color } from '../eval/score';

/**
 * Precisão de um lance (0 a 100) a partir da chance de vitória perdida, em
 * pontos percentuais. Curva publicada pelo Lichess, com o mesmo bônus de +1
 * pela imprecisão da própria análise.
 */
export function moveAccuracy(loss: number): number {
  if (loss <= 0) return 100;
  const raw = 103.1668100711649 * Math.exp(-0.04354415386753951 * loss) - 3.166924740191411;
  return clamp(raw + 1, 0, 100);
}

export interface AccuracyInput {
  color: Color;
  loss: number;
}

/**
 * Precisão da partida por cor, como o Lichess calcula: média entre
 * (a) a média das precisões ponderada pela volatilidade do momento — erros em
 * posições agitadas pesam mais — e (b) a média harmônica, que pune erros graves.
 *
 * `whiteWins` é a chance de vitória das brancas em cada posição, da inicial à
 * final (um item a mais que `moves`).
 */
export function gameAccuracy(moves: AccuracyInput[], whiteWins: number[]): { w?: number; b?: number } {
  if (moves.length === 0 || whiteWins.length !== moves.length + 1) return {};

  const windowSize = clamp(Math.floor(moves.length / 10), 2, 8);
  const windows: number[][] = [];
  const firstWindow = whiteWins.slice(0, windowSize);
  for (let i = 0; i < Math.min(windowSize, whiteWins.length) - 2; i++) windows.push(firstWindow);
  for (let i = 0; i + windowSize <= whiteWins.length; i++) windows.push(whiteWins.slice(i, i + windowSize));
  const weights = windows.map((window) => clamp(standardDeviation(window), 0.5, 12));

  const result: { w?: number; b?: number } = {};
  for (const color of ['w', 'b'] as const) {
    const items = moves
      .map((move, index) => ({ accuracy: moveAccuracy(move.loss), weight: weights[index] ?? 0.5, color: move.color }))
      .filter((item) => item.color === color);
    if (items.length === 0) continue;

    const weightSum = items.reduce((sum, item) => sum + item.weight, 0);
    const weighted = items.reduce((sum, item) => sum + item.accuracy * item.weight, 0) / weightSum;
    const harmonic = items.length / items.reduce((sum, item) => sum + 1 / Math.max(1, item.accuracy), 0);
    result[color] = (weighted + harmonic) / 2;
  }
  return result;
}

function standardDeviation(values: number[]): number {
  const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
  const variance = values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / values.length;
  return Math.sqrt(variance);
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
