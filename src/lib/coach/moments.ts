import { combineAccuracy, volatilityWeights } from '../analysis/accuracy';
import { forColor } from '../analysis/review';
import type { Classification, GameReview, MoveReview } from '../analysis/types';
import type { GamePosition } from '../chess/game';
import { toPtSan } from '../chess/notation';
import type { Color } from '../eval/score';

export type GamePhase = 'opening' | 'middlegame' | 'endgame';

export const PHASE_LABELS: Record<GamePhase, string> = {
  opening: 'Abertura',
  middlegame: 'Meio-jogo',
  endgame: 'Final',
};

/** Onde cada fase começa (índice em `positions`); ausente se a partida não chegou lá. */
export interface PhaseBounds {
  middlegame?: number;
  endgame?: number;
}

/** Damas, torres, bispos e cavalos dos dois lados, contados no FEN. */
function majorsAndMinors(board: string): number {
  return board.replace(/[^qrbnQRBN]/g, '').length;
}

/** Algum lado já tirou peças da primeira fileira (menos de 4 lá)? */
function backRankSparse(board: string): boolean {
  const ranks = board.split('/');
  const count = (rank: string, pieces: RegExp) => rank.replace(pieces, '').length;
  return count(ranks[7] ?? '', /[^PNBRQK]/g) < 4 || count(ranks[0] ?? '', /[^pnbrqk]/g) < 4;
}

/** Depois deste meio-lance a abertura acabou de qualquer jeito (lance 16). */
const OPENING_LIMIT = 30;

/**
 * Divide a partida em abertura, meio-jogo e final, com a regra do Lichess
 * simplificada: o meio-jogo começa quando saem peças (sobram 10 ou menos
 * peças maiores e menores), quando um lado esvazia a primeira fileira ou no
 * lance 16; nunca antes do fim da teoria. O final começa com 6 ou menos.
 */
export function gamePhases(positions: GamePosition[], lastBookPly = 0): PhaseBounds {
  const bounds: PhaseBounds = {};
  for (const position of positions) {
    const board = position.fen.split(' ')[0]!;
    const pieces = majorsAndMinors(board);
    if (bounds.middlegame === undefined) {
      const opened = pieces <= 10 || backRankSparse(board) || position.ply >= OPENING_LIMIT;
      if (opened && position.ply >= lastBookPly) bounds.middlegame = position.ply;
    }
    if (bounds.middlegame !== undefined && pieces <= 6) {
      bounds.endgame = position.ply;
      break;
    }
  }
  return bounds;
}

/** Fase de um lance: a da posição em que ele foi jogado. */
export function phaseOfMove(ply: number, bounds: PhaseBounds): GamePhase {
  const before = ply - 1;
  if (bounds.endgame !== undefined && before >= bounds.endgame) return 'endgame';
  if (bounds.middlegame !== undefined && before >= bounds.middlegame) return 'middlegame';
  return 'opening';
}

export type PhaseAccuracy = Record<GamePhase, { w?: number; b?: number }>;

/** Precisão de cada jogador em cada fase, com os mesmos pesos da precisão geral. */
export function phaseAccuracy(review: GameReview, bounds: PhaseBounds): PhaseAccuracy | undefined {
  const moves = completeMoves(review);
  if (!moves) return undefined;
  const weights = volatilityWeights(
    moves.length,
    review.evals.map((evaluation) => evaluation!.whiteWin),
  );
  if (!weights) return undefined;

  const result: PhaseAccuracy = { opening: {}, middlegame: {}, endgame: {} };
  for (const phase of Object.keys(result) as GamePhase[]) {
    for (const color of ['w', 'b'] as const) {
      const items = moves
        .map((move, index) => ({ ...move, weight: weights[index]! }))
        .filter((move) => move.color === color && phaseOfMove(move.ply, bounds) === phase);
      const accuracy = combineAccuracy(items);
      if (accuracy !== undefined) result[phase][color] = accuracy;
    }
  }
  return result;
}

export interface KeyMoment {
  ply: number;
  color: Color;
  san: string;
  classification: Classification;
  /**
   * Em pontos de chance de vitória: o que o erro custou ou, num lance
   * brilhante ou único, quanto pior era a segunda opção.
   */
  impact: number;
  /** Chance de vitória das brancas antes e depois do lance. */
  whiteBefore: number;
  whiteAfter: number;
}

const TURNING: Classification[] = ['brilliant', 'great', 'blunder', 'mistake', 'miss'];
const BAD: Classification[] = ['blunder', 'mistake', 'miss', 'inaccuracy'];

function impactOf(move: MoveReview): number {
  return BAD.includes(move.classification) ? move.loss : (move.secondBestGap ?? 0);
}

/**
 * Prioridade na história da partida: erros graves primeiro (são as lições),
 * depois erros e chances perdidas, lances brilhantes e lances únicos. Dentro
 * de cada grupo, o de maior impacto.
 */
function rankOf(move: MoveReview): number {
  const impact = impactOf(move);
  switch (move.classification) {
    case 'blunder':
      return 300 + impact;
    case 'mistake':
    case 'miss':
      return 200 + impact;
    case 'brilliant':
      return 150 + Math.min(impact, 30);
    case 'great':
      return 100 + Math.min(impact, 30);
    default:
      return impact;
  }
}

/** Entra na lista: erros que custaram 8 pontos ou mais, e todo lance brilhante ou único. */
function qualifies(move: MoveReview): boolean {
  if (BAD.includes(move.classification)) return move.loss >= 8;
  return move.classification === 'brilliant' || move.classification === 'great';
}

/**
 * Os 3 a 5 lances que decidiram a partida, em ordem de jogo. Imprecisões só
 * entram numa partida limpa, quando faltam lances mais fortes.
 */
