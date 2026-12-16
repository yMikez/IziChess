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
import { Button, LinkButton } from '../ui/Button';
import { HouseIcon, PuzzlePieceIcon, TargetIcon } from '../ui/icons';
import { Card, PageHeader } from '../ui/Layout';
import { AccuracyTrend } from './AccuracyTrend';
import { formatDate, formatPercent, RESULT_LABELS } from './format';
import { RecordBar } from './RecordBar';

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
      <PageHeader
        title="Seu perfil"
        onBack={onBack}
        subtitle={
          state.status === 'ready'
            ? `${state.username} · ${state.profile.games.length} ${state.profile.games.length === 1 ? 'partida analisada' : 'partidas analisadas'}`
            : 'Padrões das suas partidas analisadas'
        }
      />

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
    <div className="flex items-center gap-4 rounded-card border border-line bg-surface p-5">
      <CoachAvatar coach={coach} mood={mood} size={64} decorative />
      <p className="min-w-0 flex-1 text-md text-fg">{children}</p>
      <LinkButton href="#/" size="sm" icon={HouseIcon}>
        Início
      </LinkButton>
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
      <section className="flex items-start gap-4 rounded-card border border-line bg-surface p-5">
        <CoachAvatar coach={coachId} mood={highlights.length ? 'thinking' : 'happy'} size={72} decorative />
        <div className="min-w-0 flex-1 space-y-2 text-md text-fg">
          {highlights.length ? (
            highlights.map((item) => <p key={item.kind}>{item.text}</p>)
          ) : (
            <p>Nada se repete o bastante para virar padrão. Com mais partidas analisadas, o retrato fica mais fiel.</p>
          )}
          {habitText && <p className="border-l-2 border-line pl-3 text-muted">{habitText}</p>}
          {profile.games.length < MIN_GAMES * 3 && highlights.length > 0 && (
            <p className="text-sm text-subtle">
              Com {profile.games.length} {profile.games.length === 1 ? 'partida' : 'partidas'} isto ainda é um rascunho:
              analise mais em lote para confirmar.
            </p>
          )}
          <div className="flex flex-wrap gap-2 pt-1">
            {totalMistakes > 0 && (
              <LinkButton variant="primary" size="sm" href="#/treino" icon={TargetIcon}>
                Treino do dia
              </LinkButton>
            )}
            {habit && (
              <LinkButton size="sm" href={`#/temas/${THEME_FOR_MISTAKE[habit]}`} icon={PuzzlePieceIcon}>
                Problemas de {PUZZLE_THEMES[THEME_FOR_MISTAKE[habit]].label.toLowerCase()}
              </LinkButton>
            )}
          </div>
        </div>
      </section>

      <div className="grid grid-cols-2 gap-3 half:grid-cols-4">
        <Tile label="Partidas" value={String(overall.games)} />
        <Tile label="Placar" value={formatPercent(overall.score)} detail="dos pontos">
          <RecordBar record={overall.record} />
        </Tile>
        <Tile label="Precisão média" value={formatPercent(overall.accuracy)} />
        <Tile
          label="Erros por partida"
          value={(totalMistakes / overall.games).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}
          detail="erros, erros graves e chances perdidas"
        />
      </div>

      <TrendCard games={profile.games} onOpen={onOpen} />

      <div className="grid gap-5 half:grid-cols-2">
        <Card title="Precisão por fase">
          <ul className="space-y-3">
            {(Object.keys(PHASE_LABELS) as GamePhase[]).map((phase) => {
              const item = profile.phases[phase];
              return (
                <li key={phase}>
                  <div className="mb-1 flex items-baseline justify-between text-sm">
                    <span className="text-fg">{PHASE_LABELS[phase]}</span>
                    <span className="font-num text-muted">
                      {formatPercent(item.accuracy)}
                      <span className="ml-2 font-sans text-xs text-subtle">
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
            <p className="text-sm text-subtle">Nenhum erro, erro grave ou chance perdida. Bonito!</p>
          ) : (
            <ul className="space-y-3">
              {profile.mistakes.slice(0, 6).map((item) => (
                <li key={item.kind}>
                  <div className="mb-1 flex items-baseline justify-between gap-2 text-sm">
                    <span className="min-w-0 flex-1 text-fg">
                      {MISTAKE_LABELS[item.kind]}
                      <a
                        href={`#/temas/${THEME_FOR_MISTAKE[item.kind]}`}
                        className="ml-2 text-xs text-muted underline decoration-subtle underline-offset-2 hover:text-fg hover:decoration-fg"
                        title={`Problemas de ${PUZZLE_THEMES[THEME_FOR_MISTAKE[item.kind]].label.toLowerCase()}`}
                      >
                        treinar
                      </a>
                    </span>
                    <span className="font-num text-muted">
                      {item.count}
                      <span className="ml-2 text-xs text-subtle">{formatPercent(item.share * 100)}</span>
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
              <tr className="text-left text-xs text-subtle">
                <th className="py-1 font-normal">Ritmo</th>
                <th className="py-1 text-right font-normal">Partidas</th>
                <th className="py-1 text-right font-normal">Placar (V·E·D)</th>
                <th className="py-1 text-right font-normal">Pontos</th>
                <th className="py-1 text-right font-normal">Precisão</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line font-num">
              {profile.timeClasses.map((group) => (
                <tr key={group.timeClass}>
                  <td className="py-1.5 font-sans text-fg">{TIME_CLASS_NAMES[group.timeClass]}</td>
                  <td className="py-1.5 text-right text-muted">{group.games}</td>
                  <td className="py-1.5 text-right">
                    <RecordBar record={group.record} compact />
                  </td>
                  <td className="py-1.5 text-right text-muted">{formatPercent(group.score)}</td>
                  <td className="py-1.5 text-right text-muted">{formatPercent(group.accuracy)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  );
}

function Tile({ label, value, detail, children }: { label: string; value: string; detail?: string; children?: ReactNode }) {
  return (
    <div className="rounded-card border border-line bg-surface p-4">
      <div className="text-xs text-subtle">{label}</div>
      <div className="mt-1 font-num text-xl font-semibold text-fg">{value}</div>
      {detail && <div className="mt-0.5 text-xs text-subtle">{detail}</div>}
      {children && <div className="mt-3">{children}</div>}
    </div>
  );
}

/** Barra fina 0–100 (ou fração do maior valor), a mesma cor para tudo: só magnitude. */
function Bar({ fraction }: { fraction: number }) {
  return (
    <div className="h-2 overflow-hidden rounded-full bg-surface-2">
      <div className="h-full origin-left rounded-full bg-series" style={{ transform: `scaleX(${Math.max(0, Math.min(1, fraction))})` }} />
    </div>
  );
}

function TrendCard({ games, onOpen }: { games: GameFacts[]; onOpen: (game: GameFacts) => void }) {
  const [table, setTable] = useState(false);
  const toggle = (
    <Button size="sm" variant="ghost" onClick={() => setTable((value) => !value)}>
      {table ? 'Ver gráfico' : 'Ver tabela'}
    </Button>
  );
  return (
    <Card title="Precisão partida a partida" action={toggle}>
      {table ? (
        <div className="max-h-80 overflow-y-auto">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-surface">
              <tr className="text-left text-xs text-subtle">
                <th className="py-1 font-normal">Data</th>
                <th className="py-1 font-normal">Adversário</th>
                <th className="py-1 font-normal">Resultado</th>
                <th className="hidden py-1 font-normal half:table-cell">Abertura</th>
                <th className="py-1 text-right font-normal">Precisão</th>
                <th className="py-1 text-right font-normal">Erros</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {[...games].reverse().map((game) => (
                <tr key={game.key} onClick={() => onOpen(game)} className="cursor-pointer hover:bg-surface-2">
                  <td className="py-1.5 font-num text-muted">{formatDate(game.date)}</td>
                  <td className="py-1.5 text-fg">
                    <span className={`mr-1.5 inline-block size-2.5 rounded-chip border border-subtle ${game.color === 'w' ? 'bg-ivory' : 'bg-canvas'}`} title={game.color === 'w' ? 'Brancas' : 'Pretas'} />
                    {game.opponent}
                  </td>
                  <td className="py-1.5 text-muted">{RESULT_LABELS[game.result]}</td>
                  <td className="hidden max-w-48 truncate py-1.5 text-subtle half:table-cell">{game.opening ?? '–'}</td>
                  <td className="py-1.5 text-right font-num text-fg">{formatPercent(game.accuracy)}</td>
                  <td className="py-1.5 text-right font-num text-muted">{game.mistakes.length}</td>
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
      <Button size="sm" variant="ghost" onClick={() => setAll((value) => !value)}>
        {all ? 'Ver menos' : `Ver todas (${profile.openings.length})`}
      </Button>
    ) : undefined;
  return (
    <Card title="Aberturas" action={more}>
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-xs text-subtle">
            <th className="py-1 font-normal">Abertura</th>
            <th className="py-1 font-normal">Cor</th>
            <th className="py-1 text-right font-normal">Partidas</th>
            <th className="py-1 text-right font-normal">Placar (V·E·D)</th>
            <th className="py-1 text-right font-normal">Pontos</th>
            <th className="py-1 text-right font-normal">Precisão</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {shown.map((opening) => {
            const note =
              opening.games >= MIN_GAMES && opening.score >= 60
                ? { text: 'vai bem', tone: 'text-success' }
                : opening.games >= MIN_GAMES && opening.score <= 40
                  ? { text: 'atenção', tone: 'text-danger' }
                  : undefined;
            return (
              <tr key={`${opening.color}|${opening.name}`}>
                <td className="py-1.5 text-fg">
                  {opening.name}
                  {note && <span className={`ml-2 text-xs ${note.tone}`}>{note.text}</span>}
                </td>
                <td className="py-1.5 text-subtle">{opening.color === 'w' ? 'Brancas' : 'Pretas'}</td>
                <td className="py-1.5 text-right font-num text-muted">{opening.games}</td>
                <td className="py-1.5 text-right">
                  <RecordBar record={opening.record} compact />
                </td>
                <td className="py-1.5 text-right font-num text-muted">{formatPercent(opening.score)}</td>
                <td className="py-1.5 text-right font-num text-muted">{formatPercent(opening.accuracy)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </Card>
  );
}
