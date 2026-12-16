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
import { Button } from '../ui/Button';
import { CheckIcon, MagnifyingGlassIcon, StackIcon } from '../ui/icons';
import { Card } from '../ui/Layout';
import { stagger } from '../ui/motion';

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
    <Card title="Suas partidas do chess.com" description="Só aparecem partidas terminadas, direto do arquivo público do chess.com.">

      <form
        className="flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          void search(input);
        }}
      >
        <input
          aria-label="Usuário do chess.com"
          className="min-h-10 min-w-0 flex-1 rounded-chip border border-line bg-surface-2 px-3 text-md text-fg placeholder:text-subtle"
          placeholder="seu usuário do chess.com"
          autoComplete="off"
          spellCheck={false}
          value={input}
          onChange={(event) => setInput(event.target.value)}
        />
        <Button type="submit" variant="primary" icon={MagnifyingGlassIcon} disabled={!input.trim() || loading}>
          Buscar
        </Button>
      </form>

      {error && <p className="mt-3 text-sm text-danger">{error}</p>}

      {list && games.length === 0 && !loading && (
        <p className="mt-4 text-sm text-subtle">Nenhuma partida de xadrez clássico no arquivo de {list.username}.</p>
      )}

      {fresh.length > 0 && list && (
        <div className="mt-4 flex flex-wrap items-center gap-2 rounded-card border border-line bg-surface-2 px-3 py-2 text-sm text-fg">
          <span>
            {fresh.length === 1
              ? '1 partida nova desde a última análise.'
              : `${fresh.length >= MAX_FRESH ? `${MAX_FRESH} ou mais` : fresh.length} partidas novas desde a última análise.`}
          </span>
          <Button
            variant="primary"
            size="sm"
            icon={StackIcon}
            className="ml-auto"
            disabled={loading}
            onClick={() => onAnalyzeBatch(toBatch(fresh, list.username))}
          >
            {fresh.length === 1 ? 'Analisar a nova' : `Analisar as ${Math.min(fresh.length, MAX_FRESH)} novas`}
          </Button>
        </div>
      )}

      {games.length > 0 && list && (
        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-4 text-sm text-muted">
          <span>Analisar as últimas</span>
          <select
            aria-label="Quantas partidas analisar"
            value={batchSize}
            onChange={(event) => setBatchSize(Number(event.target.value))}
            className="min-h-9 rounded-chip border border-line bg-surface-2 px-2 font-num text-fg"
          >
            {BATCH_SIZES.map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </select>
          <span>partidas de uma vez</span>
          <Button
            size="sm"
            icon={StackIcon}
            className="ml-auto"
            disabled={loading}
            onClick={() => void analyzeLatest()}
            title="Uma por vez, com o motor completo. As já analisadas só ganham os exercícios."
          >
            Analisar em lote
          </Button>
        </div>
      )}

      {games.length > 0 && list && (
        <ul className="mt-3 divide-y divide-line overflow-hidden rounded-card border border-line">
          {games.map((game, index) => (
            <li key={gameId(game)} className="anim-rise" style={stagger(index)}>
              <GameRow game={game} username={list.username} analyzed={analyzed.has(gameId(game))} onOpen={() => onOpen(game)} />
            </li>
          ))}
        </ul>
      )}

      {loading && <p className="mt-3 text-sm text-subtle">Buscando no chess.com…</p>}

      {hasMore && !loading && (
        <Button size="sm" className="mt-3" onClick={() => void showMore()}>
          Mostrar mais
        </Button>
      )}
    </Card>
  );
}

const OUTCOME_STYLES: Record<Outcome, { label: string; className: string }> = {
  win: { label: 'Vitória', className: 'border-win/60 text-win' },
  loss: { label: 'Derrota', className: 'border-loss/60 text-loss' },
  draw: { label: 'Empate', className: 'border-draw/60 text-draw' },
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
      className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-surface-2 focus-visible:bg-surface-2"
    >
      <span className={`w-20 shrink-0 rounded-chip border px-2 py-1 text-center text-xs font-semibold ${outcome.className}`}>
        {outcome.label}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2 text-sm text-fg">
          <span
            aria-label={playedWhite ? 'Você jogou de brancas' : 'Você jogou de pretas'}
            className={`inline-block size-2.5 shrink-0 rounded-full ring-1 ring-subtle ${playedWhite ? 'bg-ivory' : 'bg-canvas'}`}
          />
          <span className="truncate">
            vs <span className="font-medium">{opponent.username}</span>{' '}
            <span className="font-num text-subtle">({opponent.rating})</span>
          </span>
        </span>
        <span className="mt-0.5 block truncate text-xs text-subtle">
          {[game.opening, reason].filter(Boolean).join(' · ')}
        </span>
      </span>
      <span className="shrink-0 text-right text-xs text-subtle">
        <span className="block text-muted">
          {TIME_CLASS_LABELS[game.timeClass] ?? game.timeClass} · {formatTimeControl(game.timeControl)}
        </span>
        <span className="block">
          {analyzed && (
            <span className="mr-1.5 inline-flex items-center gap-1 text-success" title="Já analisada: abre na hora">
              <CheckIcon size={13} aria-hidden />
              analisada ·
            </span>
          )}
          {formatWhen(game.endTime)}
        </span>
      </span>
    </button>
  );
}
