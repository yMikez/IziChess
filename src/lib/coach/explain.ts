import type { PieceSymbol, Square } from 'chess.js';
import { analyzeMoveMaterial, exchangeGainOn } from '../analysis/material';
import type { Classification, MoveReview } from '../analysis/types';
import { toPtSan } from '../chess/notation';
import { analyzeLine, captures, type FoundMotif, type LineAnalysis, type MateShape } from '../tactics/line';
import type { Motif, PieceRef } from '../tactics/motifs';
import { opposite, Position } from '../tactics/position';
import { describeTrade, isFeminine, joinList, mateIn, pick, pieceAt, pieceName, possessive, withArticle } from './words';

export type Mood = 'celebrate' | 'happy' | 'neutral' | 'thinking' | 'worried' | 'shocked';

/** Uma linha que o tabuleiro pode animar. */
export interface ShowLine {
  label: string;
  fen: string;
  moves: string[];
}

export interface Explanation {
  paragraphs: string[];
  lines: ShowLine[];
  mood: Mood;
  /** Motivos que sustentam o texto, para testes e depuração. */
  motifs: Motif['type'][];
}

/** Tudo o que a explicação de um lance precisa saber. */
export interface MoveInput {
  move: Pick<
    MoveReview,
    'ply' | 'san' | 'uci' | 'classification' | 'loss' | 'winBefore' | 'winAfter' | 'bestMove' | 'secondBestGap'
  >;
  fenBefore: string;
  fenAfter: string;
  /** Melhor linha do motor na posição antes do lance. */
  bestLine?: string[];
  /** Melhor linha do adversário depois do lance (a resposta ao lance). */
  reply?: string[];
  /** Mate (em lances do adversário) que a resposta força, pela avaliação do motor. */
  replyMate?: number;
  /** Mate (em lances seus) que a melhor linha força, pela avaliação do motor. */
  bestMate?: number;
  /** Lance anterior do adversário. */
  previous?: { uci: string; captured?: PieceSymbol };
  /** Quanto o lance anterior do adversário perdeu (p.p.): ele tinha acabado de errar? */
  opponentLoss?: number;
  openingName?: string;
}

const BAD: Classification[] = ['inaccuracy', 'mistake', 'blunder', 'miss'];
const MOODS: Record<Classification, Mood> = {
  brilliant: 'celebrate',
  great: 'celebrate',
  best: 'happy',
  excellent: 'happy',
  good: 'neutral',
  book: 'neutral',
  forced: 'neutral',
  inaccuracy: 'thinking',
  mistake: 'worried',
  miss: 'worried',
  blunder: 'shocked',
};

/** Ordem de importância quando a mesma jogada tem mais de um motivo. */
const PRIORITY: Motif['type'][] = [
  'double-check',
  'fork',
  'skewer',
  'discovered-attack',
  'pin',
  'trapped-piece',
  'hanging-piece',
  'double-attack',
  'promotion',
  'mate-threat',
];

/** O motivo mais importante entre os primeiros lances de quem joga a linha. */
function mainMotif(line: LineAnalysis, maxStep: number): FoundMotif | undefined {
  const candidates = line.motifs.filter(({ step }) => step <= maxStep);
  candidates.sort((a, b) => a.step - b.step || PRIORITY.indexOf(a.motif.type) - PRIORITY.indexOf(b.motif.type));
  return candidates[0];
}

const san = (line: LineAnalysis, step: number) => toPtSan(line.steps[step]!.san);
const pct = (points: number) => `${Math.round(points)}%`;
/** Peça que faz o lance, pelo SAN em inglês ("Bxd7+" → bispo). */
const moverOf = (sanMove: string): PieceSymbol =>
  /^[KQRBN]/.test(sanMove) ? (sanMove[0]!.toLowerCase() as PieceSymbol) : 'p';
const feminine = (piece: PieceRef, masculine: string, femin: string) => (isFeminine(piece.type) ? femin : masculine);

/** "seu rei e sua dama" (do ponto de vista de quem sofre) ou "o rei e a dama". */
function pieceList(pieces: PieceRef[], own: boolean): string {
  return joinList(pieces.map((piece) => (own ? possessive(piece.type) : withArticle(piece.type))));
}

/**
 * Frase de um motivo. `against`: o motivo é do adversário contra quem jogou
 * (as peças atacadas são "suas"); senão, é de quem jogou.
 */
