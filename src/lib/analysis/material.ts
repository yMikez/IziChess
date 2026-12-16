import { Chess, type Color, type PieceSymbol, type Square } from 'chess.js';

/** Valor das peças em peões. O rei não é capturável; vale 0 aqui. */
export const PIECE_VALUES: Record<PieceSymbol, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

/**
 * Material mínimo (em peões, líquido) que o lance precisa deixar para o
 * adversário ganhar para contar como sacrifício. 2 inclui sacrifício de
 * qualidade (torre por bispo/cavalo) e deixa de fora sacrifícios de peão.
 */
export const SACRIFICE_MIN = 2;

const opposite = (color: Color): Color => (color === 'w' ? 'b' : 'w');

function leastValuableAttacker(board: Chess, square: Square, color: Color): Square | undefined {
  let best: Square | undefined;
  let bestValue = Infinity;
  for (const from of board.attackers(square, color)) {
    const piece = board.get(from);
    if (!piece) continue;
    const value = piece.type === 'k' ? 100 : PIECE_VALUES[piece.type];
    if (value < bestValue) {
      best = from;
      bestValue = value;
    }
  }
  return best;
}

/**
 * Troca estática (SEE): quanto material quem captura primeiro ganha ao tomar
 * em `square` com a peça de `from`, supondo que os dois lados continuam
 * recapturando com a peça mais barata enquanto compensar (e podem parar).
 *
 * Ignora cravadas e táticas. É uma estimativa rápida de "essa peça está
 * pendurada?", não uma avaliação da posição. Quem decide se o lance é bom é o motor.
 */
export function staticExchange(fen: string, from: Square, square: Square): number {
  const board = new Chess(fen, { skipValidation: true });
  const target = board.get(square);
  let attacker = board.get(from);
  if (!target || !attacker) return 0;

  const gains: number[] = [PIECE_VALUES[target.type]];
  let attackerSquare: Square | undefined = from;
  let side = attacker.color;

  while (attackerSquare && attacker) {
    board.remove(attackerSquare);
    board.put(attacker, square);
    side = opposite(side);

    const next = leastValuableAttacker(board, square, side);
    if (!next) break;
    const nextPiece = board.get(next);
    if (!nextPiece) break;
    // O rei só recaptura se a casa não estiver mais defendida.
    if (nextPiece.type === 'k' && board.attackers(square, opposite(side)).length > 0) break;

    gains.push(PIECE_VALUES[attacker.type] - gains[gains.length - 1]!);
    attackerSquare = next;
    attacker = nextPiece;
  }

  // Cada lado pode desistir da troca quando ela deixa de compensar.
  for (let depth = gains.length - 1; depth > 0; depth--) {
    gains[depth - 1] = -Math.max(-gains[depth - 1]!, gains[depth]!);
  }
  return gains[0]! || 0; // normaliza -0
}

export interface Sacrifice {
  /** Material líquido (peões) que o adversário pode ganhar depois do lance. */
  material: number;
  /** Casa onde está a peça oferecida. */
  square: Square;
}

/** O que o lance faz com o material, visto sem motor. */
export interface MoveMaterial {
  /** Material que o lance OFERECE ao adversário (null se nada novo fica pendurado). */
  sacrifice: Sacrifice | null;
  /** O lance captura e a troca ganha pelo menos uma qualidade: tomar o que está solto. */
  isWinningCapture: boolean;
  /** A peça que se moveu estava pendurada antes: o lance a tira do perigo. */
  savesAttackedPiece: boolean;
}

/**
 * Maior ganho de material que `attacker` consegue tomando em `square`, pela
 * troca estática, sem olhar de quem é a vez. 0 se ninguém ataca ou se não compensa.
 */
export function exchangeGainOn(fen: string, square: Square, attacker: Color): number {
  const board = new Chess(fen, { skipValidation: true });
  const target = board.get(square);
  if (!target || target.color === attacker) return 0;
  const defended = board.attackers(square, target.color).length > 0;
  let best = 0;
  for (const from of board.attackers(square, attacker)) {
    // O rei não pode capturar uma peça defendida.
    if (board.get(from)?.type === 'k' && defended) continue;
    best = Math.max(best, staticExchange(fen, from, square));
  }
  return best;
}

/**
 * Analisa o material de um lance: sacrifício, captura que ganha material e
 * peça salva. Só conta como sacrifício o material que ESTE lance oferece: uma
 * peça que já estava pendurada antes (e continua) foi oferecida num lance
 * anterior. Lance que dá mate não é sacrifício.
 */
export function analyzeMoveMaterial(fenBefore: string, moveUci: string): MoveMaterial {
  const from = moveUci.slice(0, 2) as Square;
  const to = moveUci.slice(2, 4) as Square;
  const board = new Chess(fenBefore);
  const mover = board.turn();
  const opponent = opposite(mover);

  const savesAttackedPiece = exchangeGainOn(fenBefore, from, opponent) >= SACRIFICE_MIN;
  const move = board.move({ from, to, promotion: moveUci[4] });
  const isWinningCapture = move.captured !== undefined && staticExchange(fenBefore, from, to) >= SACRIFICE_MIN;
  if (board.isCheckmate()) return { sacrifice: null, isWinningCapture, savesAttackedPiece };

  const gained =
    (move.captured ? PIECE_VALUES[move.captured] : 0) + (move.promotion ? PIECE_VALUES[move.promotion] - 1 : 0);
  const fenAfter = board.fen();

  let sacrifice: Sacrifice | null = null;
  for (const reply of board.moves({ verbose: true })) {
    if (!reply.captured) continue;
    const gain = staticExchange(fenAfter, reply.from, reply.to);
    // Peça que não se moveu e já estava pendurada antes: não é oferta nova.
    if (reply.to !== to && exchangeGainOn(fenBefore, reply.to, opponent) >= gain) continue;
    // O que o lance capturou compensa parte do que ele oferece.
    const material = gain - gained;
    if (!sacrifice || material > sacrifice.material) sacrifice = { material, square: reply.to };
  }

  return {
    sacrifice: sacrifice && sacrifice.material >= SACRIFICE_MIN ? sacrifice : null,
    isWinningCapture,
    savesAttackedPiece,
  };
}

/** Atalho: só o sacrifício do lance (ou null). */
export function findSacrifice(fenBefore: string, moveUci: string): Sacrifice | null {
  return analyzeMoveMaterial(fenBefore, moveUci).sacrifice;
}
