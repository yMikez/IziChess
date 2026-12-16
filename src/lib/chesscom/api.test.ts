import { describe, expect, it } from 'vitest';
import {
  ChessComError,
  endReason,
  fetchArchiveMonths,
  fetchGameHeaders,
  fetchMonthGames,
  findArchivedGame,
  locateGame,
  monthsAround,
  normalizeUsername,
  outcomeFor,
  parseGameUrl,
  type Fetcher,
} from './api';

const PGN = '[Event "Live Chess"]\n[White "Alice"]\n[Black "Bob"]\n[Result "1-0"]\n\n1. e4 e5 2. Qh5 Nc6 3. Bc4 Nf6 4. Qxf7# 1-0';

function rawGame(id: number, overrides: Record<string, unknown> = {}) {
  return {
    url: `https://www.chess.com/game/live/${id}`,
    pgn: PGN,
    time_control: '180',
    time_class: 'blitz',
    end_time: 1_700_000_000 + id,
    rated: true,
    rules: 'chess',
    white: { username: 'Alice', rating: 1500, result: 'win' },
    black: { username: 'Bob', rating: 1480, result: 'checkmated' },
    eco: 'https://www.chess.com/openings/Italian-Game-Two-Knights',
    ...overrides,
  };
}

/** Fetcher falso: responde por URL e anota as chamadas. */
function fakeFetcher(routes: Record<string, unknown | number>) {
  const calls: string[] = [];
  const fetcher: Fetcher = async (url) => {
    calls.push(url);
    const body = routes[url];
    if (body === undefined) return new Response('not found', { status: 404 });
    if (typeof body === 'number') return new Response('', { status: body });
    return new Response(JSON.stringify(body), { status: 200 });
  };
  return { fetcher, calls };
}

const archiveOf = (user: string, y: number, m: number) =>
  `https://api.chess.com/pub/player/${user}/games/${y}/${String(m).padStart(2, '0')}`;

describe('normalizeUsername', () => {
  it('aceita nome, @nome e link do perfil', () => {
    expect(normalizeUsername('  Hikaru ')).toBe('hikaru');
    expect(normalizeUsername('@MagnusCarlsen')).toBe('magnuscarlsen');
    expect(normalizeUsername('https://www.chess.com/member/Some_User-1')).toBe('some_user-1');
  });

  it('recusa o que não é usuário', () => {
    expect(normalizeUsername('')).toBeNull();
    expect(normalizeUsername('ab')).toBeNull();
    expect(normalizeUsername('nome com espaço')).toBeNull();
    expect(normalizeUsername('../etc')).toBeNull();
  });
});

describe('parseGameUrl', () => {
  it('reconhece partidas ao vivo, diárias, análise e o formato antigo', () => {
    expect(parseGameUrl('https://www.chess.com/game/live/123456789')).toEqual({ kind: 'live', id: '123456789' });
    expect(parseGameUrl('https://www.chess.com/game/daily/987?tab=review')).toEqual({ kind: 'daily', id: '987' });
    expect(parseGameUrl('https://www.chess.com/analysis/game/live/42?tab=analysis')).toEqual({ kind: 'live', id: '42' });
    expect(parseGameUrl('https://www.chess.com/live/game/555')).toEqual({ kind: 'live', id: '555' });
  });

  it('ignora outras páginas', () => {
    expect(parseGameUrl('https://www.chess.com/home')).toBeNull();
    expect(parseGameUrl('https://www.chess.com/play/online')).toBeNull();
  });
});

describe('resultado', () => {
  it('traduz o código do chess.com', () => {
    expect(outcomeFor({ username: 'a', rating: 1, result: 'win' })).toBe('win');
    expect(outcomeFor({ username: 'a', rating: 1, result: 'repetition' })).toBe('draw');
    expect(outcomeFor({ username: 'a', rating: 1, result: 'timeout' })).toBe('loss');
  });
});

describe('fetchArchiveMonths', () => {
  it('lista os meses do mais recente para o mais antigo', async () => {
    const { fetcher } = fakeFetcher({
      'https://api.chess.com/pub/player/alice/games/archives': {
        archives: [archiveOf('alice', 2025, 11), archiveOf('alice', 2025, 12), archiveOf('alice', 2026, 1)],
      },
    });
    const months = await fetchArchiveMonths('alice', fetcher);
    expect(months.map((m) => `${m.year}-${m.month}`)).toEqual(['2026-1', '2025-12', '2025-11']);
  });

  it('explica quando o usuário não existe', async () => {
    const { fetcher } = fakeFetcher({});
    await expect(fetchArchiveMonths('ninguem', fetcher)).rejects.toThrow('Não achei o usuário "ninguem"');
  });

  it('explica o limite de requisições', async () => {
    const { fetcher } = fakeFetcher({ 'https://api.chess.com/pub/player/alice/games/archives': 429 });
    await expect(fetchArchiveMonths('alice', fetcher)).rejects.toBeInstanceOf(ChessComError);
  });
});

describe('fetchMonthGames', () => {
  it('converte, filtra variantes e ordena da mais recente', async () => {
    const { fetcher } = fakeFetcher({
      [archiveOf('alice', 2026, 1)]: {
        games: [
          rawGame(1),
          rawGame(3),
          rawGame(2, { rules: 'chess960' }),
          rawGame(4, { pgn: undefined }),
          rawGame(5, { url: 'https://www.chess.com/game/daily/5', time_class: 'daily' }),
        ],
      },
    });
    const games = await fetchMonthGames({ username: 'alice', year: 2026, month: 1 }, fetcher);
    expect(games.map((g) => `${g.kind}/${g.id}`)).toEqual(['daily/5', 'live/3', 'live/1']);
    const live = games[1]!;
    expect(live.opening).toBe('Italian Game Two Knights');
    expect(live.endTime).toBe((1_700_000_000 + 3) * 1000);
    expect(endReason(live)).toBe('xeque-mate');
  });

  it('mês sem partidas vira lista vazia', async () => {
    const { fetcher } = fakeFetcher({});
    expect(await fetchMonthGames({ username: 'alice', year: 2026, month: 2 }, fetcher)).toEqual([]);
  });
});