function motifSentence(found: FoundMotif, line: LineAnalysis, against: boolean): string {
  const { motif, step } = found;
  const move = san(line, step);
  const own = against; // peças do alvo são de quem lê
  switch (motif.type) {
    case 'fork':
      return `${move} é um garfo: ${withArticle(motif.by.type)} ataca ${pieceList(motif.targets, own)} ao mesmo tempo.`;
    case 'pin': {
      const pinned = own ? pieceAt(motif.pinned.type, motif.pinned.square, { own }) : pieceAt(motif.pinned.type, motif.pinned.square);
      if (motif.stopsRecapture) {
        return `Depois de ${move}, ${pinned} não pode retomar: está ${feminine(motif.pinned, 'cravado', 'cravada')} no rei.`;
      }
      if (motif.absolute) return `${move} crava ${pinned} no rei: ${feminine(motif.pinned, 'ele', 'ela')} não pode sair dali.`;
      const behind = own ? possessive(motif.behind.type) : withArticle(motif.behind.type);
      return `${move} crava ${pinned}: se ${feminine(motif.pinned, 'ele', 'ela')} sair, ${behind} fica na mira.`;
    }
    case 'skewer': {
      const behind = own ? possessive(motif.behind.type) : withArticle(motif.behind.type);
      if (motif.front.type === 'k') return `${move} dá xeque e, quando o rei sair, ${behind} cai: é um espeto.`;
      const front = own ? possessive(motif.front.type) : withArticle(motif.front.type);
      return `${move} ataca ${front}, e atrás ${feminine(motif.front, 'dele', 'dela')} está ${behind}: é um espeto.`;
    }
    case 'discovered-attack': {
      if (motif.check) {
        return `${move} é um xeque descoberto: ${withArticle(motif.moved.type)} sai da frente e ${withArticle(motif.by.type)} dá xeque.`;
      }
      const target = own ? possessive(motif.target.type) : withArticle(motif.target.type);
      const of = isFeminine(motif.by.type) ? 'da' : 'do';
      return `${move} é um ataque descoberto: ${withArticle(motif.moved.type)} sai e abre a linha ${of} ${pieceName(motif.by.type)} contra ${target}.`;
    }
    case 'double-check':
      return `${move} é xeque duplo: não dá para bloquear nem capturar, só resta mover o rei.`;
    case 'trapped-piece': {
      const piece = own ? pieceAt(motif.piece.type, motif.piece.square, { own }) : pieceAt(motif.piece.type, motif.piece.square);
      return `Depois de ${move}, ${piece} fica ${feminine(motif.piece, 'preso', 'presa')}: não tem casa segura para fugir.`;
    }
    case 'hanging-piece': {
      const piece = own
        ? pieceAt(motif.captured.type, motif.captured.square, { own })
        : pieceAt(motif.captured.type, motif.captured.square);
      if (!motif.defended) return `${move} captura ${piece}, que estava sem defesa.`;
      const capturer = moverOf(line.steps[step]!.san);
      return `${move} captura ${piece} com ${withArticle(capturer)}: mesmo com a retomada, a troca ganha material.`;
    }
    case 'double-attack': {
      const targets = joinList(motif.targets.map((target) => pieceAt(target.type, target.square, { own })));
      if (motif.mateThreat) return `${move} ataca ${targets} e ainda ameaça mate: não dá para cuidar de tudo.`;
      return `${move} é um ataque duplo: ${withArticle(motif.by.type)} ataca ${targets} ao mesmo tempo.`;
    }
    case 'promotion':
      return `${move}: o peão chega à última fileira e vira ${pieceName(motif.to)}.`;
    case 'mate-threat':
      return `${move} ameaça mate.`;
  }
}

function mateShapeText(shape: MateShape): string {
  if (shape === 'back-rank') return ' É o mate do corredor: o rei fica preso atrás dos próprios peões.';
  if (shape === 'smothered') return ' É o mate abafado: o rei, cercado pelas próprias peças, leva xeque do cavalo.';
  return '';
}

/**
 * O que acontece depois de um lance ruim. As táticas vêm da resposta do
 * adversário (`reply`); o material, da linha inteira a partir do lance jogado
 * (`played`), para que uma captura feita pelo próprio lance entre na conta.
 */
