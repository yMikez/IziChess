import { useState } from 'react';
import { SAMPLE_GAMES } from '../../lib/chess/sample-games';
import { saveBatch } from '../../lib/batch/queue';
import { ChessComGames } from './ChessComGames';
import { RecentAnalyses } from './RecentAnalyses';
import { TrainingCard } from './TrainingCard';
import { CoachFigure } from '../coach/CoachFigure';
import { Button, IconLink, LinkButton } from '../ui/Button';
import { GearSixIcon, MagnifyingGlassIcon, UserIcon } from '../ui/icons';
import { Card } from '../ui/Layout';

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
        <CoachFigure coach="pocoto" pose="ola" size={72} decorative />
        <div className="min-w-0 flex-1">
          <h1 className="font-title text-xl text-fg">IziChess</h1>
          <p className="text-md text-subtle">Revise suas partidas com o Stockfish e aprenda com cada lance.</p>
        </div>
        <nav className="flex shrink-0 items-center gap-2" aria-label="Navegação">
          <LinkButton href="#/perfil" icon={UserIcon}>
            Seu perfil
          </LinkButton>
          <IconLink href="#/config" label="Configurações" icon={GearSixIcon} />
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
      {importError && <p className="mt-2 text-sm text-danger">{importError}</p>}

      <Card
        className="mt-6"
        title="Colar um PGN"
        description="Qualquer partida terminada, de qualquer site. No chess.com: menu da partida, Compartilhar, PGN."
      >
        <textarea
          aria-label="PGN da partida"
          className="h-40 w-full rounded-chip border border-line bg-surface-2 px-3 py-2 font-num text-sm text-fg placeholder:text-subtle"
          placeholder={'[Event "Live Chess"]\n...\n1. e4 e5 2. Nf3 Nc6 ...'}
          value={pgn}
          onChange={(event) => setPgn(event.target.value)}
        />
        {error && <p className="mt-2 text-sm text-danger">{error}</p>}
        <Button variant="primary" icon={MagnifyingGlassIcon} className="mt-3" disabled={!pgn.trim()} onClick={() => open(pgn)}>
          Analisar
        </Button>

        <div className="mt-6 border-t border-line pt-4">
          <p className="mb-2 text-sm text-subtle">Ou veja um exemplo:</p>
          <div className="flex flex-wrap gap-2">
            {SAMPLE_GAMES.map((game) => (
              <Button key={game.id} size="sm" onClick={() => open(game.pgn)}>
                {game.title}
              </Button>
            ))}
          </div>
        </div>
      </Card>

      <footer className="mt-8 flex flex-wrap justify-center gap-1 text-sm">
        {[
          ['#/config', 'Configurações'],
          ['#/sobre', 'Sobre e privacidade'],
          ['#/lab', 'Laboratório do motor'],
        ].map(([href, label]) => (
          <a key={href} href={href} className="inline-flex min-h-9 items-center rounded-chip px-3 text-subtle hover:text-fg">
            {label}
          </a>
        ))}
      </footer>
    </div>
  );
}
