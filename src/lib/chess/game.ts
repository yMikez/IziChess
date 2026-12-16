import { Chess } from 'chess.js';
import type { Color } from '../eval/score';

export interface GamePosition {
  /** 0 = posição inicial; N = depois do N-ésimo meio-lance. */
  ply: number;
  fen: string;
  sideToMove: Color;
  /** Lance que levou a esta posição (ausente na posição inicial). */
  lastMove?: { san: string; uci: string };
  /** Mate, afogamento ou empate por regra: não há o que o motor calcular. */
  isTerminal: boolean;
}

export interface ParsedGame {
  headers: Record<string, string>;
  positions: GamePosition[];
}

/** Lê um PGN e devolve todas as posições da partida, da inicial à final. */
export function parsePgn(pgn: string): ParsedGame {
  const loader = new Chess();
  try {
    loader.loadPgn(pgn);
  } catch (error) {
    throw new Error(`PGN inválido: ${(error as Error).message}`);
  }

  const moves = loader.history({ verbose: true });
  const startFen = moves[0]?.before ?? loader.fen();
  const board = new Chess(startFen);

  const positions: GamePosition[] = [positionOf(board, 0)];
  moves.forEach((move, index) => {
    board.move(move.san);
    positions.push(positionOf(board, index + 1, { san: move.san, uci: move.lan }));
  });

  return { headers: loader.getHeaders(), positions };
}

function positionOf(board: Chess, ply: number, lastMove?: GamePosition['lastMove']): GamePosition {
  return {
    ply,
    fen: board.fen(),
    sideToMove: board.turn(),
    lastMove,
    isTerminal: board.isGameOver(),
  };
}
