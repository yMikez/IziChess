import { useMemo } from 'react';
import type { GameReview } from '../../lib/analysis/types';
import { formatLine, moveNumberLabel, toPtSan, uciLineToSan } from '../../lib/chess/notation';
import type { ShowLine } from '../../lib/coach/explain';
import { explainPly } from '../../lib/coach/from-review';
import { forColor } from '../../lib/analysis/review';
import { moveLabel, type KeyMoment } from '../../lib/coach/moments';
import type { PocotoMood } from '../../lib/mascot/pocoto';
import { COACH_ORDER, COACHES, type Coach } from '../../lib/coach/coaches';
import { useCoach } from '../coach/useCoach';
import { CoachAvatar } from '../mascot/CoachAvatar';
import { ArrowRightIcon, FlagIcon, PlayIcon } from '../ui/icons';
import { CLASSIFICATIONS } from './classification';

interface CoachPanelProps {
  review: GameReview;
  ply: number;
  /** Resumo da partida e momentos-chave (vazios até a análise terminar). */
  summary: string[];
  moments: KeyMoment[];
  /** Linha sendo mostrada no tabuleiro agora (para destacar o botão). */
  activeLine?: ShowLine;
  onShowLine: (line: ShowLine) => void;
  onSelectPly: (ply: number) => void;
}

