import { useCallback, useEffect, useMemo, useState } from 'react';
import { flushSync } from 'react-dom';
import { EngineLab } from '../../features/engine-lab/EngineLab';
import { HomePage } from '../../features/home/HomePage';
import { ChessComImport } from '../../features/import/ChessComImport';
import { ReviewPage } from '../../features/review/ReviewPage';
import { TrainingPage } from '../../features/training/TrainingPage';
import { BatchPage } from '../../features/batch/BatchPage';
import { ProfilePage } from '../../features/profile/ProfilePage';
import { PuzzlesPage } from '../../features/puzzles/PuzzlesPage';
import { AboutPage } from '../../features/settings/AboutPage';
import { SettingsPage } from '../../features/settings/SettingsPage';
import { parsePgn } from '../../lib/chess/game';
import { SAMPLE_GAMES } from '../../lib/chess/sample-games';
import type { GameKind } from '../../lib/chesscom/api';
import { savedUsername } from '../../lib/chesscom/settings';
import { isPuzzleTheme, type PuzzleTheme } from '../../lib/training/themes';
import { REDUCED_MOTION_QUERY } from '../../features/ui/useMediaQuery';

type Route =
  | { name: 'home' | 'review' | 'lab' }
  | { name: 'chesscom'; kind: GameKind; id: string }
  | { name: 'training'; gameKey?: string }
  | { name: 'batch' }
  | { name: 'profile' | 'settings' | 'about' }
  | { name: 'puzzles'; theme?: PuzzleTheme };

/** PGN da partida aberta, para a revisão sobreviver a um recarregamento da aba. */
const CURRENT_PGN_KEY = 'izichess:current-pgn';

function currentRoute(): Route {
  if (new URLSearchParams(location.search).has('bench')) return { name: 'lab' };
  const hash = location.hash.replace(/^#\/?/, '');
  // #/chesscom/live/123: partida vinda do botão na página do chess.com.
  const chessCom = /^chesscom\/(live|daily)\/(\d+)/.exec(hash);
  if (chessCom) return { name: 'chesscom', kind: chessCom[1] as GameKind, id: chessCom[2]! };
  if (hash.startsWith('lab')) return { name: 'lab' };
  // #/treino (todos os exercícios) ou #/treino/<gameKey> (os de uma partida).
  const training = /^treino(?:\/([0-9a-f]{64}))?$/.exec(hash);
  if (training) return { name: 'training', gameKey: training[1] };
  if (hash === 'lote') return { name: 'batch' };
  if (hash === 'perfil') return { name: 'profile' };
  if (hash === 'config') return { name: 'settings' };
  if (hash === 'sobre') return { name: 'about' };
  // #/temas (lista) ou #/temas/<tema> (problemas de um tema).
  const puzzles = /^temas(?:\/([a-z-]+))?$/.exec(hash);
  if (puzzles) return { name: 'puzzles', theme: isPuzzleTheme(puzzles[1]) ? puzzles[1] : undefined };
  if (hash.startsWith('review')) return { name: 'review' };
  return { name: 'home' };
}

/** O lado do usuário salvo, se a partida é dele: o tabuleiro abre desse lado e o coach comenta o resultado. */
function userSide(headers: Record<string, string>): 'white' | 'black' | undefined {
  const user = savedUsername()?.toLowerCase();
  if (!user) return undefined;
  if (headers.White?.toLowerCase() === user) return 'white';
  if (headers.Black?.toLowerCase() === user) return 'black';
  return undefined;
}

/** ?sample=<id> abre uma partida de exemplo direto na revisão (usado pela validação automática). */
function samplePgnFromUrl(): string | null {
  const id = new URLSearchParams(location.search).get('sample');
  return SAMPLE_GAMES.find((game) => game.id === id)?.pgn ?? null;
}

export function App() {
  const [route, setRoute] = useState<Route>(currentRoute);
  const [pgn, setPgn] = useState<string | null>(() => samplePgnFromUrl() ?? sessionStorage.getItem(CURRENT_PGN_KEY));

  useEffect(() => {
    // Troca de tela com um fade curto (View Transitions), menos com movimento reduzido.
    const onHashChange = () => {
      const next = currentRoute();
      if (!document.startViewTransition || matchMedia(REDUCED_MOTION_QUERY).matches) {
        setRoute(next);
        return;
      }
      document.startViewTransition(() => flushSync(() => setRoute(next)));
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const game = useMemo(() => {
    if (!pgn) return null;
    try {
      return parsePgn(pgn);
    } catch {
      return null;
    }
  }, [pgn]);

  /** Abre a partida na revisão. Devolve uma mensagem de erro se o PGN for inválido. */
  const openPgn = useCallback((text: string): string | null => {
    try {
      const parsed = parsePgn(text);
      if (parsed.positions.length < 2) return 'Essa partida não tem lances.';
    } catch (error) {
      return (error as Error).message;
    }
    sessionStorage.setItem(CURRENT_PGN_KEY, text);
    setPgn(text);
    location.hash = '#/review';
    return null;
  }, []);

  const goHome = () => (location.hash = '#/');
  if (route.name === 'lab') return <EngineLab onBack={goHome} />;
  if (route.name === 'chesscom') {
    return <ChessComImport key={route.id} kind={route.kind} id={route.id} onOpenPgn={openPgn} onBack={goHome} />;
  }
  if (route.name === 'batch') {
    return <BatchPage onOpenPgn={(text) => void openPgn(text)} onBack={goHome} />;
  }
  if (route.name === 'puzzles') {
    return <PuzzlesPage key={route.theme ?? 'all'} theme={route.theme} onBack={() => (location.hash = route.theme ? '#/temas' : '#/')} />;
  }
  if (route.name === 'settings') return <SettingsPage onBack={goHome} />;
  // A página Sobre abre do início e das configurações: volta para de onde veio.
  if (route.name === 'about') return <AboutPage onBack={() => (history.length > 1 ? history.back() : goHome())} />;
  if (route.name === 'profile') {
    return <ProfilePage onOpenPgn={(text) => void openPgn(text)} onBack={goHome} />;
  }
  if (route.name === 'training') {
    return <TrainingPage key={route.gameKey ?? 'all'} gameKey={route.gameKey} onBack={() => (location.hash = route.gameKey ? '#/review' : '#/')} />;
  }
  if (route.name === 'review' && game && pgn) {
    return <ReviewPage key={pgn} game={game} pgn={pgn} side={userSide(game.headers)} onBack={goHome} />;
  }
  return <HomePage onOpenPgn={openPgn} />;
}
