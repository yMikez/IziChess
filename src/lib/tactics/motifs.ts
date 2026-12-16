import { Chess, type Color, type Move, type PieceSymbol, type Square } from 'chess.js';
import { exchangeGainOn, staticExchange } from '../analysis/material';
import {
  coords,
  isSlider,
  opposite,
  Position,
  slideDirections,
  squareAt,
  valueOf,
  type Direction,
  type Piece,
} from './position';

/** Uma peça citada num motivo (para o texto: "o cavalo de f6"). */
export interface PieceRef {
  type: PieceSymbol;
  color: Color;
  square: Square;
}

export type Motif =
  /** A peça que se moveu ataca duas ou mais peças valiosas de uma vez. */
  | { type: 'fork'; by: PieceRef; targets: PieceRef[] }
  /**
   * Uma peça não pode sair da frente sem expor outra mais valiosa (ou o rei).
   * `stopsRecapture`: o lance captura algo que só a peça cravada defendia.
   */
  | { type: 'pin'; by: PieceRef; pinned: PieceRef; behind: PieceRef; absolute: boolean; stopsRecapture?: boolean }
  /** Ataque a uma peça valiosa que, ao sair, deixa outra atrás para ser capturada. */
  | { type: 'skewer'; by: PieceRef; front: PieceRef; behind: PieceRef }
  /** A peça que se moveu abre a linha de outra, que passa a atacar. */
  | { type: 'discovered-attack'; moved: PieceRef; by: PieceRef; target: PieceRef; check: boolean }
  | { type: 'double-check'; checkers: PieceRef[] }
  /** Captura de uma peça sem defesa (ou tomada por uma peça mais barata, `defended`). */
  | { type: 'hanging-piece'; captured: PieceRef; defended: boolean }
  /** A peça que se moveu ameaça ganhar material em dois lugares (alvos menores que um garfo, como peões). */
  | { type: 'double-attack'; by: PieceRef; targets: PieceRef[]; mateThreat: boolean }
  /** Peça atacada que não tem para onde fugir. */
  | { type: 'trapped-piece'; piece: PieceRef }
  /** Depois do lance, se fosse jogar de novo, daria mate. */
  | { type: 'mate-threat'; move: string }
  | { type: 'promotion'; square: Square; to: PieceSymbol };

export type MotifType = Motif['type'];

const ref = (piece: Piece): PieceRef => ({ type: piece.type, color: piece.color, square: piece.square });

/** Um lance analisado: posição antes, depois, e o lance em si (formato do chess.js). */
export interface MoveContext {
  before: Position;
  after: Position;
  move: Move;
  side: Color;
}

export function moveContext(fen: string, uci: string): MoveContext {
  const before = new Position(fen);
  const chess = new Chess(fen);
  const move = chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
  return { before, after: new Position(chess.fen()), move, side: move.color };
}

/** Garfo: a peça que se moveu ataca 2+ alvos (rei, peça mais valiosa ou peça sem defesa). */
export function detectFork({ after, move }: MoveContext): Motif | null {
  const piece = after.at(move.to);
  if (!piece || piece.type === 'k' || move.san.endsWith('#')) return null;
  const targets = after.targetsOf(move.to).filter((target) => {
    if (target.type === 'k') return true;
    if (valueOf(target) > valueOf(piece)) return true;
    return valueOf(target) >= 3 && !after.isDefended(target);
  });
  if (targets.length < 2) return null;
  return { type: 'fork', by: ref(piece), targets: targets.map(ref) };
}

interface PinLike {
  by: Piece;
  first: Piece;
  second: Piece;
  direction: Direction;
}

/** Pares (primeira, segunda) de peças inimigas na linha de cada peça deslizante de `side`. */
function lineups(position: Position, side: Color, only?: Square): PinLike[] {
  const result: PinLike[] = [];
  for (const slider of position.pieces(side)) {
    if (!isSlider(slider.type) || (only && slider.square !== only)) continue;
    for (const direction of slideDirections(slider.type)) {
      const [first, second] = position.ray(slider.square, direction);
      if (first && second && first.color !== side && second.color !== side) {
        result.push({ by: slider, first, second, direction });
      }
    }
  }
  return result;
}

