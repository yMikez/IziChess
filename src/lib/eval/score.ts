import type { Score } from '../engine/uci';

export type Color = 'w' | 'b';

/** Teto para cp: além de ±10 peões a chance de vitória já é ~97%. */
const CP_CLAMP = 1000;

/**
 * Chance de vitória (0 a 100) de quem joga, a partir da pontuação do motor.
 *
 * Curva logística publicada pelo Lichess, ajustada em partidas humanas. É a
 * base para medir o "tamanho" de um erro: perder 2 peões em +8 custa pouco,
 * perder 2 peões em 0.0 custa muito.
 */
export function winPercent(score: Score): number {
  if (score.kind === 'mate') return score.value > 0 ? 100 : 0;
  const cp = Math.max(-CP_CLAMP, Math.min(CP_CLAMP, score.value));
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * cp)) - 1);
}

/** Chance de vitória das brancas (0 a 100), dada a pontuação de quem joga. */
export function whiteWinPercent(score: Score, sideToMove: Color): number {
  const own = winPercent(score);
  return sideToMove === 'w' ? own : 100 - own;
}

/**
 * Texto da avaliação do ponto de vista das brancas, como num tabuleiro de
 * análise: "+1.25", "-0.40", "M3" (brancas dão mate em 3), "-M2", "#" (mate).
 */
export function formatScore(score: Score, sideToMove: Color): string {
  const sign = sideToMove === 'w' ? 1 : -1;
  if (score.kind === 'mate') {
    if (score.value === 0) return '#';
    const whiteMates = score.value * sign > 0;
    return `${whiteMates ? '' : '-'}M${Math.abs(score.value)}`;
  }
  const pawns = (score.value * sign) / 100;
  if (pawns === 0) return '0.00';
  return `${pawns > 0 ? '+' : ''}${pawns.toFixed(2)}`;
}

/**
 * A versão curta para a barra de avaliação, que é estreita: "+0.14" vira "0.1",
 * "-12.35" vira "-12". Mate ("M3"), "#" e resultados ("1-0") ficam como estão.
 */
export function formatBarScore(scoreText: string): string {
  const text = scoreText.replace(/^\+/, '');
  if (!/^-?\d+\.\d+$/.test(text)) return text;
  const pawns = Number(text);
  if (Math.abs(pawns) >= 10) return String(Math.trunc(pawns));
  const rounded = Math.round(pawns * 10) / 10;
  return (rounded === 0 ? 0 : rounded).toFixed(1);
}
