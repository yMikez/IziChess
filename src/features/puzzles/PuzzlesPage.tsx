import { useEffect, useMemo, useState } from 'react';
import { savedUsername } from '../../lib/chesscom/settings';
import { loadProfile } from '../../lib/profile/load';
import {
  loadPuzzleProgress,
  loadPuzzles,
  nextPuzzle,
  recordResult,
  savedWeakThemes,
  savePuzzleProgress,
  saveWeakThemes,
  themeStats,
  type Puzzle,
  type PuzzleProgress,
  type PuzzleSet,
} from '../../lib/training/puzzles';
import { PUZZLE_THEME_ORDER, PUZZLE_THEMES, weakThemes, type PuzzleTheme } from '../../lib/training/themes';
import { useCoach } from '../coach/useCoach';
import { CoachFigure, Figure } from '../coach/CoachFigure';
import { Button, LinkButton } from '../ui/Button';
import { ArrowLeftIcon, PuzzlePieceIcon } from '../ui/icons';
import { ProgressBar } from '../ui/Layout';
import { stagger } from '../ui/motion';
import { PuzzleView } from './PuzzleView';
import type { SessionResult } from '../training/TrainingPanel';

interface PuzzlesPageProps {
  theme?: PuzzleTheme;
  onBack: () => void;
}

interface PuzzlesReport {
  theme?: PuzzleTheme;
  puzzle?: { id: string; fen: string; moves: string[]; rating: number };
  rating: number;
  session: { solved: number; failed: number };
  weak: PuzzleTheme[];
}

declare global {
  interface Window {
    __izichessPuzzles?: PuzzlesReport;
  }
}