function isPin(position: Position, { by, first, second }: PinLike): boolean {
  if (first.type === 'k' || first.type === 'p') return false;
  if (second.type === 'k') return true;
  // Cravada relativa: a peça de trás vale mais que a da frente, e perdê-la custa caro.
  return valueOf(second) > valueOf(first) && (valueOf(second) > valueOf(by) || !position.isDefended(second));
}

const pinKey = ({ by, first, second }: PinLike) => `${by.square}${first.square}${second.square}`;

const toPinMotif = ({ by, first, second }: PinLike): Extract<Motif, { type: 'pin' }> => ({
  type: 'pin',
  by: ref(by),
  pinned: ref(first),
  behind: ref(second),
  absolute: second.type === 'k',
});

/**
 * Cravadas que o lance usa: as que ele cria, e as que já existiam e que ele
 * explora atacando a peça cravada com uma peça mais barata (ela não pode fugir).
 */
export function detectPins({ before, after, move, side }: MoveContext): Motif[] {
  if (move.san.endsWith('#')) return [];
  const existing = new Set(lineups(before, side).filter((lineup) => isPin(before, lineup)).map(pinKey));
  const moved = after.at(move.to);
  const attacked = new Set(moved ? after.attacksFrom(move.to) : []);
  return lineups(after, side)
    .filter((lineup) => {
      if (!isPin(after, lineup)) return false;
      if (!existing.has(pinKey(lineup))) return true;
      const { first } = lineup;
      return (
        moved !== undefined &&
        moved.square !== lineup.by.square &&
        attacked.has(first.square) &&
        (valueOf(moved) < valueOf(first) || !after.isDefended(first))
      );
    })
    .map(toPinMotif);
}

/**
 * Captura de uma peça cujos defensores estão cravados no rei: ninguém pode
 * retomar. Devolve a cravada que segura o defensor.
 */
export function detectPinnedDefender({ after, move, side }: MoveContext): Motif | null {
  if (!move.captured || after.inCheck()) return null;
  const opponent = opposite(side);
  const defenders = after.attackers(move.to, opponent);
  if (defenders.length === 0) return null;
  const canRecapture = after.chess.moves({ verbose: true }).some((reply) => reply.to === move.to);
  if (canRecapture) return null;
  const pin = lineups(after, side).find(
    ({ first, second }) => defenders.includes(first.square) && first.type !== 'k' && second.type === 'k',
  );
  return pin ? { ...toPinMotif(pin), stopsRecapture: true } : null;
}

/** A peça está cravada no próprio rei? */
function isAbsolutelyPinned(position: Position, piece: Piece): boolean {
  return lineups(position, opposite(piece.color)).some(
    ({ first, second }) => first.square === piece.square && second.type === 'k',
  );
}

/** Espeto: a peça que se moveu ataca uma peça valiosa (ou o rei) com outra atrás. */
export function detectSkewers({ after, move, side }: MoveContext): Motif[] {
  return lineups(after, side, move.to)
    .filter(({ first, second }) => {
      if (second.type === 'k' || valueOf(second) < 3) return false;
      return first.type === 'k' || valueOf(first) > valueOf(second);
    })
    .map(({ by, first, second }) => ({ type: 'skewer' as const, by: ref(by), front: ref(first), behind: ref(second) }));
}

/** Direção (unitária) de `from` para `to`, se estiverem na mesma linha, coluna ou diagonal. */
function directionBetween(from: Square, to: Square): Direction | null {
  const [f1, r1] = coords(from);
  const [f2, r2] = coords(to);
  const df = Math.sign(f2 - f1);
  const dr = Math.sign(r2 - r1);
  if (df === 0 && dr === 0) return null;
  if (f1 !== f2 && r1 !== r2 && Math.abs(f2 - f1) !== Math.abs(r2 - r1)) return null;
  return [df, dr];
}

