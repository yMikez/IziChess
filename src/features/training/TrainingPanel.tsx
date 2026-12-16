import type { ReactNode } from 'react';
import type { Pose } from '../../lib/coach/poses';
import { CoachFigure } from '../coach/CoachFigure';
import { useCoach } from '../coach/useCoach';
import { BoardFrame } from '../ui/BoardFrame';
import { Button } from '../ui/Button';
import { ArrowCounterClockwiseIcon, CheckIcon, FireIcon, XIcon } from '../ui/icons';
import { FULL_QUERY, useMediaQuery } from '../ui/useMediaQuery';

/** Um exercício da sessão: resolvido de primeira (ou dentro das tentativas) ou não. */
export type SessionResult = 'ok' | 'fail';

/**
 * Treino e problemas (guia, seção 5): na tela cheia, tabuleiro e painel lado a
 * lado, o painel da altura do tabuleiro; abaixo de 1100 px, o painel vem
 * embaixo e o tabuleiro ocupa no máximo 55% da altura.
 */
export function TrainingLayout({ board, panel }: { board: ReactNode; panel: ReactNode }) {
  return (
    <div className="grid gap-6 full:grid-cols-[auto_minmax(360px,420px)] full:justify-center">
      <BoardFrame className="mx-auto aspect-square w-full max-w-[min(55vh,100%)] full:w-[min(calc(100vh-10rem),720px)] full:max-w-none">
        {board}
      </BoardFrame>
      {panel}
    </div>
  );
}

interface TrainingPanelProps {
  pose: Pose;
  /** O que o coach está comentando: quando muda, ele reage de novo. */
  moment?: string | number;
  title: string;
  /** O enunciado: de que lado você está e o que achar. */
  prompt: string;
  /** A resposta do coach à última tentativa. */
  messages: string[];
  /** Entre o texto e os botões: tentativas do exercício, a linha tocando. */
  status?: ReactNode;
  actions: ReactNode;
  results: SessionResult[];
  /** Rodapé em letra miúda: de onde veio o exercício. */
  footer?: ReactNode;
}

/** O painel ao lado do tabuleiro: o coach grande em cima, o enunciado, as ações e a sessão. */
export function TrainingPanel({ pose, moment, title, prompt, messages, status, actions, results, footer }: TrainingPanelProps) {
  const [coach] = useCoach();
  const full = useMediaQuery(FULL_QUERY);
  return (
    <section className="flex flex-col rounded-panel border-2 border-ink bg-surface p-5 shadow-cartoon">
      <div className="flow-root">
        {full ? (
          <div className="mb-3 flex justify-center">
            <CoachFigure coach={coach.id} pose={pose} size={180} moment={moment} decorative />
          </div>
        ) : (
          <CoachFigure coach={coach.id} pose={pose} size={112} moment={moment} decorative className="float-left mr-4 mb-2" />
        )}
        <div aria-live="polite">
          <h2 className="font-title text-lg font-extrabold text-fg">{title}</h2>
          <p className="mt-1 text-md text-muted">{prompt}</p>
          <div key={messages.join('|')} className="anim-fade">
            {messages.map((paragraph) => (
              <p key={paragraph} className="mt-2 text-md text-fg">
                {paragraph}
              </p>
            ))}
          </div>
        </div>
      </div>

      {status && <div className="mt-4">{status}</div>}
      <div className="mt-4 flex flex-wrap gap-2">{actions}</div>

      <div className="mt-auto pt-5">
        <SessionTrack results={results} />
        {footer && <p className="mt-3 border-t border-line pt-3 text-sm text-subtle">{footer}</p>}
      </div>
    </section>
  );
}

/**
 * Depois do exercício o tabuleiro fica livre: mexa as peças dos dois lados.
 * Com uma linha explorada, mostra a linha e o caminho de volta.
 */
export function ExploreStatus({ line, onReset }: { line: string | null; onReset: () => void }) {
  if (!line) return <p className="text-sm text-subtle">Agora o tabuleiro é seu: mexa as peças dos dois lados para explorar.</p>;
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-card border border-info/50 bg-info/10 px-3 py-2 text-sm">
      <span className="min-w-0 flex-1 text-fg">
        <span className="font-semibold">Explorando</span> · <span className="font-num text-info">{line}</span>
      </span>
      <Button size="sm" icon={ArrowCounterClockwiseIcon} onClick={onReset}>
        Voltar à posição
      </Button>
    </div>
  );
}

/** Os resultados da sessão, um selo por exercício (✓ ou ✕, nunca só a cor), e a sequência de acertos. */
export function SessionTrack({ results }: { results: SessionResult[] }) {
  const ok = results.filter((result) => result === 'ok').length;
  const streak = results.length - 1 - results.lastIndexOf('fail');
  // Muitos exercícios numa sessão: só os últimos cabem na linha.
  const shown = results.slice(-16);
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-line pt-3">
      <span className="text-xs font-semibold tracking-wide text-subtle uppercase">Nesta sessão</span>
      {results.length === 0 ? (
        <span className="text-sm text-subtle">nada ainda</span>
      ) : (
        <ol className="flex flex-wrap gap-1" aria-hidden>
          {shown.map((result, index) => (
            <li
              key={results.length - shown.length + index}
              className={`grid size-5 place-items-center rounded-full text-ink ${result === 'ok' ? 'bg-success' : 'bg-danger'}`}
            >
              {result === 'ok' ? <CheckIcon size={12} /> : <XIcon size={12} />}
            </li>
          ))}
        </ol>
      )}
      <span className="sr-only">
        {ok} {ok === 1 ? 'acerto' : 'acertos'} e {results.length - ok} com ajuda.
      </span>
      {streak >= 2 && (
        <span className="ml-auto inline-flex items-center gap-1 text-sm text-fg">
          <FireIcon size={16} weight="fill" aria-hidden />
          <span className="font-num font-semibold">{streak}</span> seguidos
        </span>
      )}
    </div>
  );
}

/** As tentativas de um exercício: ✕ em cada erro, círculo vazio nas que sobram. */
export function AttemptMarks({ misses, max, children }: { misses: number; max: number; children: ReactNode }) {
  return (
    <div className="flex items-center gap-2 text-sm text-subtle">
      <span className="flex gap-1" aria-hidden>
        {Array.from({ length: max }, (_, attempt) =>
          attempt < misses ? (
            <span key={attempt} className="grid size-4 place-items-center rounded-full bg-danger text-ink">
              <XIcon size={10} />
            </span>
          ) : (
            <span key={attempt} className="size-4 rounded-full border-2 border-line" />
          ),
        )}
      </span>
      {children}
    </div>
  );
}