/** Problemas do Lichess por tema: a lista de temas ou uma sessão de um tema. */
export function PuzzlesPage({ theme, onBack }: PuzzlesPageProps) {
  const [set, setSet] = useState<PuzzleSet | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState<PuzzleProgress>(loadPuzzleProgress);
  const [weak, setWeak] = useState<PuzzleTheme[]>(savedWeakThemes);

  useEffect(() => {
    loadPuzzles().then(setSet, (reason: Error) => setError(reason.message));
  }, []);

  // Os pontos fracos vêm do perfil: recalcula quando há usuário salvo.
  useEffect(() => {
    const username = savedUsername();
    if (!username) return;
    let active = true;
    loadProfile(username)
      .then((profile) => {
        if (!active || profile.games.length === 0) return;
        const themes = weakThemes(profile.mistakes);
        saveWeakThemes(themes);
        setWeak(themes);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  const update = (next: PuzzleProgress) => {
    setProgress(next);
    savePuzzleProgress(next);
  };

  return (
    <div className={`mx-auto px-6 py-6 ${theme ? 'max-w-[1300px]' : 'max-w-4xl'}`}>
      <header className="mb-5 flex flex-wrap items-center gap-x-4 gap-y-2">
        <Button variant="ghost" size="sm" icon={ArrowLeftIcon} onClick={onBack} className="-ml-2">
          Voltar
        </Button>
        <div className="min-w-0 flex-1">
          <h1 className="font-title text-xl font-extrabold text-fg">{theme ? PUZZLE_THEMES[theme].label : 'Problemas por tema'}</h1>
          <p className="text-sm text-subtle">
            {theme ? PUZZLE_THEMES[theme].description : 'Problemas do banco do Lichess, no seu nível. Comece pelos seus pontos fracos.'}
          </p>
        </div>
        <div className="text-right">
          <div className="text-xs text-subtle">Seu nível nos problemas</div>
          <div className="font-num text-lg font-semibold text-fg">{progress.rating}</div>
        </div>
      </header>

      {error && <p className="text-sm text-danger">Não deu para carregar os problemas: {error}</p>}
      {!set && !error && <p className="text-sm text-subtle">Carregando os problemas…</p>}
      {set && !theme && <ThemeGrid set={set} progress={progress} weak={weak} />}
      {set && theme && <Session key={theme} theme={theme} puzzles={set[theme]} progress={progress} weak={weak} onProgress={update} />}
    </div>
  );
}

function ThemeGrid({ set, progress, weak }: { set: PuzzleSet; progress: PuzzleProgress; weak: PuzzleTheme[] }) {
  const [coach] = useCoach();
  const ordered = [...weak, ...PUZZLE_THEME_ORDER.filter((theme) => !weak.includes(theme))];

  useEffect(() => {
    window.__izichessPuzzles = { rating: progress.rating, session: { solved: 0, failed: 0 }, weak };
  }, [progress, weak]);

  return (
    <>
      <div className="mb-5 flex items-center gap-4 rounded-card border border-line bg-surface p-4">
        <CoachFigure coach={coach.id} pose={weak.length ? 'dica' : 'neutro'} size={56} decorative />
        <p className="min-w-0 flex-1 text-md text-fg">
          {weak.length
            ? `Pelas suas partidas, comece por ${weak.map((theme) => PUZZLE_THEMES[theme].label.toLowerCase()).join(', ').replace(/, ([^,]*)$/, ' e $1')}: são os erros que mais se repetem.`
            : 'Analise algumas partidas suas e abra o seu perfil: os temas dos erros que mais se repetem aparecem primeiro aqui.'}
        </p>
      </div>
      <ul className="grid gap-3 half:grid-cols-2 full:grid-cols-3">
        {ordered.map((theme, index) => {
          const stats = themeStats(set[theme], progress);
          return (
            <li key={theme} className="anim-rise" style={stagger(index)}>
              <a
                href={`#/temas/${theme}`}
                className="press block h-full rounded-card border border-line bg-surface p-4 hover:border-subtle hover:bg-surface-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <h2 className="font-title text-md font-extrabold text-fg">{PUZZLE_THEMES[theme].label}</h2>
                  {weak.includes(theme) && (
                    <span className="shrink-0 rounded-chip border border-line px-2 py-0.5 text-xs font-semibold text-muted">
                      ponto fraco
                    </span>
                  )}
                </div>
                <p className="mt-1 text-sm text-subtle">{PUZZLE_THEMES[theme].description}</p>
                <ProgressBar className="mt-3" value={stats.solved / stats.total} label={`${PUZZLE_THEMES[theme].label}: resolvidos`} />
                <p className="mt-1.5 text-xs text-subtle">
                  <span className="font-num">{stats.solved}</span> de <span className="font-num">{stats.total}</span> resolvidos
                  {stats.tried > stats.solved && ` · ${stats.tried - stats.solved} a rever`}
                </p>
              </a>
            </li>
          );
        })}
      </ul>
      <p className="mt-6 text-center text-sm text-subtle">
        Problemas do banco aberto do Lichess (domínio público, CC0).
      </p>
    </>
  );
}

function Session({
  theme,
  puzzles,
  progress,
  weak,
  onProgress,
}: {
  theme: PuzzleTheme;
  puzzles: Puzzle[];
  progress: PuzzleProgress;
  weak: PuzzleTheme[];
  onProgress: (progress: PuzzleProgress) => void;
}) {
  const [seen, setSeen] = useState<Set<string>>(() => new Set());
  const [current, setCurrent] = useState<Puzzle | undefined>(() => nextPuzzle(puzzles, progress));
  const [results, setResults] = useState<SessionResult[]>([]);
  const session = useMemo(
    () => ({
      solved: results.filter((result) => result === 'ok').length,
      failed: results.filter((result) => result === 'fail').length,
    }),
    [results],
  );
  const [delta, setDelta] = useState<number | null>(null);

  useEffect(() => {
    window.__izichessPuzzles = {
      theme,
      puzzle: current && { id: current.id, fen: current.fen, moves: current.moves, rating: current.rating },
      rating: progress.rating,
      session,
      weak,
    };
  }, [theme, current, progress, session, weak]);

  const footer = useMemo(() => {
    if (!current) return undefined;
    const parts = [`Problema ${current.id} do Lichess · rating ${current.rating}`];
    if (delta !== null) parts.push(`nível ${delta >= 0 ? '+' : '−'}${Math.abs(delta)}`);
    return parts.join(' · ');
  }, [current, delta]);

  if (!current) {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center py-16 text-center">
        <Figure art="elenco/rei-pulando" size={144} alt="" className="mb-4" />
        <h2 className="font-title text-lg font-extrabold text-fg">Você passou por todos os problemas deste tema!</h2>
        <p className="mt-2 text-md text-muted">Os que errou voltam em alguns dias. Enquanto isso, que tal outro tema?</p>
        <LinkButton variant="primary" href="#/temas" icon={PuzzlePieceIcon} className="mt-6">
          Ver os temas
        </LinkButton>
      </div>
    );
  }

  return (
    <PuzzleView
      key={current.id}
      puzzle={current}
      footer={footer}
      results={results}
      onResult={(ok) => {
        const next = recordResult(progress, current, ok);
        setDelta(next.rating - progress.rating);
        onProgress(next);
        setResults((current) => [...current, ok ? 'ok' : 'fail']);
      }}
      onNext={() => {
        const exclude = new Set(seen).add(current.id);
        setSeen(exclude);
        setDelta(null);
        setCurrent(nextPuzzle(puzzles, loadPuzzleProgress(), { exclude }));
      }}
    />
  );
}
