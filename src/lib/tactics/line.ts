import { Chess, type Color, type PieceSymbol } from 'chess.js';
import { detectMoveMotifs, mateShape, moveContext, type Motif } from './motifs';
import { opposite, Position, valueOf } from './position';

export interface LineStep {
  uci: string;
  san: string;
  color: Color;
  captured?: PieceSymbol;
  promotion?: PieceSymbol;
  check: boolean;
  mate: boolean;
  /** Saldo de material de quem começa a linha depois deste lance, relativo ao início (peões). */
  balance: number;
}

export interface FoundMotif {
  motif: Motif;
  /** Índice em `steps` do lance que criou o motivo. */
  step: number;
}

export type MateShape = 'back-rank' | 'smothered' | null;

export interface LineAnalysis {
  /** Quem joga o primeiro lance da linha. */
  side: Color;
  steps: LineStep[];
  /** Material que `side` ganha até a linha acalmar (negativo se perde). */
  materialGain: number;
  /** Quantos lances de `steps` entram na conta do material (até a linha acalmar). */
  settled: number;
  /** `side` dá mate no fim da linha (em quantos lances seus). */
  mate?: { moves: number; shape: MateShape };
  /** `side` leva mate no fim da linha. */
  mated?: { moves: number };
  /** Motivos de `side` que a continuação confirma, na ordem em que aparecem. */
  motifs: FoundMotif[];
}

export interface LineOptions {
  /** Até onde olhar a linha (meios-lances). */
  maxPlies?: number;
  /**
   * O lance que levou à posição inicial. Retomar na mesma casa não é pegar peça
   * pendurada, a não ser que o adversário tenha capturado algo mais barato que
   * a peça que agora fica para trás.
   */
  previous?: { uci: string; captured?: PieceSymbol };
}

/** Retomada que só equilibra a troca que o adversário começou. */
function isEvenRecapture(previous: LineOptions['previous'], square: string, taken: PieceSymbol): boolean {
  if (!previous?.captured || previous.uci.slice(2, 4) !== square) return false;
  return valueOf({ type: previous.captured }) >= valueOf({ type: taken });
}

/** Até onde contar o material: depois de uma captura, xeque ou promoção, espera a resposta. */
function settledIndex(steps: LineStep[], maxPlies: number): number {
  let end = Math.min(steps.length, 8, maxPlies);
  while (end > 0 && end < steps.length && end < maxPlies) {
    const last = steps[end - 1]!;
    if (!last.captured && !last.promotion && !last.check) break;
    end++;
  }
  return end;
}

/**
 * Analisa uma linha de lances (uma variante do motor ou a solução de um
 * puzzle) do ponto de vista de quem joga primeiro: material ganho, mate e os
 * motivos táticos que funcionam.
 */
export function analyzeLine(fen: string, moves: string[], options: LineOptions = {}): LineAnalysis {
  const maxPlies = options.maxPlies ?? 12;
  const board = new Chess(fen);
  const side = board.turn();
  const startPosition = new Position(fen);
  const startBalance = startPosition.material(side) - startPosition.material(opposite(side));

  const steps: LineStep[] = [];
  const created: FoundMotif[] = [];

  for (const uci of moves.slice(0, maxPlies)) {
    const fenBefore = board.fen();
    let context;
    try {
      context = moveContext(fenBefore, uci);
    } catch {
      break; // lance ilegal: a linha acaba aqui
    }
    board.move(context.move);
    const { after, move } = context;
    steps.push({
      uci,
      san: move.san,
      color: move.color,
      captured: move.captured,
      promotion: move.promotion,
      check: board.inCheck(),
      mate: board.isCheckmate(),
      balance: after.material(side) - after.material(opposite(side)) - startBalance,
    });
    if (move.color === side) {
      for (const motif of detectMoveMotifs(context)) {
        // Peça pendurada é sobre a posição de partida: o que o adversário acabou de deixar
        // solto. Capturas no meio da combinação são consequência dela.
        if (motif.type === 'hanging-piece') {
          if (steps.length > 1 || isEvenRecapture(options.previous, move.to, motif.captured.type)) continue;
        }
        created.push({ motif, step: steps.length - 1 });
      }
    }
    if (board.isGameOver()) break;
  }

  const end = settledIndex(steps, maxPlies);
  const materialGain = end > 0 ? steps[end - 1]!.balance : 0;
  const last = steps.at(-1);
  const ownMoves = (color: Color) => steps.filter((step) => step.color === color).length;

  let mate: LineAnalysis['mate'];
  let mated: LineAnalysis['mated'];
  if (last?.mate) {
    if (last.color === side) mate = { moves: ownMoves(side), shape: mateShape(board.fen()) };
    else mated = { moves: ownMoves(opposite(side)) };
  }

  const analysis: LineAnalysis = { side, steps, materialGain, settled: end, mate, mated, motifs: [] };
  analysis.motifs = created.filter((found) => confirmed(analysis, found, end));
  return analysis;
}