/** Ataque descoberto: a peça sai da frente e uma peça deslizante passa a atacar. */
export function detectDiscoveredAttacks({ before, after, move, side }: MoveContext): Motif[] {
  const motifs: Motif[] = [];
  const moved = after.at(move.to);
  if (!moved) return motifs;
  for (const slider of before.pieces(side)) {
    if (!isSlider(slider.type) || slider.square === move.from) continue;
    const direction = directionBetween(slider.square, move.from);
    if (!direction || !slideDirections(slider.type).some(([df, dr]) => df === direction[0] && dr === direction[1])) continue;
    // A peça que se moveu era a primeira na linha da deslizante.
    if (before.ray(slider.square, direction)[0]?.square !== move.from) continue;
    const target = after.ray(slider.square, direction)[0];
    if (!target || target.color === side) continue;
    const check = target.type === 'k';
    const valuable = valueOf(target) >= 3 && (valueOf(target) > valueOf(slider) || !after.isDefended(target));
    if (check || valuable) {
      motifs.push({ type: 'discovered-attack', moved: ref(moved), by: ref(slider), target: ref(target), check });
    }
  }
  return motifs;
}

export function detectDoubleCheck({ after }: MoveContext): Motif | null {
  const checkers = after.checkers();
  if (checkers.length < 2) return null;
  return { type: 'double-check', checkers: checkers.map((square) => ref(after.at(square)!)) };
}

/**
 * Captura de peça pendurada: sem nenhuma defesa, ou tomada por uma peça mais
 * barata (a troca não compensa para o dono). Peças a partir de um cavalo.
 */
export function detectHangingCapture({ before, move }: MoveContext): Motif | null {
  if (!move.captured || move.flags.includes('e')) return null;
  const captured = before.at(move.to);
  const attacker = before.at(move.from);
  if (!captured || !attacker || valueOf(captured) < 3) return null;
  const undefended = !before.isDefended(captured);
  const cheaper = attacker.type !== 'k' && valueOf(attacker) < valueOf(captured);
  if (!undefended && !cheaper) return null;
  if (staticExchange(before.fen, move.from, move.to) < 2) return null;
  return { type: 'hanging-piece', captured: ref(captured), defended: !undefended };
}

/**
 * Peça presa: depois do lance, uma peça do adversário está atacada (perde
 * material se ficar) e todas as fugas também perdem material. Só vale para
 * peças que não estavam assim antes do lance.
 */
export function detectTrappedPieces({ before, after, side }: MoveContext): Motif[] {
  const opponent = opposite(side);
  if (after.turn !== opponent || after.inCheck()) return [];
  const motifs: Motif[] = [];
  for (const piece of after.pieces(opponent)) {
    if (piece.type === 'k' || piece.type === 'p') continue;
    if (exchangeGainOn(after.fen, piece.square, side) < 2) continue;
    if (isAbsolutelyPinned(after, piece)) continue;
    if (exchangeGainOn(before.fen, piece.square, side) >= 2) continue;
    const escapes = after.chess.moves({ square: piece.square, verbose: true });
    const safe = escapes.some((escape) => {
      // Fugir capturando algo que valha a peça também resolve.
      if (escape.captured && valueOf({ type: escape.captured }) >= valueOf(piece)) return true;
      const next = new Chess(after.fen);
      next.move(escape);
      return exchangeGainOn(next.fen(), escape.to, side) < 2;
    });
    if (!safe) motifs.push({ type: 'trapped-piece', piece: ref(piece) });
  }
  return motifs;
}

/** FEN com a vez passada para o outro lado (lance nulo), sem en passant. */
function passTurn(fen: string): string {
  const fields = fen.split(' ');
  fields[1] = fields[1] === 'w' ? 'b' : 'w';
  fields[3] = '-';
  return fields.join(' ');
}

