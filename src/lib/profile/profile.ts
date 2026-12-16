import type { Classification, GameReview } from '../analysis/types';
import type { MistakeKind } from '../coach/coaches';
import { explainPly } from '../coach/from-review';
import { gamePhases, phaseAccuracy, phaseOfMove, type GamePhase } from '../coach/moments';
import type { Color } from '../eval/score';

export type GameResult = 'win' | 'draw' | 'loss';
export type TimeClass = 'bullet' | 'blitz' | 'rapid' | 'daily' | 'other';

export const TIME_CLASS_NAMES: Record<TimeClass, string> = {
  bullet: 'Bullet',
  blitz: 'Blitz',
  rapid: 'Rápida',
  daily: 'Diária',
  other: 'Outras',
};

export const MISTAKE_LABELS: Record<MistakeKind, string> = {
  'hanging-piece': 'Peça solta',
  fork: 'Garfo sofrido',
  'double-attack': 'Ataque duplo sofrido',
  pin: 'Cravada',
  skewer: 'Espeto',
  'discovered-attack': 'Ataque descoberto',
  'double-check': 'Xeque duplo',
  'trapped-piece': 'Peça presa',
  'mate-threat': 'Ameaça não vista',
  promotion: 'Promoção permitida',
  mate: 'Mate permitido',
  'back-rank': 'Mate do corredor',
  miss: 'Chance perdida',
  positional: 'Erro posicional',
};

/** Lances que entram na conta dos erros: os que custam de verdade. */
const COUNTED: Classification[] = ['mistake', 'blunder', 'miss'];

export interface GameMistake {
  ply: number;
  classification: Classification;
  kind: MistakeKind;
  phase: GamePhase;
}

/** O que o perfil precisa de uma partida, do ponto de vista de quem treina. */
export interface GameFacts {
  key: string;
  pgn: string;
  /** Data da partida (ms). */
  date: number;
  color: Color;
  opponent: string;
  result: GameResult;
  accuracy?: number;
  phases: Partial<Record<GamePhase, number>>;
  timeClass: TimeClass;
  /** Família da abertura ("Sicilian Defense"), sem a variante. */
  opening?: string;
  mistakes: GameMistake[];
}

/** "180+2" → blitz; "1/259200" → diária. Mesmos cortes do chess.com (tempo base + 40 × incremento). */
export function timeClassOf(timeControl: string | undefined): TimeClass {
  if (!timeControl) return 'other';
  if (timeControl.includes('/')) return 'daily';
  const [base, increment = '0'] = timeControl.split('+');
  const seconds = Number(base) + 40 * Number(increment);
  if (!Number.isFinite(seconds)) return 'other';
  if (seconds < 180) return 'bullet';
  if (seconds < 600) return 'blitz';
  return 'rapid';
}

export function resultFor(result: string | undefined, color: Color): GameResult | undefined {
  if (result === '1/2-1/2') return 'draw';
  if (result === '1-0') return color === 'w' ? 'win' : 'loss';
  if (result === '0-1') return color === 'b' ? 'win' : 'loss';
  return undefined;
}

/** "2026.12.15" → ms; datas incompletas caem no `fallback`. */
export function gameDate(headers: Record<string, string>, fallback: number): number {
  const text = headers.UTCDate ?? headers.Date;
  const match = text && /^(\d{4})\.(\d{2})\.(\d{2})$/.exec(text);
  if (!match) return fallback;
  const time = headers.UTCTime ?? '00:00:00';
  const parsed = Date.parse(`${match[1]}-${match[2]}-${match[3]}T${time}Z`);
  return Number.isNaN(parsed) ? fallback : parsed;
}

/**
 * Os fatos de uma partida para o perfil. `undefined` se a partida não tem
 * resultado (o perfil só conta partidas terminadas).
 */
