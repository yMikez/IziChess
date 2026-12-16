import type { Color } from '../eval/score';
import type { SavedAnalysis } from '../storage/analyses';
import { colorOf } from './load';
import { gameDate, resultFor, type GameResult } from './profile';

/** O resumo do topo da tela inicial: a última partida e as últimas dez. */
export interface HomeSummary {
  last: {
    pgn: string;
    color: Color;
    opponent: string;
    result: GameResult;
    accuracy?: number;
    /** Quando foi jogada (ms). */
    playedAt: number;
    /** O PGN tem a hora, não só o dia: dá para dizer "há 2 h". */
    exact: boolean;
  };
  /** Rating de quem treina nas partidas consideradas, da mais antiga para a mais nova. */
  ratings: number[];
  /** Precisão média nas mesmas partidas (as que têm precisão). */
  averageAccuracy?: number;
  /** Quantas partidas entraram no resumo (no máximo `limit`). */
  games: number;
}

/** Quando a partida foi jogada, pelo cabeçalho do PGN; sem data, quando foi analisada. */
export function playedAt(record: Pick<SavedAnalysis, 'pgn' | 'analyzedAt'>): number {
  const headers: Record<string, string> = {};
  for (const name of ['UTCDate', 'UTCTime', 'Date']) {
    const value = new RegExp(`\\[${name} "([^"]*)"\\]`).exec(record.pgn)?.[1];
    if (value) headers[name] = value;
  }
  return gameDate(headers, record.analyzedAt);
}

/**
 * As últimas `limit` partidas de `username` entre as análises salvas, pela
 * data em que foram jogadas. Undefined se não há nenhuma partida dele.
 */
export function homeSummary(records: SavedAnalysis[], username: string, limit = 10): HomeSummary | undefined {
  const games = records
    .flatMap((record) => {
      const { summary } = record;
      const color = colorOf({ White: summary.white, Black: summary.black }, username);
      const result = color && resultFor(summary.result, color);
      if (!color || !result) return [];
      const rating = Number(color === 'w' ? summary.whiteElo : summary.blackElo);
      return [
        {
          pgn: record.pgn,
          color,
          opponent: color === 'w' ? summary.black : summary.white,
          result,
          accuracy: summary.accuracy[color],
          rating: Number.isFinite(rating) && rating > 0 ? rating : undefined,
          playedAt: playedAt(record),
          exact: /\[UTCTime "\d{2}:\d{2}:\d{2}"\]/.test(record.pgn),
        },
      ];
    })
    .sort((a, b) => a.playedAt - b.playedAt)
    .slice(-limit);
  const last = games.at(-1);
  if (!last) return undefined;
  const accuracies = games.flatMap((game) => (game.accuracy === undefined ? [] : [game.accuracy]));
  return {
    last: {
      pgn: last.pgn,
      color: last.color,
      opponent: last.opponent,
      result: last.result,
      accuracy: last.accuracy,
      playedAt: last.playedAt,
      exact: last.exact,
    },
    ratings: games.flatMap((game) => (game.rating === undefined ? [] : [game.rating])),
    averageAccuracy: accuracies.length ? accuracies.reduce((sum, value) => sum + value, 0) / accuracies.length : undefined,
    games: games.length,
  };
}
