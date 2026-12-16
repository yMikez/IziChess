/**
 * Chave de posição: os 4 primeiros campos do FEN (peças, vez, roques,
 * en passant). Ignora os contadores de lances, então a mesma posição
 * alcançada por ordens de lances diferentes tem a mesma chave.
 */
export function positionKey(fen: string): string {
  return fen.split(' ').slice(0, 4).join(' ');
}