/** Ameaça de mate: se quem jogou pudesse jogar de novo, daria mate em um. */
export function detectMateThreat({ after, side }: MoveContext): Motif | null {
  if (after.inCheck()) return null;
  let board: Chess;
  try {
    board = new Chess(passTurn(after.fen), { skipValidation: true });
  } catch {
    return null;
  }
  if (board.turn() !== side) return null;
  for (const candidate of board.moves({ verbose: true })) {
    board.move(candidate);
    const mate = board.isCheckmate();
    board.undo();
    if (mate) return { type: 'mate-threat', move: candidate.lan };
  }
  return null;
}

/**
 * Ataque duplo: a peça que se moveu passa a ameaçar ganhar material em dois
 * lugares (ou ganhar material e dar mate). Mais fraco que um garfo: vale
 * para peões. Só conta se não for também um garfo.
 */
export function detectDoubleAttack(context: MoveContext, fork: Motif | null, mateThreat: Motif | null): Motif | null {
  const { after, move } = context;
  const piece = after.at(move.to);
  if (fork || !piece || piece.type === 'k' || after.inCheck()) return null;
  const targets = after
    .targetsOf(move.to)
    .filter((target) => target.type !== 'k' && staticExchange(after.fen, move.to, target.square) >= 1);
  if (targets.length + (mateThreat ? 1 : 0) < 2) return null;
  return { type: 'double-attack', by: ref(piece), targets: targets.map(ref), mateThreat: mateThreat !== null };
}

export function detectPromotion({ move }: MoveContext): Motif | null {
  return move.promotion ? { type: 'promotion', square: move.to, to: move.promotion } : null;
}

/** Todos os motivos que o lance cria, sem olhar o que vem depois. */
export function detectMoveMotifs(context: MoveContext): Motif[] {
  const fork = detectFork(context);
  const mateThreat = detectMateThreat(context);
  return [
    fork,
    ...detectPins(context),
    detectPinnedDefender(context),
    ...detectSkewers(context),
    ...detectDiscoveredAttacks(context),
    detectDoubleCheck(context),
    detectHangingCapture(context),
    ...detectTrappedPieces(context),
    mateThreat,
    detectDoubleAttack(context, fork, mateThreat),
    detectPromotion(context),
  ].filter((motif): motif is Motif => motif !== null);
}

/** Padrão do mate numa posição de xeque-mate (vez de quem levou o mate). */
export function mateShape(fenMated: string): 'back-rank' | 'smothered' | null {
  const position = new Position(fenMated);
  const mated = position.turn;
  const king = position.king(mated);
  const checkers = position.checkers();
  if (!king || checkers.length === 0) return null;
  const [kFile, kRank] = coords(king.square);
  const neighbours: Array<Square | null> = [];
  for (let df = -1; df <= 1; df++) {
    for (let dr = -1; dr <= 1; dr++) if (df || dr) neighbours.push(squareAt(kFile + df, kRank + dr));
  }

  const checker = position.at(checkers[0]!)!;
  if (checkers.length === 1 && checker.type === 'n') {
    const smothered = neighbours.every((square) => !square || position.at(square)?.color === mated);
    if (smothered) return 'smothered';
  }

  const backRank = mated === 'w' ? 0 : 7;
  const forward = mated === 'w' ? 1 : -1;
  if (kRank === backRank && (checker.type === 'r' || checker.type === 'q') && coords(checker.square)[1] === backRank) {
    // Preso pelas próprias peças na fileira da frente (que o atacante nem precisa cobrir).
    const front = [-1, 0, 1].map((df) => squareAt(kFile + df, kRank + forward)).filter((s): s is Square => s !== null);
    const blocked = front.every(
      (square) => position.at(square)?.color === mated && position.attackers(square, opposite(mated)).length === 0,
    );
    if (blocked) return 'back-rank';
  }
  return null;
}
