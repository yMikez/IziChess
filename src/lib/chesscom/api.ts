/**
 * Cliente da API pública do chess.com (PubAPI): https://www.chess.com/news/view/published-data-api
 *
 * Os arquivos mensais só têm partidas TERMINADAS. É por isso que toda partida
 * que o IziChess analisa passa por aqui: se ela não está no arquivo, não é
 * analisada (regra de fair play).
 */

const API = 'https://api.chess.com/pub';

export type GameKind = 'live' | 'daily';
export type TimeClass = 'bullet' | 'blitz' | 'rapid' | 'daily';
export type Outcome = 'win' | 'loss' | 'draw';

export interface PlayerSummary {
  username: string;
  rating: number;
  /** Código de resultado do chess.com: win, checkmated, resigned, timeout, agreed... */
  result: string;
}

export interface GameSummary {
  id: string;
  kind: GameKind;
  url: string;
  pgn: string;
  white: PlayerSummary;
  black: PlayerSummary;
  timeClass: TimeClass;
  timeControl: string;
  rated: boolean;
  /** Fim da partida, em milissegundos. */
  endTime: number;
  opening?: string;
}

export type Fetcher = (url: string) => Promise<Response>;

export class ChessComError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = 'ChessComError';
  }
}

/** Formato de um jogo como vem da API (só os campos que usamos). */
interface RawPlayer {
  username: string;
  rating: number;
  result: string;
}

interface RawGame {
  url: string;
  pgn?: string;
  time_control: string;
  time_class: string;
  end_time: number;
  rated: boolean;
  rules: string;
  white: RawPlayer;
  black: RawPlayer;
  eco?: string;
}

const USERNAME = /^[a-z0-9_-]{3,25}$/i;

