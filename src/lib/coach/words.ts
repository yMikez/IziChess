import type { PieceSymbol, Square } from 'chess.js';

/** Nome, gênero e plural de cada peça em português. */
const PIECES: Record<PieceSymbol, { name: string; plural: string; feminine: boolean }> = {
  p: { name: 'peão', plural: 'peões', feminine: false },
  n: { name: 'cavalo', plural: 'cavalos', feminine: false },
  b: { name: 'bispo', plural: 'bispos', feminine: false },
  r: { name: 'torre', plural: 'torres', feminine: true },
  q: { name: 'dama', plural: 'damas', feminine: true },
  k: { name: 'rei', plural: 'reis', feminine: false },
};

export const pieceName = (type: PieceSymbol) => PIECES[type].name;
export const isFeminine = (type: PieceSymbol) => PIECES[type].feminine;

/** "o cavalo", "a torre". */
export function withArticle(type: PieceSymbol): string {
  return `${isFeminine(type) ? 'a' : 'o'} ${pieceName(type)}`;
}

/** "seu cavalo", "sua torre". */
export function possessive(type: PieceSymbol): string {
  return `${isFeminine(type) ? 'sua' : 'seu'} ${pieceName(type)}`;
}

/** "o cavalo de f6", "a torre de a1"; a dama e o rei dispensam a casa. */
export function pieceAt(type: PieceSymbol, square: Square, options: { own?: boolean } = {}): string {
  const base = options.own ? possessive(type) : withArticle(type);
  return type === 'q' || type === 'k' ? base : `${base} de ${square}`;
}

/**
 * "a torre e um peão", "dois cavalos": descreve uma lista de peças perdidas ou
 * ganhas. Com `indefinite`, "uma torre", "um bispo" (para "por uma torre").
 */
export function describePieces(types: PieceSymbol[], options: { indefinite?: boolean } = {}): string {
  const counts = new Map<PieceSymbol, number>();
  for (const type of types) counts.set(type, (counts.get(type) ?? 0) + 1);
  const order: PieceSymbol[] = ['q', 'r', 'b', 'n', 'p'];
  const parts = order
    .filter((type) => counts.has(type))
    .map((type) => {
      const count = counts.get(type)!;
      if (count === 1) {
        if (type === 'p' || options.indefinite) return `${isFeminine(type) ? 'uma' : 'um'} ${pieceName(type)}`;
        return withArticle(type);
      }
      const number = count === 2 ? (isFeminine(type) ? 'duas' : 'dois') : String(count);
      return `${number} ${PIECES[type].plural}`;
    });
  return joinList(parts);
}

const MINOR: PieceSymbol[] = ['b', 'n'];

/**
 * O saldo de uma troca: "a dama", "a qualidade (torre por bispo)", "a dama por
 * uma torre". `main` é o que se ganha (ou perde); `back`, o que vem em troca.
 */
export function describeTrade(main: PieceSymbol[], back: PieceSymbol[]): string {
  if (back.length === 0) return describePieces(main);
  if (main.length === 1 && main[0] === 'r' && back.length === 1 && MINOR.includes(back[0]!)) {
    return `a qualidade (torre por ${pieceName(back[0]!)})`;
  }
  return `${describePieces(main)} por ${describePieces(back, { indefinite: true })}`;
}

/** "a, b e c". */
export function joinList(parts: string[]): string {
  if (parts.length <= 1) return parts[0] ?? '';
  return `${parts.slice(0, -1).join(', ')} e ${parts.at(-1)}`;
}

/** "mate em 1", "mate em 3 lances". */
export function mateIn(moves: number): string {
  return moves === 1 ? 'mate no próximo lance' : `mate em ${moves} lances`;
}

/**
 * Escolhe uma variação de frase de forma estável (a mesma para o mesmo lance),
 * para o coach não repetir sempre as mesmas palavras.
 */
export function pick<T>(options: readonly T[], seed: number): T {
  return options[Math.abs(seed) % options.length]!;
}
