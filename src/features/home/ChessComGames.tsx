import { useCallback, useEffect, useRef, useState } from 'react';
import {
  endReason,
  fetchArchiveMonths,
  fetchMonthGames,
  normalizeUsername,
  outcomeFor,
  type ArchiveMonth,
  type GameSummary,
  type Outcome,
} from '../../lib/chesscom/api';
import { formatTimeControl, formatWhen, TIME_CLASS_LABELS } from '../../lib/chesscom/format';
import { savedUsername, saveUsername } from '../../lib/chesscom/settings';
import { freshItems, MAX_FRESH, type BatchItem } from '../../lib/batch/queue';
import { analysisStore } from '../../lib/storage/analyses';

const PAGE = 15;

interface ChessComGamesProps {
  onOpen: (game: GameSummary) => void;
  /** Manda as partidas mais recentes para a análise em lote. */
  onAnalyzeBatch: (items: BatchItem[]) => void;
}

const BATCH_SIZES = [5, 10, 20, 50];
const gameId = (game: GameSummary) => `${game.kind}/${game.id}`;

/** "vs Fulano (1600) · Blitz 3+2 · há 2 h". */
function batchTitle(game: GameSummary, username: string): string {
  const opponent = game.white.username.toLowerCase() === username ? game.black : game.white;
  const clock = `${TIME_CLASS_LABELS[game.timeClass] ?? game.timeClass} ${formatTimeControl(game.timeControl)}`;
  return `vs ${opponent.username} (${opponent.rating}) · ${clock} · ${formatWhen(game.endTime)}`;
}

interface ListState {
  username: string;
  months: ArchiveMonth[];
  /** Próximo mês a buscar em `months`. */
  nextMonth: number;
  games: GameSummary[];
}