export function gameFacts(review: GameReview, key: string, pgn: string, color: Color, analyzedAt: number): GameFacts | undefined {
  const { headers } = review;
  const result = resultFor(headers.Result, color);
  if (!result) return undefined;
  const lastBook = review.moves.reduce((last, move) => (move?.classification === 'book' ? move.ply : last), 0);
  const bounds = gamePhases(review.positions, lastBook);
  const byPhase = phaseAccuracy(review, bounds);

  const mistakes: GameMistake[] = [];
  for (const move of review.moves) {
    if (!move || move.color !== color || !COUNTED.includes(move.classification)) continue;
    const explanation = explainPly(review, move.ply);
    mistakes.push({
      ply: move.ply,
      classification: move.classification,
      kind: explanation?.mistake ?? 'positional',
      phase: phaseOfMove(move.ply, bounds),
    });
  }

  return {
    key,
    pgn,
    date: gameDate(headers, analyzedAt),
    color,
    opponent: (color === 'w' ? headers.Black : headers.White) ?? 'Adversário',
    result,
    accuracy: review.accuracy[color],
    phases: {
      opening: byPhase?.opening[color],
      middlegame: byPhase?.middlegame[color],
      endgame: byPhase?.endgame[color],
    },
    timeClass: timeClassOf(headers.TimeControl),
    opening: review.opening?.name.split(':')[0]?.trim(),
    mistakes,
  };
}

export interface Record3 {
  win: number;
  draw: number;
  loss: number;
}

export interface GroupStats {
  games: number;
  record: Record3;
  /** Pontos por partida (vitória 1, empate ½), de 0 a 100. */
  score: number;
  accuracy?: number;
}

export interface OpeningStats extends GroupStats {
  name: string;
  color: Color;
}

export interface Profile {
  games: GameFacts[];
  overall: GroupStats;
  /** Precisão média por fase (só partidas que chegaram à fase). */
  phases: Record<GamePhase, { accuracy?: number; games: number; mistakes: number }>;
  timeClasses: Array<GroupStats & { timeClass: TimeClass }>;
  /** Tipos de erro, do mais comum ao menos comum. */
  mistakes: Array<{ kind: MistakeKind; count: number; share: number }>;
  openings: OpeningStats[];
}

const average = (values: Array<number | undefined>) => {
  const present = values.filter((value): value is number => value !== undefined);
  return present.length ? present.reduce((sum, value) => sum + value, 0) / present.length : undefined;
};

function groupStats(games: GameFacts[]): GroupStats {
  const record: Record3 = { win: 0, draw: 0, loss: 0 };
  for (const game of games) record[game.result]++;
  return {
    games: games.length,
    record,
    score: games.length ? ((record.win + record.draw / 2) / games.length) * 100 : 0,
    accuracy: average(games.map((game) => game.accuracy)),
  };
}

/** Junta as partidas no perfil: resultados, precisão, fases, erros que se repetem e aberturas. */
export function buildProfile(input: GameFacts[]): Profile {
  const games = [...input].sort((a, b) => a.date - b.date);
  const phaseNames: GamePhase[] = ['opening', 'middlegame', 'endgame'];
  const allMistakes = games.flatMap((game) => game.mistakes);

  const phases = Object.fromEntries(
    phaseNames.map((phase) => {
      const values = games.map((game) => game.phases[phase]);
      return [
        phase,
        {
          accuracy: average(values),
          games: values.filter((value) => value !== undefined).length,
          mistakes: allMistakes.filter((mistake) => mistake.phase === phase).length,
        },
      ];
    }),
  ) as Profile['phases'];

  const timeClasses = (Object.keys(TIME_CLASS_NAMES) as TimeClass[])
    .map((timeClass) => ({ timeClass, ...groupStats(games.filter((game) => game.timeClass === timeClass)) }))
    .filter((group) => group.games > 0);

  const counts = new Map<MistakeKind, number>();
  for (const mistake of allMistakes) counts.set(mistake.kind, (counts.get(mistake.kind) ?? 0) + 1);
  const mistakes = [...counts.entries()]
    .map(([kind, count]) => ({ kind, count, share: count / allMistakes.length }))
    .sort((a, b) => b.count - a.count || a.kind.localeCompare(b.kind));

  const openingGroups = new Map<string, GameFacts[]>();
  for (const game of games) {
    if (!game.opening) continue;
    const id = `${game.color}|${game.opening}`;
    openingGroups.set(id, [...(openingGroups.get(id) ?? []), game]);
  }
  const openings = [...openingGroups.entries()]
    .map(([id, group]) => ({ name: id.slice(2), color: id[0] as Color, ...groupStats(group) }))
    .sort((a, b) => b.games - a.games || b.score - a.score || a.name.localeCompare(b.name));

  return { games, overall: groupStats(games), phases, timeClasses, mistakes, openings };
}