function whatGoesWrong(
  input: MoveInput,
  reply: LineAnalysis,
  played: LineAnalysis,
  seed: number,
): { text: string[]; motifs: Motif['type'][] } {
  const text: string[] = [];
  const motifs: Motif['type'][] = [];
  const first = reply.steps[0] ? toPtSan(reply.steps[0].san) : undefined;

  const mate = reply.mate?.moves ?? input.replyMate;
  if (mate !== undefined) {
    text.push(
      `${pick(['Cuidado:', 'Ih!', 'Xi...'], seed)} agora o adversário tem ${mateIn(mate)}${first ? `, começando com ${first}` : ''}.${reply.mate ? mateShapeText(reply.mate.shape) : ''}`,
    );
    return { text, motifs };
  }

  const found = mainMotif(reply, 2);
  const { won, lost } = captures(played);
  const loses = -played.materialGain >= 2 && lost.length > 0;
  if (found) {
    motifs.push(found.motif.type);
    if (found.motif.type === 'hanging-piece') {
      // A frase já diz o que cai.
      text.push(hangingText(input, found.motif, reply, found.step, seed));
    } else {
      text.push(motifSentence(found, reply, true));
      if (loses) text.push(`No fim, você perde ${describeTrade(lost, won)}.`);
    }
    return { text, motifs };
  }

  if (loses && first) {
    text.push(`Depois de ${first}, você perde ${describeTrade(lost, won)}.`);
    return { text, motifs };
  }

  const checks = checksBy(reply);
  if (checks >= 3 && first) {
    text.push(`Seu rei fica exposto: começando com ${first}, vêm ${checks} xeques nos próximos lances.`);
    return { text, motifs };
  }

  if (givesUpBishopPair(input, played)) {
    text.push(
      `Você trocou o bispo pelo cavalo e entregou o par de bispos: sem tática, mas a posição fica um pouco pior (${pct(input.move.loss)} a menos de chance de vitória).`,
    );
    return { text, motifs };
  }

  const answer = first ? ` A resposta forte é ${first}.` : '';
  text.push(
    pick(
      [
        `Não é uma tática imediata, mas a posição piora: você deixou escapar ${pct(input.move.loss)} de chance de vitória.${answer}`,
        `Nada cai de imediato, mas o lance enfraquece sua posição: são ${pct(input.move.loss)} a menos de chance de vitória.${answer}`,
      ],
      seed,
    ),
  );
  return { text, motifs };
}

/** Quantos xeques quem começa a linha dá nos primeiros lances: uma caçada ao rei? */
function checksBy(line: LineAnalysis, plies = 8): number {
  return line.steps.slice(0, plies).filter((step) => step.color === line.side && step.check).length;
}

/** O lance toma um cavalo com bispo, é retomado, e quem jogou tinha os dois bispos. */
function givesUpBishopPair(input: MoveInput, played: LineAnalysis): boolean {
  const [own, recapture] = played.steps;
  if (!own || !recapture || own.captured !== 'n' || moverOf(own.san) !== 'b') return false;
  if (recapture.uci.slice(2, 4) !== own.uci.slice(2, 4)) return false;
  const position = new Position(input.fenBefore);
  const bishops = position.pieces(played.side).filter((piece) => piece.type === 'b');
  const opponentBishops = position.pieces(opposite(played.side)).filter((piece) => piece.type === 'b');
  return bishops.length === 2 && opponentBishops.length === 2;
}

/** A peça capturada de graça: foi o lance que a deixou solta, ou ela já estava atacada? */
function hangingText(
  input: MoveInput,
  motif: Extract<Motif, { type: 'hanging-piece' }>,
  reply: LineAnalysis,
  step: number,
  seed: number,
): string {
  const { captured } = motif;
  const capture = san(reply, step);
  const piece = pieceAt(captured.type, captured.square, { own: true });
  const Piece = piece[0]!.toUpperCase() + piece.slice(1);
  const solta = feminine(captured, 'solto', 'solta');
  if (motif.defended) {
    const capturer = withArticle(moverOf(reply.steps[step]!.san));
    return `${Piece} está ${feminine(captured, 'defendido', 'defendida')}, mas ${capturer} vale menos: ${capture} e a troca ganha material.`;
  }
  if (captured.square === input.move.uci.slice(2, 4)) {
    return pick(
      [
        `${Piece} foi para uma casa sem defesa, e o adversário toma com ${capture}.`,
        `${Piece} ficou ${solta}: ${capture} e ${feminine(captured, 'ele', 'ela')} cai.`,
      ],
      seed,
    );
  }
  const opponent = input.fenBefore.split(' ')[1] === 'w' ? 'b' : 'w';
  if (exchangeGainOn(input.fenBefore, captured.square, opponent) >= 2) {
    return `${Piece} já estava ${feminine(captured, 'atacado', 'atacada')} e continuou sem defesa: ${capture} ganha material. Você não viu a ameaça.`;
  }
  return `Esse lance tirou a defesa ${feminine(captured, 'do', 'da')} ${piece.split(' ').slice(1).join(' ')}: ${capture} e ${feminine(captured, 'ele', 'ela')} cai.`;
}

