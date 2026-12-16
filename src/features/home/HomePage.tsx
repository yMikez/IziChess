import { useState } from 'react';
import { SAMPLE_GAMES } from '../../lib/chess/sample-games';
import { saveBatch } from '../../lib/batch/queue';
import { ChessComGames } from './ChessComGames';
import { RecentAnalyses } from './RecentAnalyses';
import { TrainingCard } from './TrainingCard';
import { CoachPicker } from '../coach/CoachPicker';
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
        <a
          href="#/perfil"
          className="shrink-0 rounded-lg border border-stone-700 px-3 py-1.5 text-sm text-stone-200 hover:border-stone-500"
        >
          Seu perfil
        </a>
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

      <div className="mt-6">
        <CoachPicker />
      </div>

      <footer className="mt-8 text-center text-xs text-stone-500">
        <a href="#/lab" className="hover:text-stone-300">
          Laboratório do motor
        </a>
      </footer>
    </div>
  );
}