/** Abaixo disso, uma abertura ou fase não diz nada sobre você ainda. */
export const MIN_GAMES = 3;
/** Diferença de precisão (pontos) para uma fase contar como a mais fraca. */
const PHASE_GAP = 8;

const PHASE_NAMES: Record<GamePhase, string> = { opening: 'a abertura', middlegame: 'o meio-jogo', endgame: 'o final' };
const PHASE_IN: Record<GamePhase, string> = { opening: 'na abertura', middlegame: 'no meio-jogo', endgame: 'no final' };
const COLOR_NAMES: Record<Color, string> = { w: 'brancas', b: 'pretas' };

const percent = (value: number) => `${Math.round(value)}%`;

export interface Highlight {
  kind: 'mistake' | 'phase' | 'opening-good' | 'opening-bad';
  text: string;
  /** Para erros: o tipo, que liga a dica de hábito do coach. */
  mistake?: MistakeKind;
}

/**
 * O que o perfil tem de mais útil, em frases: o erro que mais se repete, a
 * fase mais fraca e as aberturas que dão (ou tiram) pontos. Só fala do que
 * tem partidas suficientes para não ser acaso.
 */
export function profileHighlights(profile: Profile): Highlight[] {
  const highlights: Highlight[] = [];
  const totalMistakes = profile.mistakes.reduce((sum, item) => sum + item.count, 0);
  const top = profile.mistakes[0];
  if (top && top.count >= 2) {
    highlights.push({
      kind: 'mistake',
      mistake: top.kind,
      text: `O erro que mais se repete: ${MISTAKE_LABELS[top.kind].toLowerCase()} (${top.count} de ${totalMistakes} erros).`,
    });
  }

  const measured = (Object.keys(profile.phases) as GamePhase[])
    .map((phase) => ({ phase, ...profile.phases[phase] }))
    .filter((item): item is typeof item & { accuracy: number } => item.accuracy !== undefined && item.games >= MIN_GAMES);
  if (measured.length >= 2) {
    const sorted = [...measured].sort((a, b) => a.accuracy - b.accuracy);
    const weakest = sorted[0]!;
    const strongest = sorted.at(-1)!;
    if (strongest.accuracy - weakest.accuracy >= PHASE_GAP) {
      highlights.push({
        kind: 'phase',
        text: `Sua fase mais fraca é ${PHASE_NAMES[weakest.phase]}: ${percent(weakest.accuracy)} de precisão, contra ${percent(strongest.accuracy)} ${PHASE_IN[strongest.phase]}.`,
      });
    }
  }

  const frequent = profile.openings.filter((opening) => opening.games >= MIN_GAMES);
  const best = [...frequent].sort((a, b) => b.score - a.score)[0];
  const worst = [...frequent].sort((a, b) => a.score - b.score)[0];
  if (best && best.score >= 60) {
    highlights.push({
      kind: 'opening-good',
      text: `${best.name}, de ${COLOR_NAMES[best.color]}: você faz ${percent(best.score)} dos pontos em ${best.games} partidas. É uma arma sua.`,
    });
  }
  if (worst && worst !== best && worst.score <= 40) {
    highlights.push({
      kind: 'opening-bad',
      text: `${worst.name}, de ${COLOR_NAMES[worst.color]}: só ${percent(worst.score)} dos pontos em ${worst.games} partidas. Vale rever essas partidas.`,
    });
  }
  return highlights;
}
