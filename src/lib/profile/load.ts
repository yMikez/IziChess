import { loadOpeningBook } from '../analysis/book';
import { buildReview, computeStaticFacts } from '../analysis/review';
import { parsePgn } from '../chess/game';
import type { Color } from '../eval/score';
import { analysisStore, type SavedAnalysis } from '../storage/analyses';
import { buildProfile, gameFacts, type GameFacts, type Profile } from './profile';

/** A cor de `username` na partida, ou undefined se a pessoa não jogou. */
export function colorOf(headers: Record<string, string | undefined>, username: string): Color | undefined {
  const user = username.toLowerCase();
  if (headers.White?.toLowerCase() === user) return 'w';
  if (headers.Black?.toLowerCase() === user) return 'b';
  return undefined;
}

/** Fatos já calculados nesta aba, por partida (a análise salva não muda). */
const cache = new Map<string, GameFacts | null>();

const pause = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

/**
 * Monta o perfil de `username` com todas as partidas dele analisadas no
 * banco local. Reconstrói cada revisão a partir das avaliações salvas, uma
 * partida por vez, cedendo a vez à página entre elas.
 */
export async function loadProfile(
  username: string,
  onProgress?: (done: number, total: number) => void,
): Promise<Profile> {
  const records = await analysisStore().all();
  const mine = records.filter((record) => colorOf({ White: record.summary.white, Black: record.summary.black }, username));
  const book = await loadOpeningBook();
  const facts: GameFacts[] = [];
  for (const [index, record] of mine.entries()) {
    const id = `${username.toLowerCase()}|${record.key}|${record.analyzedAt}`;
    let item = cache.get(id);
    if (item === undefined) {
      item = factsOf(record, username, book) ?? null;
      cache.set(id, item);
      await pause();
    }
    if (item) facts.push(item);
    onProgress?.(index + 1, mine.length);
  }
  return buildProfile(facts);
}

function factsOf(
  record: SavedAnalysis,
  username: string,
  book: Awaited<ReturnType<typeof loadOpeningBook>>,
): GameFacts | undefined {
  try {
    const game = parsePgn(record.pgn);
    if (record.evals.length !== game.positions.length) return undefined;
    const color = colorOf(game.headers, username);
    if (!color) return undefined;
    const review = buildReview(game, computeStaticFacts(game, book), record.evals);
    return gameFacts(review, record.key, record.pgn, color, record.analyzedAt);
  } catch {
    return undefined;
  }
}