/** O que era melhor, contado a partir da melhor linha do motor. */
function whatWasBetter(input: MoveInput, best: LineAnalysis | undefined): { text: string; motifs: Motif['type'][] } | undefined {
  const bestSan = best?.steps[0] ? toPtSan(best.steps[0].san) : undefined;
  if (!best || !bestSan) return undefined;

  const mate = best.mate?.moves ?? input.bestMate;
  if (mate !== undefined) return { text: `Você tinha ${mateIn(mate)}: ${bestSan}!${best.mate ? mateShapeText(best.mate.shape) : ''}`, motifs: [] };

  const found = mainMotif(best, 2);
  const { won, lost } = captures(best);
  const wins = best.materialGain >= 2 && won.length > 0;
  if (found) {
    const sentence = motifSentence(found, best, false);
    const gain = wins ? ` Isso ganhava ${describeTrade(won, lost)}.` : '';
    const intro = found.step === 0 ? `Melhor era ${bestSan}. ` : `Melhor era ${bestSan}, que prepara uma tática. `;
    return { text: `${intro}${sentence}${gain}`, motifs: [found.motif.type] };
  }
  if (wins) return { text: `Melhor era ${bestSan}, que ganhava ${describeTrade(won, lost)}.`, motifs: [] };
  return { text: `Melhor era ${bestSan}.`, motifs: [] };
}

/**
 * A ideia da melhor linha numa posição, no presente ("Cxe5 é um garfo...
 * Isso ganha a dama."): o texto da solução de um exercício. `undefined`
 * quando a ideia é posicional (sem tática, mate ou ganho de material).
 */
export function explainSolution(
  fen: string,
  line: string[],
  options: { previous?: MoveInput['previous']; mate?: number } = {},
): string | undefined {
  if (!line.length) return undefined;
  const best = analyzeLine(fen, line, { previous: options.previous });
  const bestSan = best.steps[0] ? toPtSan(best.steps[0].san) : undefined;
  if (!bestSan) return undefined;

  if (bestSan.endsWith('#')) return `${bestSan} é xeque-mate!${mateShapeText(best.mate?.shape ?? null)}`;
  const mate = best.mate?.moves ?? options.mate;
  if (mate !== undefined) return `${bestSan} força ${mateIn(mate)}.${best.mate ? mateShapeText(best.mate.shape) : ''}`;

  const found = mainMotif(best, 2);
  const { won, lost } = captures(best);
  const wins = best.materialGain >= 2 && won.length > 0;
  if (found) {
    const sentence = motifSentence(found, best, false);
    const gain = wins ? ` Isso ganha ${describeTrade(won, lost)}.` : '';
    return found.step === 0 ? `${sentence}${gain}` : `${bestSan} prepara uma tática: ${sentence}${gain}`;
  }
  if (wins) return `${bestSan} ganha ${describeTrade(won, lost)}.`;
  const checks = checksBy(best);
  if (checks >= 3) return `${bestSan} começa uma caçada ao rei: ${checks} xeques nos próximos lances.`;
  // Sem tática nem material: a ideia é posicional, e o motor não diz qual.
  return undefined;
}

/** Por que um lance bom é bom: o que ele cria. */
function whatItDoes(played: LineAnalysis): { text?: string; motifs: Motif['type'][] } {
  if (played.mate) {
    return { text: `E força ${mateIn(played.mate.moves)}.${mateShapeText(played.mate.shape)}`, motifs: [] };
  }
  const found = mainMotif(played, 0);
  if (!found) {
    const checks = checksBy(played);
    if (checks >= 3) return { text: `Daqui sai uma caçada ao rei: o motor mostra ${checks} xeques nos próximos lances.`, motifs: [] };
    return { motifs: [] };
  }
  const { won, lost } = captures(played);
  const gain = played.materialGain >= 2 && won.length ? ` No fim, você ganha ${describeTrade(won, lost)}.` : '';
  return { text: `${motifSentence(found, played, false)}${gain}`, motifs: [found.motif.type] };
}