export function ChessComGames({ onOpen, onAnalyzeBatch }: ChessComGamesProps) {
  const [batchSize, setBatchSize] = useState(10);
  const [input, setInput] = useState(() => savedUsername() ?? '');
  const [list, setList] = useState<ListState | null>(null);
  const [visible, setVisible] = useState(PAGE);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Ignora respostas de uma busca que já foi substituída por outra.
  const requestId = useRef(0);
  // Partidas do chess.com que já têm análise salva ("live/123").
  const [analyzed, setAnalyzed] = useState<ReadonlySet<string>>(new Set());

  useEffect(() => {
    let active = true;
    analysisStore()
      .chessComIds()
      .then((ids) => active && setAnalyzed(ids))
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  /** Busca meses até ter pelo menos `wanted` partidas (ou acabar o arquivo). */
  const fill = useCallback(async (state: ListState, wanted: number, id: number): Promise<ListState | null> => {
    let { nextMonth, games } = state;
    while (games.length < wanted && nextMonth < state.months.length) {
      const more = await fetchMonthGames(state.months[nextMonth]!);
      if (id !== requestId.current) return null;
      games = [...games, ...more];
      nextMonth++;
    }
    return { ...state, nextMonth, games };
  }, []);

  const search = useCallback(
    async (raw: string) => {
      const username = normalizeUsername(raw);
      if (!username) {
        setError('Digite um usuário válido do chess.com.');
        return;
      }
      const id = ++requestId.current;
      setLoading(true);
      setError(null);
      setList(null);
      setVisible(PAGE);
      try {
        const months = await fetchArchiveMonths(username);
        if (id !== requestId.current) return;
        const filled = await fill({ username, months, nextMonth: 0, games: [] }, PAGE, id);
        if (!filled) return;
        saveUsername(username);
        setInput(username);
        setList(filled);
      } catch (caught) {
        if (id === requestId.current) setError((caught as Error).message);
      } finally {
        if (id === requestId.current) setLoading(false);
      }
    },
    [fill],
  );

  const showMore = async () => {
    if (!list) return;
    const wanted = visible + PAGE;
    setVisible(wanted);
    if (list.games.length >= wanted || list.nextMonth >= list.months.length) return;
    const id = ++requestId.current;
    setLoading(true);
    setError(null);
    try {
      const filled = await fill(list, wanted, id);
      if (filled) setList(filled);
    } catch (caught) {
      if (id === requestId.current) setError((caught as Error).message);
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  };

  const toBatch = (games: GameSummary[], username: string): BatchItem[] =>
    games.map((game) => ({ id: gameId(game), title: batchTitle(game, username), pgn: game.pgn }));

  /** Busca as N partidas mais recentes (pode precisar de mais meses) e manda para o lote. */
  const analyzeLatest = async () => {
    if (!list) return;
    const id = ++requestId.current;
    setLoading(true);
    setError(null);
    try {
      const filled = await fill(list, batchSize, id);
      if (!filled) return;
      setList(filled);
      onAnalyzeBatch(toBatch(filled.games.slice(0, batchSize), filled.username));
    } catch (caught) {
      if (id === requestId.current) setError((caught as Error).message);
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  };

  // Com um usuário salvo, já abre a lista.
  useEffect(() => {
    const saved = savedUsername();
    if (saved) void search(saved);
  }, [search]);

  const games = list?.games.slice(0, visible) ?? [];
  const fresh = list ? freshItems(list.games, (game) => analyzed.has(gameId(game))) : [];
  const hasMore = list !== null && (list.games.length > visible || list.nextMonth < list.months.length);

  return (
    <section className="rounded-2xl border border-stone-800 bg-stone-900 p-6">
      <h2 className="mb-1 text-lg font-semibold text-stone-50">Suas partidas do chess.com</h2>
      <p className="mb-4 text-sm text-stone-400">Só aparecem partidas terminadas, direto do arquivo público do chess.com.</p>

      <form
        className="flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          void search(input);
        }}
      >
        <input
          aria-label="Usuário do chess.com"
          className="min-w-0 flex-1 rounded-lg border border-stone-700 bg-stone-800 px-3 py-2 text-stone-100 placeholder:text-stone-500"
          placeholder="seu usuário do chess.com"
          autoComplete="off"
          spellCheck={false}
          value={input}
          onChange={(event) => setInput(event.target.value)}
        />
        <button
          type="submit"
          disabled={!input.trim() || loading}
          className="rounded-lg bg-amber-400 px-5 py-2 font-semibold text-stone-900 hover:bg-amber-300 disabled:opacity-40"
        >
          Buscar
        </button>
      </form>

      {error && <p className="mt-3 text-sm text-rose-300">{error}</p>}

      {list && games.length === 0 && !loading && (
        <p className="mt-4 text-sm text-stone-400">Nenhuma partida de xadrez clássico no arquivo de {list.username}.</p>
      )}

      {fresh.length > 0 && list && (
        <div className="mt-4 flex flex-wrap items-center gap-2 rounded-xl border border-amber-400/30 bg-amber-400/5 px-3 py-2 text-sm text-stone-200">
          <span>
            {fresh.length === 1
              ? '1 partida nova desde a última análise.'
              : `${fresh.length >= MAX_FRESH ? `${MAX_FRESH} ou mais` : fresh.length} partidas novas desde a última análise.`}
          </span>
          <button
            type="button"
            disabled={loading}
            onClick={() => onAnalyzeBatch(toBatch(fresh, list.username))}
            className="ml-auto rounded-lg bg-amber-400 px-3 py-1.5 font-semibold text-stone-900 hover:bg-amber-300 disabled:opacity-40"
          >
            {fresh.length === 1 ? 'Analisar a nova' : `Analisar as ${Math.min(fresh.length, MAX_FRESH)} novas`}
          </button>
        </div>
      )}

      {games.length > 0 && list && (
        <div className="mt-4 flex flex-wrap items-center gap-2 rounded-xl border border-stone-800 bg-stone-950/40 px-3 py-2 text-sm text-stone-300">
          <span>Analisar as últimas</span>
          <select
            aria-label="Quantas partidas analisar"
            value={batchSize}
            onChange={(event) => setBatchSize(Number(event.target.value))}
            className="rounded-md border border-stone-700 bg-stone-800 px-2 py-1 text-stone-100"
          >
            {BATCH_SIZES.map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </select>
          <span>partidas de uma vez</span>
          <button
            type="button"
            disabled={loading}
            onClick={() => void analyzeLatest()}
            className="ml-auto rounded-lg border border-amber-400/50 px-3 py-1.5 text-amber-200 hover:border-amber-300 disabled:opacity-40"
            title="Uma por vez, com o motor completo. As já analisadas só ganham os exercícios."
          >
            Analisar em lote
          </button>
        </div>
      )}

      {games.length > 0 && list && (
        <ul className="mt-3 divide-y divide-stone-800 overflow-hidden rounded-xl border border-stone-800">
          {games.map((game) => (
            <li key={gameId(game)}>
              <GameRow game={game} username={list.username} analyzed={analyzed.has(gameId(game))} onOpen={() => onOpen(game)} />
            </li>
          ))}
        </ul>
      )}

      {loading && <p className="mt-3 text-sm text-stone-400">Buscando no chess.com…</p>}

      {hasMore && !loading && (
        <button
          type="button"
          onClick={() => void showMore()}
          className="mt-3 rounded-lg border border-stone-700 px-3 py-1.5 text-sm text-stone-300 hover:border-stone-500"
        >
          Mostrar mais
        </button>
      )}
    </section>
  );
}

const OUTCOME_STYLES: Record<Outcome, { label: string; className: string }> = {
  win: { label: 'Vitória', className: 'bg-emerald-950 text-emerald-300 ring-emerald-800' },
  loss: { label: 'Derrota', className: 'bg-rose-950 text-rose-300 ring-rose-900' },
  draw: { label: 'Empate', className: 'bg-stone-800 text-stone-300 ring-stone-700' },
};

interface GameRowProps {
  game: GameSummary;
  username: string;
  /** Já tem análise salva: abre na hora. */
  analyzed: boolean;
  onOpen: () => void;
}

function GameRow({ game, username, analyzed, onOpen }: GameRowProps) {
  const playedWhite = game.white.username.toLowerCase() === username;
  const me = playedWhite ? game.white : game.black;
  const opponent = playedWhite ? game.black : game.white;
  const outcome = OUTCOME_STYLES[outcomeFor(me)];
  const reason = endReason(game);

  return (
    <button
      type="button"
      onClick={onOpen}
      className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-stone-800/70 focus-visible:bg-stone-800/70"
    >
      <span className={`w-20 shrink-0 rounded-md px-2 py-1 text-center text-xs font-semibold ring-1 ${outcome.className}`}>
        {outcome.label}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2 text-sm text-stone-100">
          <span
            aria-label={playedWhite ? 'Você jogou de brancas' : 'Você jogou de pretas'}
            className={`inline-block size-2.5 shrink-0 rounded-full ring-1 ring-stone-500 ${playedWhite ? 'bg-stone-100' : 'bg-stone-950'}`}
          />
          <span className="truncate">
            vs <span className="font-medium">{opponent.username}</span>{' '}
            <span className="text-stone-400">({opponent.rating})</span>
          </span>
        </span>
        <span className="mt-0.5 block truncate text-xs text-stone-400">
          {[game.opening, reason].filter(Boolean).join(' · ')}
        </span>
      </span>
      <span className="shrink-0 text-right text-xs text-stone-400">
        <span className="block text-stone-300">
          {TIME_CLASS_LABELS[game.timeClass] ?? game.timeClass} · {formatTimeControl(game.timeControl)}
        </span>
        <span className="block">
          {analyzed && (
            <span className="mr-1.5 text-emerald-400" title="Já analisada: abre na hora">
              ✓ analisada ·
            </span>
          )}
          {formatWhen(game.endTime)}
        </span>
      </span>
    </button>
  );
}
