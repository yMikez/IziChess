import { useEffect, useState } from 'react';
import { formatWhen } from '../../lib/chesscom/format';
import { savedUsername } from '../../lib/chesscom/settings';
import { poseForResult } from '../../lib/coach/poses';
import { homeSummary, type HomeSummary as Summary } from '../../lib/profile/home';
import { analysisStore } from '../../lib/storage/analyses';
import { CoachFigure } from '../coach/CoachFigure';
import { useCoach } from '../coach/useCoach';
import { Button } from '../ui/Button';
import { ArrowRightIcon } from '../ui/icons';
import { Sparkline } from '../ui/Sparkline';
import { OutcomeChip } from './OutcomeChip';

/** Quantas análises recentes ler para achar as últimas dez partidas de quem treina. */
const SCAN = 200;
const GAMES = 10;

const formatAccuracy = (value: number) => value.toFixed(1).replace('.', ',');

/** Só o dia ("16 de dez"), para PGNs sem a hora da partida. */
const dayFormat = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const formatDay = (ms: number) => `em ${dayFormat.format(ms).replace('.', '')}`;

type State = { status: 'loading' } | { status: 'no-user' } | { status: 'empty' } | { status: 'ready'; summary: Summary };

/**
 * O topo da tela inicial (guia, seção 5): a última partida com resultado e
 * precisão, o rating nas últimas dez e a precisão média delas.
 */
export function HomeSummary({ onOpen }: { onOpen: (pgn: string) => void }) {
  const [coach] = useCoach();
  const [state, setState] = useState<State>({ status: 'loading' });

  useEffect(() => {
    const username = savedUsername();
    if (!username) {
      setState({ status: 'no-user' });
      return;
    }
    let active = true;
    analysisStore()
      .recent(SCAN)
      .then((records) => {
        if (!active) return;
        const summary = homeSummary(records, username, GAMES);
        setState(summary ? { status: 'ready', summary } : { status: 'empty' });
      })
      .catch(() => active && setState({ status: 'empty' }));
    return () => {
      active = false;
    };
  }, []);

  if (state.status === 'loading') return null;
  if (state.status !== 'ready') {
    return (
      <section className="flex items-center gap-4 rounded-card border border-line bg-surface p-5">
        <CoachFigure coach={coach.id} pose={state.status === 'no-user' ? 'ola' : 'vazio'} size={96} decorative />
        <p className="min-w-0 flex-1 text-md text-fg">
          {state.status === 'no-user'
            ? 'Oi! Busque seu usuário em "Suas partidas do chess.com", logo abaixo, e analise uma partida: o resumo das suas últimas partidas aparece aqui.'
            : 'Nenhuma partida sua analisada ainda. Abra uma da lista abaixo, ou analise as últimas de uma vez.'}
        </p>
      </section>
    );
  }

  const { last, ratings, averageAccuracy, games } = state.summary;
  const delta = ratings.length > 1 ? ratings[ratings.length - 1]! - ratings[0]! : undefined;
  const span = games === 1 ? 'na última partida' : `nas últimas ${games} partidas`;

  return (
    <section className="rounded-card border border-line bg-surface p-5">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <CoachFigure coach={coach.id} pose={poseForResult(last.result)} size={96} decorative />
        <div className="min-w-0 flex-1">
          <h2 className="text-xs font-semibold tracking-wide text-subtle uppercase">Última partida</h2>
          <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 font-title text-lg font-extrabold text-fg">
            <OutcomeChip outcome={last.result} />
            <span className="min-w-0 truncate">vs {last.opponent}</span>
          </p>
          <p className="mt-1 text-sm text-muted">
            {last.accuracy !== undefined && (
              <>
                Sua precisão: <span className="font-num text-fg">{formatAccuracy(last.accuracy)}</span> ·{' '}
              </>
            )}
            de {last.color === 'w' ? 'brancas' : 'pretas'} · {last.exact ? formatWhen(last.playedAt) : formatDay(last.playedAt)}
          </p>
        </div>
        <Button size="sm" iconAfter={ArrowRightIcon} onClick={() => onOpen(last.pgn)}>
          Ver a revisão
        </Button>
      </div>

      <dl className="mt-4 grid gap-4 border-t border-line pt-4 half:grid-cols-2">
        <div>
          <dt className="text-sm text-muted">Rating {span}</dt>
          <dd className="mt-1 flex flex-wrap items-end gap-x-4 gap-y-2">
            {ratings.length > 0 ? (
              <>
                <span>
                  <span className="font-num text-xl font-semibold text-fg">{ratings[ratings.length - 1]}</span>
                  {delta !== undefined && (
                    <span className="ml-2 font-num text-sm text-muted">
                      {delta > 0 ? '+' : delta < 0 ? '−' : '±'}
                      {Math.abs(delta)}
                    </span>
                  )}
                </span>
                {ratings.length > 1 && <Sparkline values={ratings} label={`Rating ${span}`} />}
              </>
            ) : (
              <span className="text-sm text-subtle">sem rating nos PGNs</span>
            )}
          </dd>
        </div>
        <div className="half:border-l half:border-line half:pl-4">
          <dt className="text-sm text-muted">Precisão média {span}</dt>
          <dd className="mt-1 font-num text-xl font-semibold text-fg">
            {averageAccuracy === undefined ? '–' : formatAccuracy(averageAccuracy)}
          </dd>
        </div>
      </dl>
    </section>
  );
}
