import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { HABITS } from '../../lib/coach/coaches';
import { PHASE_LABELS, type GamePhase } from '../../lib/coach/moments';
import { savedUsername } from '../../lib/chesscom/settings';
import { loadProfile } from '../../lib/profile/load';
import {
  MISTAKE_LABELS,
  MIN_GAMES,
  profileHighlights,
  TIME_CLASS_NAMES,
  type GameFacts,
  type Profile,
} from '../../lib/profile/profile';
import { saveWeakThemes } from '../../lib/training/puzzles';
import { PUZZLE_THEMES, THEME_FOR_MISTAKE, weakThemes } from '../../lib/training/themes';
import { useCoach } from '../coach/useCoach';
import { CoachAvatar } from '../mascot/CoachAvatar';
import { AccuracyTrend } from './AccuracyTrend';
import { formatDate, formatPercent, RESULT_LABELS, recordText } from './format';

interface ProfilePageProps {
  onOpenPgn: (pgn: string) => void;
  onBack: () => void;
}

type State =
  | { status: 'no-user' }
  | { status: 'loading'; done: number; total: number }
  | { status: 'error'; message: string }
  | { status: 'ready'; username: string; profile: Profile };

interface ProfileReport {
  status: State['status'];
  games?: number;
  highlights?: string[];
  mistakes?: Array<[string, number]>;
  openings?: number;
}

declare global {
  interface Window {
    __izichessProfile?: ProfileReport;
  }
}

/** Barra fina 0–100 (ou fração do maior valor), a mesma cor para tudo: só magnitude. */
const BAR = '#338ced';
const OPENINGS_SHOWN = 8;

/** Padrões entre as partidas analisadas de quem treina. */
export function ProfilePage({ onOpenPgn, onBack }: ProfilePageProps) {
  const [coach] = useCoach();
  const [state, setState] = useState<State>(() =>
    savedUsername() ? { status: 'loading', done: 0, total: 0 } : { status: 'no-user' },
  );

  useEffect(() => {
    const username = savedUsername();
    if (!username) return;
    let active = true;
    loadProfile(username, (done, total) => active && setState({ status: 'loading', done, total }))
      .then((profile) => {
        if (!active) return;
        if (profile.games.length) saveWeakThemes(weakThemes(profile.mistakes));
        setState({ status: 'ready', username, profile });
      })
      .catch((error: Error) => active && setState({ status: 'error', message: error.message }));
    return () => {
      active = false;
    };
  }, []);

  const highlights = useMemo(() => (state.status === 'ready' ? profileHighlights(state.profile) : []), [state]);

  useEffect(() => {
    window.__izichessProfile =
      state.status === 'ready'
        ? {
            status: state.status,
            games: state.profile.games.length,
            highlights: highlights.map((item) => item.text),
            mistakes: state.profile.mistakes.map((item) => [item.kind, item.count]),
            openings: state.profile.openings.length,
          }
        : { status: state.status };
  }, [state, highlights]);

  const open = (game: GameFacts) => onOpenPgn(game.pgn);

  return (
    <div className="mx-auto max-w-4xl px-6 py-8">
      <header className="mb-6 flex items-center gap-4">
        <button
          type="button"
          onClick={onBack}
          className="rounded-lg border border-stone-700 px-3 py-1.5 text-sm text-stone-300 hover:border-stone-500"
        >
          ← Voltar
        </button>
        <div className="min-w-0 flex-1">
          <h1 className="text-lg font-semibold text-stone-50">Seu perfil</h1>
          <p className="text-sm text-stone-400">
            {state.status === 'ready'
              ? `${state.username} · ${state.profile.games.length} ${state.profile.games.length === 1 ? 'partida analisada' : 'partidas analisadas'}`
              : 'Padrões das suas partidas analisadas'}
          </p>
        </div>
      </header>

      {state.status === 'no-user' && (
        <Notice coach={coach.id} mood="thinking">
          Para montar o seu perfil, o IziChess precisa saber quem é você no chess.com. Busque suas partidas na página
          inicial: o usuário fica salvo.
        </Notice>
      )}
      {state.status === 'loading' && (
        <Notice coach={coach.id} mood="analyzing">
          Lendo suas partidas{state.total ? `… ${state.done} de ${state.total}` : '…'}
        </Notice>
      )}
      {state.status === 'error' && (
        <Notice coach={coach.id} mood="worried">
          Não deu para ler as análises salvas: {state.message}
        </Notice>
      )}
      {state.status === 'ready' && state.profile.games.length === 0 && (
        <Notice coach={coach.id} mood="sleeping">
          Ainda não há partidas suas analisadas. Na página inicial, em "Suas partidas do chess.com", use "Analisar as
          últimas partidas de uma vez" e volte aqui.
        </Notice>
      )}

      {state.status === 'ready' && state.profile.games.length > 0 && (
        <ProfileView profile={state.profile} highlights={highlights} coachId={coach.id} onOpen={open} />
      )}
    </div>
  );
}

