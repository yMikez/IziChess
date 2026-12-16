import { Chess } from 'chess.js';
import type { Classification, GameReview, PositionEval } from '../analysis/types';
import type { Coach } from './coaches';
import { explainPly } from './from-review';

/**
 * A partida analisada como PGN anotado, para abrir em qualquer tabuleiro de
 * análise (um estudo do Lichess, o ChessBase, o próprio chess.com):
 * - a avaliação depois de cada lance, como [%eval], que o Lichess desenha no gráfico;
 * - os símbolos (!!, !, ?!, ?, ??) como NAGs;
 * - o comentário do coach nos lances que importam;
 * - a melhor linha como variante nos erros.
 */

/** NAG de cada classificação: $1 !, $2 ?, $3 !!, $4 ??, $6 ?!. */
const NAGS: Partial<Record<Classification, string>> = {
  brilliant: '$3',
  great: '$1',
  inaccuracy: '$6',
  mistake: '$2',
  miss: '$2',
  blunder: '$4',
};

/** Lances que ganham o texto do coach. */
const COMMENTED: Classification[] = ['brilliant', 'great', 'inaccuracy', 'mistake', 'miss', 'blunder'];
const BAD: Classification[] = ['inaccuracy', 'mistake', 'miss', 'blunder'];

/** Lances da variante "o que era melhor". */
const VARIANT_PLIES = 8;
const LINE_WIDTH = 80;

export interface AnnotateOptions {
  coach?: Coach;
  /** Aparece no cabeçalho Annotator. */
  annotator?: string;
}

/** Avaliação do ponto de vista das brancas no formato do [%eval]: 0.35, -1.20, #3, #-2. */
export function evalTag(evaluation: PositionEval | undefined, sideToMove: 'w' | 'b'): string | undefined {
  const score = evaluation?.lines[0]?.score;
  if (!score) return undefined;
  const sign = sideToMove === 'w' ? 1 : -1;
  if (score.kind === 'mate') return score.value === 0 ? undefined : `#${score.value * sign}`;
  return ((score.value * sign) / 100).toFixed(2);
}

const headerValue = (value: string) => value.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
/** Texto seguro dentro de { }: o PGN não tem como escapar chaves. */
const commentText = (text: string) => text.replace(/[{}]/g, (brace) => (brace === '{' ? '(' : ')')).replace(/\s+/g, ' ').trim();

/** Número antes do lance: "12." para as brancas; "12..." para as pretas quando a sequência foi interrompida. */
function moveNumber(fenBefore: string, interrupted: boolean): string | undefined {
  const [, turn = 'w', , , , fullmove = '1'] = fenBefore.split(' ');
  if (turn === 'w') return `${fullmove}.`;
  return interrupted ? `${fullmove}...` : undefined;
}

/** Um lance com o número na frente, se tiver: "12. e4", "12... e5" ou "e5". Nunca é quebrado. */
const withNumber = (number: string | undefined, san: string) => (number ? `${number} ${san}` : san);

/** Variante em SAN (inglês, como manda o PGN), com numeração. Para no primeiro lance inválido. */
function variation(fen: string, uciMoves: string[]): string[] {
  const board = new Chess(fen);
  const units: string[] = [];
  for (const [index, uci] of uciMoves.entries()) {
    const number = moveNumber(board.fen(), index === 0);
    try {
      const move = board.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
      units.push(withNumber(number, move.san));
    } catch {
      break;
    }
  }
  return units.length ? ['(', ...units, ')'] : [];
}

/** Comentário { ... } quebrável entre as palavras. */
const comment = (text: string) => ['{', ...commentText(text).split(' '), '}'];

/** Junta as unidades em linhas de até `width` caracteres, sem quebrar nenhuma. */
function wrap(units: string[], width = LINE_WIDTH): string {
  const lines: string[] = [];
  let current = '';
  for (const word of units) {
    if (current && current.length + 1 + word.length > width) {
      lines.push(current);
      current = word;
    } else {
      current = current ? `${current} ${word}` : word;
    }
  }
  if (current) lines.push(current);
  return lines.join('\n');
}

function formatPercent(value: number): string {
  return `${value.toFixed(1).replace('.', ',')}%`;
}

export function annotatedPgn(review: GameReview, options: AnnotateOptions = {}): string {
  const { headers, positions, evals, moves } = review;
  const result = headers.Result ?? '*';
  const header = { ...headers, Annotator: options.annotator ?? 'IziChess' };
  const headerText = Object.entries(header)
    .map(([key, value]) => `[${key} "${headerValue(value)}"]`)
    .join('\n');

  const units: string[] = [];
  const { w, b } = review.accuracy;
  if (w !== undefined && b !== undefined) {
    units.push(...comment(`Precisão: brancas ${formatPercent(w)}, pretas ${formatPercent(b)}. Análise do IziChess com o Stockfish.`));
  }
  // O último lance de teoria ganha o nome da abertura.
  const lastBook = moves.reduce((last, move) => (move?.classification === 'book' ? move.ply : last), 0);

  let interrupted = true;
  for (let ply = 1; ply < positions.length; ply++) {
    const before = positions[ply - 1]!;
    const after = positions[ply]!;
    const san = after.lastMove?.san;
    if (!san) break;
    const move = moves[ply - 1];

    const nag = move && NAGS[move.classification];
    units.push(withNumber(moveNumber(before.fen, interrupted), nag ? `${san} ${nag}` : san));

    const notes: string[] = [];
    const evaluation = evalTag(evals[ply], after.sideToMove);
    if (evaluation) notes.push(`[%eval ${evaluation}]`);
    if (ply === lastBook && review.opening) notes.push(`${review.opening.eco} ${review.opening.name}.`);
    const explanation = move && COMMENTED.includes(move.classification) ? explainPly(review, ply, options.coach) : undefined;
    if (explanation) notes.push(...explanation.paragraphs);
    if (notes.length) units.push(...comment(notes.join(' ')));

    // Nos erros, a melhor linha como variante, a partir da posição antes do lance.
    const better = explanation && move && BAD.includes(move.classification) ? evals[ply - 1]?.lines[0]?.moves : undefined;
    const line = better?.length ? variation(before.fen, better.slice(0, VARIANT_PLIES)) : [];
    units.push(...line);

    interrupted = notes.length > 0 || line.length > 0;
  }
  units.push(result);

  return `${headerText}\n\n${wrap(units)}\n`;
}

/** Nome do arquivo: Brancas-x-Pretas-2026.12.16.pgn, sem caracteres que o sistema recusa. */
export function pgnFileName(headers: Record<string, string>): string {
  const clean = (text: string | undefined, fallback: string) =>
    (text ?? fallback).replace(/[^\p{L}\p{N}_-]+/gu, '_').replace(/^_+|_+$/g, '') || fallback;
  const date = headers.Date && !headers.Date.includes('?') ? `-${headers.Date}` : '';
  return `${clean(headers.White, 'Brancas')}-x-${clean(headers.Black, 'Pretas')}${date}.pgn`;
}
