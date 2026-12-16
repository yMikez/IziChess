import { Chess, type Color, type PieceSymbol, type Square } from 'chess.js';
import { PIECE_VALUES } from '../analysis/material';

export interface Piece {
  type: PieceSymbol;
  color: Color;
  square: Square;
}

export type Direction = readonly [df: number, dr: number];

const FILES = 'abcdefgh';

export const ROOK_DIRECTIONS: readonly Direction[] = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];
export const BISHOP_DIRECTIONS: readonly Direction[] = [
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
];
const QUEEN_DIRECTIONS = [...ROOK_DIRECTIONS, ...BISHOP_DIRECTIONS];
const KNIGHT_JUMPS: readonly Direction[] = [
  [1, 2],
  [2, 1],
  [2, -1],
  [1, -2],
  [-1, -2],
  [-2, -1],
  [-2, 1],
  [-1, 2],
];

export const opposite = (color: Color): Color => (color === 'w' ? 'b' : 'w');
export const valueOf = (piece: { type: PieceSymbol }) => PIECE_VALUES[piece.type];
export const isSlider = (type: PieceSymbol) => type === 'b' || type === 'r' || type === 'q';

/** Coluna (0 = a) e fileira (0 = 1) de uma casa. */
export function coords(square: Square): [file: number, rank: number] {
  return [FILES.indexOf(square[0]!), Number(square[1]) - 1];
}

export function squareAt(file: number, rank: number): Square | null {
  if (file < 0 || file > 7 || rank < 0 || rank > 7) return null;
  return `${FILES[file]}${rank + 1}` as Square;
}

/** Direções em que uma peça desliza. */
export function slideDirections(type: PieceSymbol): readonly Direction[] {
  if (type === 'r') return ROOK_DIRECTIONS;
  if (type === 'b') return BISHOP_DIRECTIONS;
  if (type === 'q') return QUEEN_DIRECTIONS;
  return [];
}

/**
 * Uma posição para análise tática: o tabuleiro do chess.js (regras, lances
 * legais) mais a geometria de que os detectores precisam (quem ataca o quê,
 * o que há numa linha).
 */
export class Position {
  readonly chess: Chess;
  private readonly bySquare = new Map<Square, Piece>();

  constructor(fen: string) {
    this.chess = new Chess(fen, { skipValidation: true });
    for (const row of this.chess.board()) {
      for (const cell of row) {
        if (cell) this.bySquare.set(cell.square, { type: cell.type, color: cell.color, square: cell.square });
      }
    }
  }

  get fen(): string {
    return this.chess.fen();
  }

  get turn(): Color {
    return this.chess.turn();
  }

  at(square: Square): Piece | undefined {
    return this.bySquare.get(square);
  }

  pieces(color?: Color): Piece[] {
    const all = [...this.bySquare.values()];
    return color ? all.filter((piece) => piece.color === color) : all;
  }

  king(color: Color): Piece | undefined {
    return this.pieces(color).find((piece) => piece.type === 'k');
  }

  /** Peças encontradas andando de `from` numa direção, na ordem, até a borda. */
  ray(from: Square, [df, dr]: Direction): Piece[] {
    const found: Piece[] = [];
    let [file, rank] = coords(from);
    for (;;) {
      file += df;
      rank += dr;
      const square = squareAt(file, rank);
      if (!square) return found;
      const piece = this.bySquare.get(square);
      if (piece) found.push(piece);
    }
  }

  /** Casas que a peça em `from` ataca (sem olhar cravadas nem legalidade). */
  attacksFrom(from: Square): Square[] {
    const piece = this.bySquare.get(from);
    if (!piece) return [];
    const [file, rank] = coords(from);
    const squares: Square[] = [];
    const add = (f: number, r: number) => {
      const square = squareAt(f, r);
      if (square) squares.push(square);
    };

    switch (piece.type) {
      case 'p': {
        const forward = piece.color === 'w' ? 1 : -1;
        add(file - 1, rank + forward);
        add(file + 1, rank + forward);
        break;
      }
      case 'n':
        for (const [df, dr] of KNIGHT_JUMPS) add(file + df, rank + dr);
        break;
      case 'k':
        for (const [df, dr] of QUEEN_DIRECTIONS) add(file + df, rank + dr);
        break;
      default:
        for (const [df, dr] of slideDirections(piece.type)) {
          let f = file + df;
          let r = rank + dr;
          for (let square = squareAt(f, r); square; square = squareAt((f += df), (r += dr))) {
            squares.push(square);
            if (this.bySquare.has(square)) break;
          }
        }
    }
    return squares;
  }

  /** Peças inimigas que a peça em `from` ataca. */
  targetsOf(from: Square): Piece[] {
    const piece = this.bySquare.get(from);
    if (!piece) return [];
    return this.attacksFrom(from)
      .map((square) => this.bySquare.get(square))
      .filter((target): target is Piece => target !== undefined && target.color !== piece.color);
  }

  /** Casas das peças de `color` que atacam `square`. */
  attackers(square: Square, color: Color): Square[] {
    return this.chess.attackers(square, color);
  }

  /** A peça está defendida por alguém da própria cor? */
  isDefended(piece: Piece): boolean {
    return this.attackers(piece.square, piece.color).length > 0;
  }

  /** Soma do material de uma cor (rei vale 0). */
  material(color: Color): number {
    return this.pieces(color).reduce((sum, piece) => sum + valueOf(piece), 0);
  }

  inCheck(): boolean {
    return this.chess.inCheck();
  }

  /** Quem dá xeque no rei de quem joga. */
  checkers(): Square[] {
    const king = this.king(this.turn);
    return king ? this.attackers(king.square, opposite(this.turn)) : [];
  }
}