function Notice({ coach, mood, children }: { coach: Parameters<typeof CoachAvatar>[0]['coach']; mood: Parameters<typeof CoachAvatar>[0]['mood']; children: ReactNode }) {
  return (
    <div className="flex items-center gap-4 rounded-2xl border border-stone-800 bg-stone-900 p-5">
      <CoachAvatar coach={coach} mood={mood} size={64} decorative />
      <p className="min-w-0 flex-1 text-sm text-stone-200">{children}</p>
      <a href="#/" className="rounded-lg border border-stone-700 px-3 py-1.5 text-sm text-stone-200 hover:border-stone-500">
        Início
      </a>
    </div>
  );
}

function ProfileView({
  profile,
  highlights,
  coachId,
  onOpen,
}: {
  profile: Profile;
  highlights: ReturnType<typeof profileHighlights>;
  coachId: Parameters<typeof CoachAvatar>[0]['coach'];
  onOpen: (game: GameFacts) => void;
}) {
  const { overall } = profile;
  const totalMistakes = profile.mistakes.reduce((sum, item) => sum + item.count, 0);
  const habit = highlights.find((item) => item.mistake)?.mistake;
  const habitText = habit ? HABITS[habit] : undefined;

  return (
    <div className="space-y-5">
      <section className="flex items-start gap-4 rounded-2xl border border-amber-400/30 bg-stone-900 p-5">
        <CoachAvatar coach={coachId} mood={highlights.length ? 'thinking' : 'happy'} size={72} decorative />
        <div className="min-w-0 flex-1 space-y-2 text-sm text-stone-200">
          {highlights.length ? (
            highlights.map((item) => <p key={item.kind}>{item.text}</p>)
          ) : (
            <p>Nada se repete o bastante para virar padrão. Com mais partidas analisadas, o retrato fica mais fiel.</p>
          )}
          {habitText && <p className="text-amber-200">{habitText}</p>}
          {profile.games.length < MIN_GAMES * 3 && highlights.length > 0 && (
            <p className="text-stone-400">
              Com {profile.games.length} {profile.games.length === 1 ? 'partida' : 'partidas'} isto ainda é um rascunho:
              analise mais em lote para confirmar.
            </p>
          )}
          <div className="flex flex-wrap gap-2 pt-1">
            {totalMistakes > 0 && (
              <a href="#/treino" className="rounded-lg bg-amber-400 px-3 py-1.5 text-sm font-semibold text-stone-900 hover:bg-amber-300">
                Treino do dia
              </a>
            )}
            {habit && (
              <a
                href={`#/temas/${THEME_FOR_MISTAKE[habit]}`}
                className="rounded-lg border border-amber-400/50 px-3 py-1.5 text-sm text-amber-200 hover:border-amber-300"
              >
                Problemas de {PUZZLE_THEMES[THEME_FOR_MISTAKE[habit]].label.toLowerCase()}
              </a>
            )}
          </div>
        </div>
      </section>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Tile label="Partidas" value={String(overall.games)} />
        <Tile label="Placar" value={recordText(overall.record)} detail={`${formatPercent(overall.score)} dos pontos`} />
        <Tile label="Precisão média" value={formatPercent(overall.accuracy)} />
        <Tile
          label="Erros por partida"
          value={(totalMistakes / overall.games).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}
          detail="erros, erros graves e chances perdidas"
        />
      </div>

      <TrendCard games={profile.games} onOpen={onOpen} />

      <div className="grid gap-5 md:grid-cols-2">
        <Card title="Precisão por fase">
          <ul className="space-y-3">
            {(Object.keys(PHASE_LABELS) as GamePhase[]).map((phase) => {
              const item = profile.phases[phase];
              return (
                <li key={phase}>
                  <div className="mb-1 flex items-baseline justify-between text-sm">
                    <span className="text-stone-200">{PHASE_LABELS[phase]}</span>
                    <span className="text-stone-300 tabular-nums">
                      {formatPercent(item.accuracy)}
                      <span className="ml-2 text-xs text-stone-500">
                        {item.games} {item.games === 1 ? 'partida' : 'partidas'} · {item.mistakes}{' '}
                        {item.mistakes === 1 ? 'erro' : 'erros'}
                      </span>
                    </span>
                  </div>
                  <Bar fraction={(item.accuracy ?? 0) / 100} />
                </li>
              );
            })}
          </ul>
        </Card>

        <Card title="Erros que mais se repetem">
          {profile.mistakes.length === 0 ? (
            <p className="text-sm text-stone-400">Nenhum erro, erro grave ou chance perdida. Bonito!</p>
          ) : (
            <ul className="space-y-3">
              {profile.mistakes.slice(0, 6).map((item) => (
                <li key={item.kind}>
                  <div className="mb-1 flex items-baseline justify-between gap-2 text-sm">
                    <span className="min-w-0 flex-1 text-stone-200">
                      {MISTAKE_LABELS[item.kind]}
                      <a
                        href={`#/temas/${THEME_FOR_MISTAKE[item.kind]}`}
                        className="ml-2 text-xs text-amber-300 hover:text-amber-200"
                        title={`Problemas de ${PUZZLE_THEMES[THEME_FOR_MISTAKE[item.kind]].label.toLowerCase()}`}
                      >
                        treinar
                      </a>
                    </span>
                    <span className="text-stone-300 tabular-nums">
                      {item.count}
                      <span className="ml-2 text-xs text-stone-500">{formatPercent(item.share * 100)}</span>
                    </span>
                  </div>
                  <Bar fraction={item.count / profile.mistakes[0]!.count} />
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <OpeningsCard profile={profile} />

      {profile.timeClasses.length > 0 && (
        <Card title="Por ritmo">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-stone-500">
                <th className="py-1 font-normal">Ritmo</th>
                <th className="py-1 text-right font-normal">Partidas</th>
                <th className="py-1 text-right font-normal">Placar</th>
                <th className="py-1 text-right font-normal">Pontos</th>
                <th className="py-1 text-right font-normal">Precisão</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-800 tabular-nums">
              {profile.timeClasses.map((group) => (
                <tr key={group.timeClass}>
                  <td className="py-1.5 text-stone-200">{TIME_CLASS_NAMES[group.timeClass]}</td>
                  <td className="py-1.5 text-right text-stone-300">{group.games}</td>
                  <td className="py-1.5 text-right text-stone-300">{recordText(group.record)}</td>
                  <td className="py-1.5 text-right text-stone-300">{formatPercent(group.score)}</td>
                  <td className="py-1.5 text-right text-stone-300">{formatPercent(group.accuracy)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  );
}

function Tile({ label, value, detail }: { label: string; value: string; detail?: string }) {
  return (
    <div className="rounded-2xl border border-stone-800 bg-stone-900 p-4">
      <div className="text-xs text-stone-400">{label}</div>
      <div className="mt-1 text-2xl font-semibold text-stone-50 tabular-nums">{value}</div>
      {detail && <div className="mt-0.5 text-xs text-stone-500">{detail}</div>}
    </div>
  );
}

function Card({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-stone-800 bg-stone-900 p-5">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="text-base font-semibold text-stone-50">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

function Bar({ fraction }: { fraction: number }) {
  return (
    <div className="h-2 rounded-full bg-stone-800">
      <div className="h-full rounded-full" style={{ width: `${Math.max(0, Math.min(1, fraction)) * 100}%`, backgroundColor: BAR }} />
    </div>
  );
}

function TrendCard({ games, onOpen }: { games: GameFacts[]; onOpen: (game: GameFacts) => void }) {
  const [table, setTable] = useState(false);
  const toggle = (
    <button
      type="button"
      onClick={() => setTable((value) => !value)}
      className="rounded-lg border border-stone-700 px-2.5 py-1 text-xs text-stone-300 hover:border-stone-500"
    >
      {table ? 'Ver gráfico' : 'Ver tabela'}
    </button>
  );
  return (
    <Card title="Precisão partida a partida" action={toggle}>
      {table ? (
        <div className="max-h-80 overflow-y-auto">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-stone-900">
              <tr className="text-left text-xs text-stone-500">
                <th className="py-1 font-normal">Data</th>
                <th className="py-1 font-normal">Adversário</th>
                <th className="py-1 font-normal">Resultado</th>
                <th className="hidden py-1 font-normal sm:table-cell">Abertura</th>
                <th className="py-1 text-right font-normal">Precisão</th>
                <th className="py-1 text-right font-normal">Erros</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-800 tabular-nums">
              {[...games].reverse().map((game) => (
                <tr key={game.key} onClick={() => onOpen(game)} className="cursor-pointer hover:bg-stone-800/70">
                  <td className="py-1.5 text-stone-300">{formatDate(game.date)}</td>
                  <td className="py-1.5 text-stone-200">
                    <span className={`mr-1.5 inline-block size-2.5 rounded-sm border border-stone-500 ${game.color === 'w' ? 'bg-stone-100' : 'bg-stone-950'}`} title={game.color === 'w' ? 'Brancas' : 'Pretas'} />
                    {game.opponent}
                  </td>
                  <td className="py-1.5 text-stone-300">{RESULT_LABELS[game.result]}</td>
                  <td className="hidden max-w-48 truncate py-1.5 text-stone-400 sm:table-cell">{game.opening ?? '–'}</td>
                  <td className="py-1.5 text-right text-stone-200">{formatPercent(game.accuracy)}</td>
                  <td className="py-1.5 text-right text-stone-300">{game.mistakes.length}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <AccuracyTrend games={games} onOpen={onOpen} />
      )}
    </Card>
  );
}

function OpeningsCard({ profile }: { profile: Profile }) {
  const [all, setAll] = useState(false);
  if (profile.openings.length === 0) return null;
  const shown = all ? profile.openings : profile.openings.slice(0, OPENINGS_SHOWN);
  const more =
    profile.openings.length > OPENINGS_SHOWN ? (
      <button
        type="button"
        onClick={() => setAll((value) => !value)}
        className="rounded-lg border border-stone-700 px-2.5 py-1 text-xs text-stone-300 hover:border-stone-500"
      >
        {all ? 'Ver menos' : `Ver todas (${profile.openings.length})`}
      </button>
    ) : undefined;
  return (
    <Card title="Aberturas" action={more}>
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-xs text-stone-500">
            <th className="py-1 font-normal">Abertura</th>
            <th className="py-1 font-normal">Cor</th>
            <th className="py-1 text-right font-normal">Partidas</th>
            <th className="py-1 text-right font-normal">Placar</th>
            <th className="py-1 text-right font-normal">Pontos</th>
            <th className="py-1 text-right font-normal">Precisão</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-stone-800 tabular-nums">
          {shown.map((opening) => {
            const note =
              opening.games >= MIN_GAMES && opening.score >= 60
                ? { text: 'vai bem', tone: 'text-emerald-300' }
                : opening.games >= MIN_GAMES && opening.score <= 40
                  ? { text: 'atenção', tone: 'text-rose-300' }
                  : undefined;
            return (
              <tr key={`${opening.color}|${opening.name}`}>
                <td className="py-1.5 text-stone-200">
                  {opening.name}
                  {note && <span className={`ml-2 text-xs ${note.tone}`}>{note.text}</span>}
                </td>
                <td className="py-1.5 text-stone-400">{opening.color === 'w' ? 'Brancas' : 'Pretas'}</td>
                <td className="py-1.5 text-right text-stone-300">{opening.games}</td>
                <td className="py-1.5 text-right text-stone-300">{recordText(opening.record)}</td>
                <td className="py-1.5 text-right text-stone-300">{formatPercent(opening.score)}</td>
                <td className="py-1.5 text-right text-stone-300">{formatPercent(opening.accuracy)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </Card>
  );
}