/**
 * Acompanha uma peça pela linha a partir do lance `from` e diz se `side` a
 * captura nos próximos `ownMoves` lances seus (a peça pode fugir antes).
 */
function capturedLater(line: LineAnalysis, from: number, square: string, ownMoves: number): boolean {
  let current = square;
  let own = 0;
  for (const step of line.steps.slice(from + 1)) {
    const origin = step.uci.slice(0, 2);
    const target = step.uci.slice(2, 4);
    if (step.color === line.side) {
      if (step.captured && target === current) return true;
      if (++own >= ownMoves) return false;
    } else if (origin === current) {
      current = target; // a peça fugiu
    }
  }
  return false;
}

/**
 * A peça cravada é capturada na própria casa nos próximos três lances de
 * `side`, sem ter saído dela e sem o cravador ter sido tomado antes: a
 * cravada segurou a peça até ela cair.
 */
function pinnedPieceFalls(line: LineAnalysis, from: number, pinned: string, pinner: string): boolean {
  let own = 0;
  for (const step of line.steps.slice(from + 1)) {
    const origin = step.uci.slice(0, 2);
    const target = step.uci.slice(2, 4);
    if (step.color === line.side) {
      if (step.captured && target === pinned) return true;
      if (origin === pinner) pinner = target;
      if (++own >= 3) return false;
    } else if (origin === pinned || target === pinner) {
      return false; // a peça saiu, ou o cravador caiu
    }
  }
  return false;
}

/** A continuação mostra que o motivo funciona? */
function confirmed(line: LineAnalysis, { motif, step }: FoundMotif, end: number): boolean {
  const balanceBefore = step > 0 ? line.steps[step - 1]!.balance : 0;
  const settled = end > step ? line.steps[end - 1]!.balance : line.steps[step]!.balance;
  const gain = settled - balanceBefore;
  const mates = line.mate !== undefined;

  switch (motif.type) {
    case 'double-check':
      return true;
    case 'fork':
      // Um dos alvos (fora o rei) cai nos próximos dois lances, e a conta fecha.
      return (
        gain >= 2 &&
        motif.targets.some((target) => target.type !== 'k' && capturedLater(line, step, target.square, 2))
      );
    case 'pin':
      if (motif.stopsRecapture) return gain >= 2;
      return (gain >= 2 || mates) && pinnedPieceFalls(line, step, motif.pinned.square, motif.by.square);
    case 'skewer':
      return gain >= 2 && capturedLater(line, step, motif.behind.square, 2);
    case 'trapped-piece':
      return gain >= 2 && capturedLater(line, step, motif.piece.square, 3);
    case 'promotion':
      return gain >= 3 || mates;
    case 'double-attack':
      return gain >= 1 || mates;
    default:
      return gain >= 2 || mates;
  }
}

/**
 * Peças capturadas por cada lado até a linha acalmar, do ponto de vista de
 * `side`, com as trocas de mesmo valor canceladas (bispo por cavalo some da conta).
 */
export function captures(line: LineAnalysis): { won: PieceSymbol[]; lost: PieceSymbol[] } {
  const won: PieceSymbol[] = [];
  const lost: PieceSymbol[] = [];
  for (const step of line.steps.slice(0, line.settled)) {
    if (!step.captured) continue;
    (step.color === line.side ? won : lost).push(step.captured);
  }
  for (let i = won.length - 1; i >= 0; i--) {
    const same = lost.findIndex((piece) => valueOf({ type: piece }) === valueOf({ type: won[i]! }));
    if (same >= 0) {
      lost.splice(same, 1);
      won.splice(i, 1);
    }
  }
  return { won, lost };
}

/** Os tipos de motivo confirmados numa linha. */
export function motifTypes(line: LineAnalysis): Set<Motif['type']> {
  return new Set(line.motifs.map(({ motif }) => motif.type));
}
