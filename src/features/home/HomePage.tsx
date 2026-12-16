import { useState } from 'react';
import { SAMPLE_GAMES } from '../../lib/chess/sample-games';
import { saveBatch } from '../../lib/batch/queue';
import { ChessComGames } from './ChessComGames';
import { RecentAnalyses } from './RecentAnalyses';
import { TrainingCard } from './TrainingCard';
import { Pocoto } from '../mascot/Pocoto';

interface HomePageProps {
  onOpenPgn: (pgn: string) => string | null;
}

export function HomePage({ onOpenPgn }: HomePageProps) {
  const [pgn, setPgn] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [importError, setImportError] = useState<string | null>(null);

  const open = (text: string) => setError(onOpenPgn(text));

  return (
    <div className="mx-auto max-w-3xl px-6 py-12">
      <header className="mb-10 flex items-center gap-4">
        <Pocoto mood="happy" size={72} />
        <div className="min-w-0 flex-1">
          <h1 className="text-4xl font-bold tracking-tight text-stone-50">IziChess</h1>
          <p className="text-stone-400">Revise suas partidas com o Stockfish e aprenda com cada lance.</p>
        </div>
        <nav className="flex shrink-0 items-center gap-2">
          <a
            href="#/perfil"
            className="rounded-lg border border-stone-700 px-3 py-1.5 text-sm text-stone-200 hover:border-stone-500"
          >
            Seu perfil
          </a>
          <a
            href="#/config"
            title="Configurações"
            aria-label="Configurações"
            className="flex size-9 items-center justify-center rounded-lg border border-stone-700 text-stone-300 hover:border-stone-500 hover:text-stone-100"
          >
            <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
              <path d="M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z" />
              <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z" />
            </svg>
          </a>
        </nav>
      </header>

      <TrainingCard />
      <RecentAnalyses onOpen={(saved) => setImportError(onOpenPgn(saved))} />

      <ChessComGames
        onOpen={(game) => setImportError(onOpenPgn(game.pgn))}
        onAnalyzeBatch={(items) => {
          saveBatch(items);
          location.hash = '#/lote';
        }}
      />
      {importError && <p className="mt-2 text-sm text-rose-300">{importError}</p>}

      <section className="mt-6 rounded-2xl border border-stone-800 bg-stone-900 p-6">
        <h2 className="mb-1 text-lg font-semibold text-stone-50">Colar um PGN</h2>
        <p className="mb-4 text-sm text-stone-400">
          Qualquer partida terminada, de qualquer site. No chess.com: menu da partida → Compartilhar → PGN.
        </p>
        <textarea
          aria-label="PGN da partida"
          className="h-40 w-full rounded-lg border border-stone-700 bg-stone-800 px-3 py-2 font-mono text-xs text-stone-200 placeholder:text-stone-500"
          placeholder={'[Event "Live Chess"]\n...\n1. e4 e5 2. Nf3 Nc6 ...'}
          value={pgn}
          onChange={(event) => setPgn(event.target.value)}
        />
        {error && <p className="mt-2 text-sm text-rose-300">{error}</p>}
        <button
          type="button"
          disabled={!pgn.trim()}
          onClick={() => open(pgn)}
          className="mt-3 rounded-lg bg-amber-400 px-5 py-2.5 font-semibold text-stone-900 hover:bg-amber-300 disabled:opacity-40"
        >
          Analisar
        </button>

        <div className="mt-6 border-t border-stone-800 pt-4">
          <p className="mb-2 text-sm text-stone-400">Ou veja um exemplo:</p>
          <div className="flex flex-wrap gap-2">
            {SAMPLE_GAMES.map((game) => (
              <button
                key={game.id}
                type="button"
                onClick={() => open(game.pgn)}
                className="rounded-lg border border-stone-700 px-3 py-1.5 text-sm text-stone-300 hover:border-stone-500"
              >
                {game.title}
              </button>
            ))}
          </div>
        </div>
      </section>

      <footer className="mt-8 flex justify-center gap-4 text-xs text-stone-500">
        <a href="#/config" className="hover:text-stone-300">
          Configurações
        </a>
        <a href="#/sobre" className="hover:text-stone-300">
          Sobre e privacidade
        </a>
        <a href="#/lab" className="hover:text-stone-300">
          Laboratório do motor
        </a>
      </footer>
    </div>
  );
}