export function keyMoments(review: GameReview, max = 5): KeyMoment[] {
  const moves = completeMoves(review);
  if (!moves) return [];
  const candidates = moves.filter(qualifies);
  const strong = candidates.filter((move) => TURNING.includes(move.classification));
  const pool = strong.length >= 3 ? strong : candidates;

  return pool
    .map((move) => ({ move, rank: rankOf(move) }))
    .sort((a, b) => b.rank - a.rank || a.move.ply - b.move.ply)
    .slice(0, max)
    .map(({ move }) => move)
    .sort((a, b) => a.ply - b.ply)
    .map((move) => ({
      ply: move.ply,
      color: move.color,
      san: move.san,
      classification: move.classification,
      impact: impactOf(move),
      whiteBefore: review.evals[move.ply - 1]!.whiteWin,
      whiteAfter: review.evals[move.ply]!.whiteWin,
    }));
}

/** O próximo momento-chave depois de `ply` (volta ao primeiro no fim). */
export function nextMoment(moments: KeyMoment[], ply: number): KeyMoment | undefined {
  return moments.find((moment) => moment.ply > ply) ?? moments[0];
}

/** "24. Txd4" ou "24... cxd4". */
export function moveLabel(moment: Pick<KeyMoment, 'ply' | 'san'>): string {
  const number = Math.ceil(moment.ply / 2);
  return `${number}${moment.ply % 2 === 1 ? '.' : '...'} ${toPtSan(moment.san)}`;
}

const GLYPHS: Partial<Record<Classification, string>> = {
  brilliant: '!!',
  great: '!',
  inaccuracy: '?!',
  mistake: '?',
  blunder: '??',
};

const fmt = (value: number) => value.toLocaleString('pt-BR', { maximumFractionDigits: 1 });

/**
 * O resumo do Pocotó: quem jogou melhor, o momento que decidiu a partida e a
 * fase em que cada um mais sofreu.
 */
export function summarizeGame(review: GameReview, moments: KeyMoment[], phases?: PhaseAccuracy): string[] {
  const { headers, accuracy } = review;
  if (accuracy.w === undefined || accuracy.b === undefined) return [];
  const names: Record<Color, string> = { w: headers.White ?? 'as brancas', b: headers.Black ?? 'as pretas' };
  const paragraphs: string[] = [];

  const winner: Color | undefined = headers.Result === '1-0' ? 'w' : headers.Result === '0-1' ? 'b' : undefined;
  if (winner) {
    const loser = winner === 'w' ? 'b' : 'w';
    paragraphs.push(
      `${names[winner]} venceu com ${fmt(accuracy[winner]!)}% de precisão, contra ${fmt(accuracy[loser]!)}% de ${names[loser]}.`,
    );
  } else if (headers.Result === '1/2-1/2') {
    paragraphs.push(`Empate. Precisão: ${names.w} ${fmt(accuracy.w)}%, ${names.b} ${fmt(accuracy.b)}%.`);
  } else {
    paragraphs.push(`Precisão: ${names.w} ${fmt(accuracy.w)}%, ${names.b} ${fmt(accuracy.b)}%.`);
  }

  const decisive = moments
    .filter((moment) => BAD.includes(moment.classification) && moment.impact >= 10)
    .sort((a, b) => b.impact - a.impact)[0];
  const highlight = moments
    .filter((moment) => moment.classification === 'brilliant' || moment.classification === 'great')
    .sort(
      (a, b) =>
        Number(b.classification === 'brilliant') - Number(a.classification === 'brilliant') || b.impact - a.impact,
    )[0];
  const label = (moment: KeyMoment) => `${moveLabel(moment)}${GLYPHS[moment.classification] ?? ''}`;

  if (decisive) {
    const before = Math.round(forColor(decisive.whiteBefore, decisive.color));
    const after = Math.round(forColor(decisive.whiteAfter, decisive.color));
    paragraphs.push(
      `O momento decisivo foi ${label(decisive)}, de ${names[decisive.color]}: a chance de vitória caiu de ${before}% para ${after}%.`,
    );
  }
  if (highlight) {
    paragraphs.push(
      highlight.classification === 'brilliant'
        ? `O lance mais bonito foi ${label(highlight)}, de ${names[highlight.color]}: um sacrifício que funciona.`
        : `O lance mais difícil foi ${label(highlight)}, de ${names[highlight.color]}: era o único que segurava a posição.`,
    );
  }
  if (!decisive && !highlight) paragraphs.push('Ninguém errou feio: uma partida limpa dos dois lados.');

  if (phases) {
    const notes: string[] = [];
    for (const color of ['w', 'b'] as const) {
      const scored = (Object.keys(phases) as GamePhase[])
        .map((phase) => ({ phase, value: phases[phase][color] }))
        .filter((item): item is { phase: GamePhase; value: number } => item.value !== undefined);
      if (scored.length < 2) continue;
      const worst = scored.reduce((a, b) => (b.value < a.value ? b : a));
      if (worst.value < 80) notes.push(`${names[color]} sofreu mais ${phaseIn(worst.phase)} (${fmt(worst.value)}%)`);
    }
    if (notes.length) paragraphs.push(`${capitalize(notes.join('; '))}.`);
  }
  return paragraphs;
}

function phaseIn(phase: GamePhase): string {
  return { opening: 'na abertura', middlegame: 'no meio-jogo', endgame: 'no final' }[phase];
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function completeMoves(review: GameReview): MoveReview[] | undefined {
  if (review.moves.length === 0 || review.moves.some((move) => move === undefined)) return undefined;
  if (review.evals.some((evaluation) => evaluation === undefined)) return undefined;
  return review.moves as MoveReview[];
}