/** Limpa o que a pessoa digitou ("@Fulano ", link do perfil). Devolve null se não for um usuário válido. */
export function normalizeUsername(input: string): string | null {
  let value = input.trim();
  const fromUrl = /chess\.com\/member\/([^/?#]+)/i.exec(value);
  if (fromUrl) value = fromUrl[1]!;
  value = value.replace(/^@/, '').toLowerCase();
  return USERNAME.test(value) ? value : null;
}

/** Identifica uma partida pela URL do chess.com (partida, análise ou revisão). */
export function parseGameUrl(url: string): { kind: GameKind; id: string } | null {
  const match = /chess\.com\/(?:analysis\/)?(?:game\/)?(live|daily)\/(?:game\/)?(\d+)/i.exec(url);
  if (!match) return null;
  return { kind: match[1]!.toLowerCase() as GameKind, id: match[2]! };
}

const DRAW_RESULTS = new Set(['agreed', 'repetition', 'stalemate', 'insufficient', '50move', 'timevsinsufficient']);

/** Resultado da partida do ponto de vista de um jogador. */
export function outcomeFor(player: PlayerSummary): Outcome {
  if (player.result === 'win') return 'win';
  return DRAW_RESULTS.has(player.result) ? 'draw' : 'loss';
}

const RESULT_REASONS: Record<string, string> = {
  checkmated: 'xeque-mate',
  resigned: 'desistência',
  timeout: 'tempo',
  abandoned: 'abandono',
  agreed: 'acordo',
  repetition: 'repetição',
  stalemate: 'afogamento',
  insufficient: 'material insuficiente',
  '50move': 'regra dos 50 lances',
  timevsinsufficient: 'tempo contra material insuficiente',
};

/** Como a partida terminou ("xeque-mate", "tempo"...), olhando o código de quem não venceu. */
export function endReason(game: GameSummary): string | undefined {
  const loser = game.white.result === 'win' ? game.black : game.white;
  return RESULT_REASONS[loser.result];
}

/** "https://www.chess.com/openings/Italian-Game-Two-Knights" → "Italian Game Two Knights". */
function openingFromUrl(url: string | undefined): string | undefined {
  const slug = url?.split('/openings/')[1];
  if (!slug) return undefined;
  return decodeURIComponent(slug).replace(/-/g, ' ').replace(/\s+/g, ' ').trim() || undefined;
}

function toSummary(raw: RawGame): GameSummary | null {
  const ref = parseGameUrl(raw.url);
  // Só xadrez normal: 960, bughouse etc. não passam pelo motor do jeito certo.
  if (!ref || !raw.pgn || raw.rules !== 'chess') return null;
  return {
    id: ref.id,
    kind: ref.kind,
    url: raw.url,
    pgn: raw.pgn,
    white: { username: raw.white.username, rating: raw.white.rating, result: raw.white.result },
    black: { username: raw.black.username, rating: raw.black.rating, result: raw.black.result },
    timeClass: raw.time_class as TimeClass,
    timeControl: raw.time_control,
    rated: raw.rated,
    endTime: raw.end_time * 1000,
    opening: openingFromUrl(raw.eco),
  };
}

async function getJson<T>(url: string, fetcher: Fetcher): Promise<T> {
  let response: Response;
  try {
    response = await fetcher(url);
  } catch {
    throw new ChessComError('Não consegui falar com o chess.com. Confira sua conexão.');
  }
  if (response.status === 404) throw new ChessComError('Não encontrei isso no chess.com.', 404);
  if (response.status === 429) {
    throw new ChessComError('O chess.com pediu para ir mais devagar. Tente de novo em um minuto.', 429);
  }
  if (response.status === 403) {
    throw new ChessComError('O chess.com recusou o pedido agora. Tente de novo daqui a pouco.', 403);
  }
  if (!response.ok) throw new ChessComError(`O chess.com respondeu com erro ${response.status}.`, response.status);
  return (await response.json()) as T;
}

const defaultFetcher: Fetcher = (url) => fetch(url);

/** Um mês do arquivo de partidas de um jogador. */
export interface ArchiveMonth {
  username: string;
  year: number;
  month: number;
}

export function archiveUrl({ username, year, month }: ArchiveMonth): string {
  return `${API}/player/${encodeURIComponent(username)}/games/${year}/${String(month).padStart(2, '0')}`;
}

/** Meses com partidas, do mais recente para o mais antigo. */
export async function fetchArchiveMonths(username: string, fetcher = defaultFetcher): Promise<ArchiveMonth[]> {
  let data: { archives?: string[] };
  try {
    data = await getJson(`${API}/player/${encodeURIComponent(username)}/games/archives`, fetcher);
  } catch (error) {
    if (error instanceof ChessComError && error.status === 404) {
      throw new ChessComError(`Não achei o usuário "${username}" no chess.com.`, 404);
    }
    throw error;
  }
  const months: ArchiveMonth[] = [];
  for (const url of data.archives ?? []) {
    const match = /\/games\/(\d{4})\/(\d{2})$/.exec(url);
    if (match) months.push({ username, year: Number(match[1]), month: Number(match[2]) });
  }
  return months.reverse();
}

/** Partidas de um mês, da mais recente para a mais antiga. */
export async function fetchMonthGames(month: ArchiveMonth, fetcher = defaultFetcher): Promise<GameSummary[]> {
  let data: { games?: RawGame[] };
  try {
    data = await getJson(archiveUrl(month), fetcher);
  } catch (error) {
    // Mês sem partidas: a API responde 404.
    if (error instanceof ChessComError && error.status === 404) return [];
    throw error;
  }
  return (data.games ?? [])
    .map(toSummary)
    .filter((game): game is GameSummary => game !== null)
    .sort((a, b) => b.endTime - a.endTime);
}

/** O mês de uma data (UTC) e o seguinte: uma partida começada no dia 31 pode terminar no mês seguinte. */
export function monthsAround(date: Date, username: string): ArchiveMonth[] {
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth() + 1;
  const next = month === 12 ? { year: year + 1, month: 1 } : { year, month: month + 1 };
  return [
    { username, year, month },
    { username, ...next },
  ];
}

/**
 * Procura uma partida terminada no arquivo público. Tenta os meses na ordem
 * dada e devolve null se ela não estiver em nenhum (em andamento, ou recém
 * terminada e ainda não arquivada).
 */
export async function findArchivedGame(
  ref: { kind: GameKind; id: string },
  months: ArchiveMonth[],
  fetcher = defaultFetcher,
): Promise<GameSummary | null> {
  const seen = new Set<string>();
  for (const month of months) {
    const url = archiveUrl(month);
    if (seen.has(url)) continue;
    seen.add(url);
    const games = await fetchMonthGames(month, fetcher);
    const game = games.find((candidate) => candidate.kind === ref.kind && candidate.id === ref.id);
    if (game) return game;
  }
  return null;
}

/** Este mês e o anterior (UTC), para procurar uma partida recente de alguém. */
export function recentMonths(username: string, now = new Date()): ArchiveMonth[] {
  const year = now.getUTCFullYear();
  const month = now.getUTCMonth() + 1;
  const previous = month === 1 ? { year: year - 1, month: 12 } : { year, month: month - 1 };
  return [
    { username, year, month },
    { username, ...previous },
  ];
}

export type LocateResult =
  | { status: 'found'; game: GameSummary }
  /** Não está no arquivo: em andamento, ou terminou há pouco e ainda não foi arquivada. */
  | { status: 'not-archived' }
  /** Não deu para descobrir em qual arquivo procurar. */
  | { status: 'unknown-players' };

/**
 * Acha uma partida terminada a partir do id. Primeiro pergunta ao chess.com
 * quem jogou (e quando); se isso falhar, procura nas partidas recentes do
 * usuário salvo.
 */
export async function locateGame(
  ref: { kind: GameKind; id: string },
  savedUsername: string | null,
  fetcher = defaultFetcher,
  now = new Date(),
): Promise<LocateResult> {
  const headers = await fetchGameHeaders(ref, fetcher);
  const months: ArchiveMonth[] = [];
  if (headers) {
    const player = savedUsername && headers.black === savedUsername ? headers.black : headers.white;
    months.push(...(headers.date ? monthsAround(headers.date, player) : recentMonths(player, now)));
  }
  if (savedUsername) months.push(...recentMonths(savedUsername, now));
  // Mês que ainda não começou não tem arquivo.
  const current = now.getUTCFullYear() * 12 + now.getUTCMonth() + 1;
  const possible = months.filter((m) => m.year * 12 + m.month <= current);
  if (possible.length === 0) return { status: 'unknown-players' };
  const game = await findArchivedGame(ref, possible, fetcher);
  return game ? { status: 'found', game } : { status: 'not-archived' };
}

/** Jogadores e data de uma partida, pelo endpoint que a própria página do chess.com usa. */
export interface GameHeaders {
  white: string;
  black: string;
  date?: Date;
}

/**
 * Descobre quem jogou uma partida a partir do id, para saber em qual arquivo
 * procurar. Usa o endpoint interno da página do chess.com, que não é API
 * pública e pode mudar: quem chama precisa ter um plano B.
 */
export async function fetchGameHeaders(
  ref: { kind: GameKind; id: string },
  fetcher = defaultFetcher,
): Promise<GameHeaders | null> {
  try {
    const data = await getJson<{ game?: { pgnHeaders?: Record<string, string> } }>(
      `https://www.chess.com/callback/${ref.kind}/game/${ref.id}`,
      fetcher,
    );
    const headers = data.game?.pgnHeaders;
    if (!headers?.White || !headers.Black) return null;
    const date = headers.Date ? new Date(`${headers.Date.replace(/\./g, '-')}T00:00:00Z`) : undefined;
    return {
      white: headers.White.toLowerCase(),
      black: headers.Black.toLowerCase(),
      date: date && !Number.isNaN(date.getTime()) ? date : undefined,
    };
  } catch {
    return null;
  }
}
