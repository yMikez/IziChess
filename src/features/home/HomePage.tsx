import { useState } from 'react';
import { SAMPLE_GAMES } from '../../lib/chess/sample-games';
import { saveBatch } from '../../lib/batch/queue';
import { ChessComGames } from './ChessComGames';
import { HomeSummary } from './HomeSummary';
import { RecentAnalyses } from './RecentAnalyses';
import { TrainingCard } from './TrainingCard';
import { artUrl } from '../../lib/coach/poses';
import { Button, buttonClass, IconLink, LinkButton } from '../ui/Button';
import { CaretDownIcon, GearSixIcon, MagnifyingGlassIcon, UserIcon } from '../ui/icons';
import { Card } from '../ui/Layout';

interface HomePageProps {
  onOpenPgn: (pgn: string) => string | null;
}

export function HomePage({ onOpenPgn }: HomePageProps) {
  const [pgn, setPgn] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [pgnOpen, setPgnOpen] = useState(false);

  const open = (text: string) => setError(onOpenPgn(text));
  const openSaved = (text: string) => setImportError(onOpenPgn(text));

  return (
    <div className="mx-auto max-w-3xl px-6 py-12">
      {/* Barra do topo (guia, seção 4): o ícone do logo e o nome em Limelight. */}
      <header className="flex items-center gap-3">
        <img src={artUrl('logo/logo-icone', 160)} alt="" width={48} height={48} className="size-12 shrink-0" />
        <h1 className="min-w-0 flex-1 font-logo text-xl text-fg">IziChess</h1>
        <nav className="flex shrink-0 items-center gap-2" aria-label="Navegação">
          <LinkButton href="#/perfil" icon={UserIcon}>
            Seu perfil
          </LinkButton>
          <IconLink href="#/config" label="Configurações" icon={GearSixIcon} />
        </nav>
      </header>
      <p className="mt-2 mb-8 text-md text-subtle">Revise suas partidas com o Stockfish e aprenda com cada lance.</p>

      {/* Ordem do guia: o resumo, as partidas e, recolhido, o PGN colado. */}
      <div className="flex flex-col gap-6">
        <HomeSummary onOpen={openSaved} />
        <TrainingCard />
        <div>
          <ChessComGames
            onOpen={(game) => openSaved(game.pgn)}
            onAnalyzeBatch={(items) => {
              saveBatch(items);
              location.hash = '#/lote';
            }}
          />
          {importError && <p className="mt-2 text-sm text-danger">{importError}</p>}
        </div>
        <RecentAnalyses onOpen={openSaved} />

        <section>
          <button
            type="button"
            onClick={() => setPgnOpen(!pgnOpen)}
            aria-expanded={pgnOpen}
            aria-controls="analisar-pgn"
            className={buttonClass('ghost', 'sm', '-ml-3')}
          >
            <CaretDownIcon aria-hidden className={pgnOpen ? 'rotate-180' : ''} />
            Analisar um PGN
          </button>
          {pgnOpen && (
            <Card
              id="analisar-pgn"
              className="mt-2"
              description="Qualquer partida terminada, de qualquer site. No chess.com: menu da partida, Compartilhar, PGN."
            >
              <textarea
                aria-label="PGN da partida"
                className="h-40 w-full rounded-chip border border-line bg-surface-2 px-3 py-2 font-code text-sm text-fg placeholder:text-subtle"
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
          )}
        </section>
      </div>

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