/** O comentário do Pocotó sobre o lance selecionado; na posição inicial, o resumo da partida. */
export function CoachPanel({ review, ply, summary, moments, activeLine, onShowLine, onSelectPly }: CoachPanelProps) {
  const move = ply > 0 ? review.moves[ply - 1] : undefined;
  const before = ply > 0 ? review.positions[ply - 1] : undefined;
  const position = review.positions[ply]!;
  const evaluation = review.evals[ply];
  // A análise tática leva alguns milissegundos: só refaz quando o lance ou a análise mudam.
  const [coach, chooseCoach] = useCoach();
  const explanation = useMemo(() => explainPly(review, ply, coach), [review, ply, coach]);

  let title: string;
  let paragraphs: string[];
  let lines: ShowLine[] = [];
  let mood: PocotoMood;
  const style = move ? CLASSIFICATIONS[move.classification] : undefined;

  const momentIndex = moments.findIndex((moment) => moment.ply === ply);

  if (ply === 0) {
    title = `Resumo ${ofCoach(coach)}`;
    paragraphs = summary.length ? summary : [`${theCoach(coach)} monta o resumo quando a análise terminar.`];
    mood = summary.length ? 'happy' : 'analyzing';
  } else if (!move || !before || !explanation) {
    title = `${moveNumberLabel(review.positions[ply - 1]!.fen)} ${toPtSan(position.lastMove!.san)}`;
    paragraphs = ['Ainda analisando este lance…'];
    mood = 'analyzing';
  } else {
    title = `${moveNumberLabel(before.fen)} ${toPtSan(move.san)}`;
    paragraphs = explanation.paragraphs;
    lines = explanation.lines;
    mood = explanation.mood;
  }

  return (
    <section className="rounded-card border border-line bg-surface p-4" aria-live="polite">
      <div className="flex items-start gap-3">
        <CoachAvatar key={`${coach.id}-${ply}-${mood}`} coach={coach.id} mood={mood} size={56} className="-mt-1 -ml-1" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-num text-md font-semibold text-fg">{title}</h3>
            {momentIndex >= 0 && (
              <span className="inline-flex items-center gap-1 rounded-chip border border-line px-2 py-0.5 text-xs text-muted">
                <FlagIcon size={13} aria-hidden />
                Momento-chave {momentIndex + 1} de {moments.length}
              </span>
            )}
            {style && (
              <span
                className="flex items-center gap-1 rounded-chip px-2 py-0.5 text-xs font-semibold text-ink"
                style={{ backgroundColor: style.color }}
              >
                <span aria-hidden>{style.glyph}</span>
                {style.label}
              </span>
            )}
            {evaluation && (
              <span className="ml-auto font-num text-sm font-semibold text-fg">{evaluation.scoreText}</span>
            )}
          </div>
          {paragraphs.map((paragraph) => (
            <p key={paragraph} className="mt-1.5 text-md text-fg">
              {paragraph}
            </p>
          ))}

          {ply === 0 && moments.length > 0 && <MomentList moments={moments} review={review} onSelect={onSelectPly} />}

          {lines.length > 0 && (
            <div className="mt-3 space-y-1.5">
              {lines.map((line) => (
                <LineButton
                  key={line.label}
                  line={line}
                  active={activeLine?.label === line.label && activeLine.fen === line.fen}
                  onClick={() => onShowLine(line)}
                />
              ))}
            </div>
          )}

          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-subtle">
            {move && <span>{move.deep ? 'Confirmado na análise profunda.' : 'Análise rápida (pode mudar no refino).'}</span>}
            <label className="ml-auto flex items-center gap-1.5">
              Coach
              <select
                value={coach.id}
                onChange={(event) => chooseCoach(event.target.value as Coach['id'])}
                className="min-h-9 rounded-chip border border-line bg-surface-2 px-2 text-sm text-fg"
              >
                {COACH_ORDER.map((id) => (
                  <option key={id} value={id}>
                    {COACHES[id].name} · {COACHES[id].level}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {ply === 0 && (
            <p className="mt-3 text-xs text-subtle">
              Setas: navegar · M: próximo momento-chave · F: virar o tabuleiro
            </p>
          )}
        </div>
      </div>
    </section>
  );
}

function LineButton({ line, active, onClick }: { line: ShowLine; active: boolean; onClick: () => void }) {
  const text = formatLine(line.fen, uciLineToSan(line.fen, line.moves));
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`press flex min-h-9 w-full items-center gap-2 rounded-chip border px-2.5 py-1.5 text-left text-sm ${
        active ? 'border-info/60 bg-info/10' : 'border-line hover:border-subtle hover:bg-surface-2'
      }`}
    >
      <PlayIcon size={14} aria-hidden className="shrink-0 text-info" />
      <span className="shrink-0 text-subtle">{line.label}:</span>
      <span className="min-w-0 truncate font-num text-fg">{text}</span>
    </button>
  );
}

/** Os lances que decidiram a partida, clicáveis. */
function MomentList({ moments, review, onSelect }: { moments: KeyMoment[]; review: GameReview; onSelect: (ply: number) => void }) {
  const { headers } = review;
  return (
    <div className="mt-3">
      <h4 className="mb-1.5 text-xs font-semibold tracking-wide text-subtle uppercase">Momentos-chave</h4>
      <ol className="space-y-1">
        {moments.map((moment) => {
          const style = CLASSIFICATIONS[moment.classification];
          const name = moment.color === 'w' ? (headers.White ?? 'Brancas') : (headers.Black ?? 'Pretas');
          const before = Math.round(forColor(moment.whiteBefore, moment.color));
          const after = Math.round(forColor(moment.whiteAfter, moment.color));
          return (
            <li key={moment.ply}>
              <button
                type="button"
                onClick={() => onSelect(moment.ply)}
                className="press flex min-h-9 w-full items-center gap-2 rounded-chip border border-line px-2.5 py-1.5 text-left text-sm hover:border-subtle hover:bg-surface-2"
              >
                <span
                  className="flex h-5 min-w-5 items-center justify-center rounded-chip px-1 font-num text-xs font-semibold text-ink"
                  style={{ backgroundColor: style.color }}
                  aria-hidden
                >
                  {style.glyph}
                </span>
                <span className="font-num font-semibold text-fg">{moveLabel(moment)}</span>
                <span className="min-w-0 truncate text-subtle">
                  {style.label} · {name}
                </span>
                <span
                  className="ml-auto inline-flex shrink-0 items-center gap-1 font-num text-xs text-subtle"
                  title={`Chance de vitória de ${name}: antes e depois do lance`}
                >
                  {before}%
                  <ArrowRightIcon size={12} aria-label="para" />
                  {after}%
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/** "da Vovó Torre", "do Pocotó". */
function ofCoach(coach: Coach): string {
  return `${coach.id === 'vovo-torre' ? 'da' : 'do'} ${coach.name}`;
}

/** "A Vovó Torre", "O Pocotó". */
function theCoach(coach: Coach): string {
  return `${coach.id === 'vovo-torre' ? 'A' : 'O'} ${coach.name}`;
}
