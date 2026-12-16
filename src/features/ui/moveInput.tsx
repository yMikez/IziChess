import { Chess, type PieceSymbol, type Square } from 'chess.js';
import { useMemo, useState } from 'react';
import { toPtSan, type LinePosition } from '../../lib/chess/notation';

export type MoveTargetKind = 'move' | 'capture';

/** As casas para onde a peça em `from` pode ir (só se for a vez dela). */
export function legalTargets(fen: string, from: string): Map<string, MoveTargetKind> {
  const targets = new Map<string, MoveTargetKind>();
  try {
    for (const move of new Chess(fen).moves({ square: from as Square, verbose: true })) {
      targets.set(move.to, move.captured ? 'capture' : 'move');
    }
  } catch {
    // FEN inválida ou casa vazia: nenhuma casa.
  }
  return targets;
}

/** De quem é a vez na posição. */
export const turnOf = (fen: string): 'w' | 'b' => (fen.split(' ')[1] === 'b' ? 'b' : 'w');

/** Promoção automática para dama quando um peão chega na última fileira. */
export function withPromotion(fen: string, from: string, to: string): string {
  const piece = new Chess(fen).get(from as Square);
  return piece?.type === 'p' && (to[1] === '8' || to[1] === '1') ? `${from}${to}q` : `${from}${to}`;
}

/** Joga um lance livre (qualquer lado, se for a vez dele). null se for ilegal. */
export function playFree(fen: string, from: string, to: string): LinePosition | null {
  const uci = withPromotion(fen, from, to);
  try {
    const board = new Chess(fen);
    const move = board.move({ from, to, promotion: (uci[4] as PieceSymbol | undefined) ?? undefined });
    return { fen: board.fen(), uci, san: toPtSan(move.san) };
  } catch {
    return null;
  }
}

interface MoveInputOptions {
  /** A posição no tabuleiro. */
  fen: string;
  /** Quem pode mexer agora: uma cor, ou null (tabuleiro parado). */
  color: 'w' | 'b' | null;
  /** Tenta o lance; true se ele foi aceito (a peça fica onde caiu). */
  onMove: (from: string, to: string) => boolean;
}

/**
 * Lances por clique ou arrasto, com as casas possíveis marcadas: escolher uma
 * peça (ou começar a arrastar) mostra para onde ela pode ir.
 */
export function useMoveInput({ fen, color, onMove }: MoveInputOptions) {
  const [selected, setSelected] = useState<string | null>(null);
  const [dragFrom, setDragFrom] = useState<string | null>(null);
  // Posição nova: a peça escolhida antes não vale mais.
  const [seenFen, setSeenFen] = useState(fen);
  if (seenFen !== fen) {
    setSeenFen(fen);
    setSelected(null);
    setDragFrom(null);
  }

  const from = color ? (dragFrom ?? selected) : null;
  const targets = useMemo(() => (from ? legalTargets(fen, from) : new Map<string, MoveTargetKind>()), [fen, from]);
  const own = (pieceType: string) => color !== null && pieceType[0] === color;
  const move = (source: string, target: string) => {
    setSelected(null);
    setDragFrom(null);
    return onMove(source, target);
  };

  const options = {
    allowDragging: color !== null,
    canDragPiece: ({ piece }: { piece: { pieceType: string } }) => own(piece.pieceType),
    onPieceDrag: ({ square }: { square: string | null }) => {
      if (square) setDragFrom(square);
    },
    onPieceDrop: ({ sourceSquare, targetSquare }: { sourceSquare: string; targetSquare: string | null }) => {
      setDragFrom(null);
      return targetSquare && targetSquare !== sourceSquare ? move(sourceSquare, targetSquare) : false;
    },
    onSquareClick: ({ piece, square }: { piece: { pieceType: string } | null; square: string }) => {
      if (!color) return;
      if (selected && targets.has(square)) {
        move(selected, square);
        return;
      }
      if (piece && own(piece.pieceType)) {
        setSelected(square === selected ? null : square);
        return;
      }
      setSelected(null);
    },
  };

  return { selected: color ? selected : null, targets, options };
}

/** A marca de uma casa possível: bolinha na casa vazia, anel em volta da peça que pode ser capturada. */
export function MoveTargetMark({ kind }: { kind: MoveTargetKind | undefined }) {
  if (!kind) return null;
  return kind === 'capture' ? (
    <span aria-hidden className="pointer-events-none absolute inset-[4%] z-10 rounded-full border-[5px] border-(--board-target)" />
  ) : (
    <span
      aria-hidden
      className="pointer-events-none absolute top-1/2 left-1/2 z-10 size-[28%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-(--board-target)"
    />
  );
}