/** Explica um lance da partida para quem o jogou. */
export function explainMove(input: MoveInput): Explanation {
  const { move } = input;
  const seed = move.ply;
  const mood = MOODS[move.classification];
  const moveSan = toPtSan(move.san);
  const lines: ShowLine[] = [];
  const motifs: Motif['type'][] = [];
  const paragraphs: string[] = [];

  const reply = input.reply?.length
    ? analyzeLine(input.fenAfter, input.reply, { previous: { uci: move.uci, captured: capturedBy(input) } })
    : undefined;
  const best = input.bestLine?.length ? analyzeLine(input.fenBefore, input.bestLine, { previous: input.previous }) : undefined;
  const played = analyzeLine(input.fenBefore, [move.uci, ...(input.reply ?? [])], { previous: input.previous });

  if (BAD.includes(move.classification)) {
    const opening = {
      inaccuracy: pick(['Imprecisão.', 'Dava para fazer melhor.'], seed),
      mistake: pick(['Erro.', 'Esse lance custa caro.'], seed),
      blunder: pick(['Erro grave!', 'Opa, que deslize!'], seed),
      miss: 'Chance perdida!',
    }[move.classification as 'inaccuracy' | 'mistake' | 'blunder' | 'miss'];

    if (move.classification === 'miss') {
      paragraphs.push(`${opening} O adversário tinha acabado de errar, mas ${moveSan} deixou passar.`);
    } else if (reply) {
      const wrong = whatGoesWrong(input, reply, played, seed);
      paragraphs.push(`${opening} ${wrong.text.join(' ')}`);
      motifs.push(...wrong.motifs);
      lines.push({ label: 'O que acontece agora', fen: input.fenAfter, moves: reply.steps.slice(0, 6).map((s) => s.uci) });
    } else {
      paragraphs.push(`${opening} Você deixou escapar ${pct(move.loss)} de chance de vitória.`);
    }

    const better = whatWasBetter(input, best);
    if (better) {
      paragraphs.push(better.text);
      motifs.push(...better.motifs);
      lines.push({ label: 'O que era melhor', fen: input.fenBefore, moves: best!.steps.slice(0, 6).map((s) => s.uci) });
    }
    return { paragraphs, lines, mood, motifs };
  }

  if (move.san.endsWith('#')) {
    const shape = analyzeLine(input.fenBefore, [move.uci]).mate?.shape ?? null;
    paragraphs.push(`${pick(['Xeque-mate!', 'É mate!', 'Mate! Fim de jogo.'], seed)}${mateShapeText(shape)}`);
    return { paragraphs, lines, mood: 'celebrate', motifs };
  }

  // Lances bons: o que o lance faz, olhando a linha que ele abre.
  const does = whatItDoes(played);
  motifs.push(...does.motifs);
  const punishes = (input.opponentLoss ?? 0) >= 10;

  switch (move.classification) {
    case 'brilliant': {
      const sacrifice = analyzeMoveMaterial(input.fenBefore, move.uci).sacrifice;
      const piece = sacrifice ? new Position(input.fenAfter).at(sacrifice.square) : undefined;
      const offered = piece ? withArticle(piece.type) : 'material';
      paragraphs.push(`Que lance! ${moveSan} entrega ${offered} de propósito.`);
      paragraphs.push(does.text ?? 'A compensação é real: o motor confirma que é o melhor caminho.');
      break;
    }
    case 'great':
      paragraphs.push(
        `Lance único! ${moveSan} era o caminho, e a segunda melhor opção perdia ${pct(move.secondBestGap ?? 0)} de chance de vitória.`,
      );
      if (does.text) paragraphs.push(does.text);
      break;
    case 'book':
      paragraphs.push(input.openingName ? `Lance de teoria: ${input.openingName}.` : 'Lance de teoria.');
      break;
    case 'forced':
      paragraphs.push('Era o único lance legal.');
      break;
    default: {
      const praise = {
        best: pick(['Melhor lance!', 'Na mosca!', 'Isso aí!'], seed),
        excellent: pick(['Excelente.', 'Muito bom.'], seed),
        good: pick(['Bom lance.', 'Lance sólido.'], seed),
      }[move.classification as 'best' | 'excellent' | 'good'];
      const punish = punishes && move.classification === 'best' ? ' Você puniu o erro do adversário.' : '';
      paragraphs.push(`${praise}${punish}`);
      if (does.text) paragraphs.push(does.text);
      else if (move.classification !== 'best' && move.bestMove && best?.steps[0]) {
        paragraphs.push(`O motor preferia ${toPtSan(best.steps[0].san)}, mas a diferença é pequena.`);
      }
    }
  }

  if (input.reply?.length) {
    lines.push({ label: 'Continuação', fen: input.fenAfter, moves: input.reply.slice(0, 6) });
  }
  return { paragraphs, lines, mood, motifs };
}

/** Peça capturada pelo lance jogado, se houver. */
function capturedBy(input: MoveInput): PieceSymbol | undefined {
  return new Position(input.fenBefore).at(input.move.uci.slice(2, 4) as Square)?.type;
}