describe('findArchivedGame', () => {
  it('acha a partida no mês seguinte quando ela virou o mês', async () => {
    const { fetcher, calls } = fakeFetcher({
      [archiveOf('alice', 2026, 1)]: { games: [rawGame(1)] },
      [archiveOf('alice', 2026, 2)]: { games: [rawGame(77)] },
    });
    const months = monthsAround(new Date('2026-01-31T23:50:00Z'), 'alice');
    const game = await findArchivedGame({ kind: 'live', id: '77' }, months, fetcher);
    expect(game?.id).toBe('77');
    expect(calls).toHaveLength(2);
  });

  it('não confunde partida ao vivo com diária de mesmo número', async () => {
    const { fetcher } = fakeFetcher({ [archiveOf('alice', 2026, 1)]: { games: [rawGame(9)] } });
    const months = [{ username: 'alice', year: 2026, month: 1 }];
    expect(await findArchivedGame({ kind: 'daily', id: '9' }, months, fetcher)).toBeNull();
  });

  it('devolve null para partida que não está no arquivo (em andamento)', async () => {
    const { fetcher } = fakeFetcher({ [archiveOf('alice', 2026, 1)]: { games: [rawGame(1)] } });
    const months = [{ username: 'alice', year: 2026, month: 1 }];
    expect(await findArchivedGame({ kind: 'live', id: '2' }, months, fetcher)).toBeNull();
  });
});

describe('locateGame', () => {
  const now = new Date('2026-02-10T12:00:00Z');

  it('usa os jogadores e a data do chess.com para ir direto ao mês certo', async () => {
    const { fetcher, calls } = fakeFetcher({
      'https://www.chess.com/callback/live/game/77': {
        game: { pgnHeaders: { White: 'Alice', Black: 'Bob', Date: '2026.01.31' } },
      },
      [archiveOf('alice', 2026, 2)]: { games: [rawGame(77)] },
    });
    const result = await locateGame({ kind: 'live', id: '77' }, null, fetcher, now);
    expect(result.status === 'found' && result.game.id).toBe('77');
    expect(calls).toEqual([
      'https://www.chess.com/callback/live/game/77',
      archiveOf('alice', 2026, 1),
      archiveOf('alice', 2026, 2),
    ]);
  });

  it('procura no arquivo do usuário salvo quando ele jogou de pretas', async () => {
    const { fetcher, calls } = fakeFetcher({
      'https://www.chess.com/callback/live/game/77': {
        game: { pgnHeaders: { White: 'Alice', Black: 'Bob', Date: '2026.02.09' } },
      },
      [archiveOf('bob', 2026, 2)]: { games: [rawGame(77)] },
    });
    const result = await locateGame({ kind: 'live', id: '77' }, 'bob', fetcher, now);
    expect(result.status === 'found' && result.game.id).toBe('77');
    // Fevereiro é o mês atual: não pede março, que ainda não existe.
    expect(calls).toEqual(['https://www.chess.com/callback/live/game/77', archiveOf('bob', 2026, 2)]);
  });

  it('sem o endpoint interno, cai para as partidas recentes do usuário salvo', async () => {
    const { fetcher } = fakeFetcher({ [archiveOf('alice', 2026, 1)]: { games: [rawGame(5)] } });
    const result = await locateGame({ kind: 'live', id: '5' }, 'alice', fetcher, now);
    expect(result.status === 'found' && result.game.id).toBe('5');
  });

  it('partida fora do arquivo (em andamento) não é encontrada', async () => {
    const { fetcher } = fakeFetcher({ [archiveOf('alice', 2026, 2)]: { games: [rawGame(5)] } });
    expect(await locateGame({ kind: 'live', id: '6' }, 'alice', fetcher, now)).toEqual({ status: 'not-archived' });
  });

  it('sem pistas de quem jogou, desiste', async () => {
    const { fetcher, calls } = fakeFetcher({});
    expect(await locateGame({ kind: 'live', id: '5' }, null, fetcher, now)).toEqual({ status: 'unknown-players' });
    expect(calls).toHaveLength(1);
  });
});

describe('fetchGameHeaders', () => {
  it('lê jogadores e data', async () => {
    const { fetcher } = fakeFetcher({
      'https://www.chess.com/callback/live/game/42': {
        game: { pgnHeaders: { White: 'Alice', Black: 'Bob', Date: '2026.01.31' } },
      },
    });
    const headers = await fetchGameHeaders({ kind: 'live', id: '42' }, fetcher);
    expect(headers).toEqual({ white: 'alice', black: 'bob', date: new Date('2026-01-31T00:00:00Z') });
  });

  it('devolve null se o endpoint mudar ou falhar', async () => {
    const { fetcher } = fakeFetcher({ 'https://www.chess.com/callback/live/game/42': { outro: 'formato' } });
    expect(await fetchGameHeaders({ kind: 'live', id: '42' }, fetcher)).toBeNull();
    expect(await fetchGameHeaders({ kind: 'live', id: '43' }, fetcher)).toBeNull();
  });
});
