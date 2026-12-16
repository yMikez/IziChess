import { Chess } from 'chess.js';

const PT_PIECES: Record<string, string> = { N: 'C', B: 'B', R: 'T', Q: 'D', K: 'R' };

/** SAN em português: Cf3, Bc4, Txd4, Db8+, Re2, e8=D. */
export function toPtSan(san: string): string {
  return san.replace(/[NBRQK]/g, (letter) => PT_PIECES[letter] ?? letter);
}

/** Converte uma linha em UCI para SAN em português, a partir da posição. Para no primeiro lance inválido. */
export function uciLineToSan(fen: string, uciMoves: string[], max = uciMoves.length): string[] {
  const board = new Chess(fen);
  const result: string[] = [];
  for (const uci of uciMoves.slice(0, max)) {
    try {
      const move = board.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
      result.push(toPtSan(move.san));
    } catch {
      break;
    }
  }
  return result;
}

/**
 * Linha com numeração: "17. Cf3 Cc6 18. Bc4". Se a linha começa num lance das
 * pretas, usa "17... Cc6 18. Bc4".
 */
export function formatLine(fen: string, sanMoves: string[]): string {
  const [, turn = 'w', , , , fullmove = '1'] = fen.split(' ');
  let moveNumber = Number(fullmove);
  let white = turn === 'w';
  const parts: string[] = [];
  sanMoves.forEach((san, index) => {
    if (white) parts.push(`${moveNumber}. ${san}`);
    else parts.push(index === 0 ? `${moveNumber}... ${san}` : san);
    if (!white) moveNumber++;
    white = !white;
  });
  return parts.join(' ');
}

/** Número do lance a partir do FEN da posição ANTES dele: "12." (brancas) ou "12..." (pretas). */
export function moveNumberLabel(fenBefore: string): string {
  const [, turn = 'w', , , , fullmove = '1'] = fenBefore.split(' ');
  return turn === 'w' ? `${fullmove}.` : `${fullmove}...`;
}

/** Uma posição de uma linha jogada no tabuleiro. */
export interface LinePosition {
  fen: string;
  uci: string;
  san: string;
}

/** Joga uma linha em UCI a partir da posição e devolve cada posição. Para no primeiro lance inválido. */
export function playLine(fen: string, uciMoves: string[]): LinePosition[] {
  const board = new Chess(fen);
  const result: LinePosition[] = [];
  for (const uci of uciMoves) {
    try {
      const move = board.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
      result.push({ fen: board.fen(), uci, san: toPtSan(move.san) });
    } catch {
      break;
    }
  }
  return result;
}
