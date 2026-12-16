import { useMemo, useState } from 'react';
import type { GameReview } from '../../lib/analysis/types';
import { formatLine, moveNumberLabel, toPtSan, uciLineToSan } from '../../lib/chess/notation';
import type { ShowLine } from '../../lib/coach/explain';
import { explainPly } from '../../lib/coach/from-review';
import { forColor } from '../../lib/analysis/review';
import { moveLabel, type KeyMoment } from '../../lib/coach/moments';
import { poseForResult, type Pose } from '../../lib/coach/poses';
import { limitSentences } from '../../lib/coach/sentences';
import { COACH_ORDER, COACHES, type Coach } from '../../lib/coach/coaches';
import { PUZZLE_THEMES, THEME_FOR_MISTAKE } from '../../lib/training/themes';
import { useCoach } from '../coach/useCoach';
import { CoachFigure } from '../coach/CoachFigure';
import { buttonClass, LinkButton } from '../ui/Button';
import { ArrowRightIcon, CaretDownIcon, FlagIcon, PlayIcon, PuzzlePieceIcon } from '../ui/icons';
import { stagger } from '../ui/motion';
import { FULL_QUERY, useMediaQuery } from '../ui/useMediaQuery';
import { CLASSIFICATIONS } from './classification';
import { ClassificationBadge } from './ClassificationBadge';

interface CoachPanelProps {
  review: GameReview;
  ply: number;
  /** Resumo da partida e momentos-chave (vazios até a análise terminar). */
  summary: string[];
  moments: KeyMoment[];
  /** O lado de quem treina, quando é uma partida dele: o coach comemora ou lamenta o resultado. */
  side?: 'white' | 'black';
  /** Linha sendo mostrada no tabuleiro agora (para destacar o botão). */
  activeLine?: ShowLine;
  onShowLine: (line: ShowLine) => void;
  onSelectPly: (ply: number) => void;
}

/** No card cabem três frases; o resto fica atrás de "Ver explicação completa". */
const MAX_SENTENCES = 3;

/** O nome do botão de cada linha que o coach mostra no tabuleiro. */
const LINE_ACTIONS: Record<string, string> = {
  'O que era melhor': 'Ver melhor lance',
  'O que acontece agora': 'Ver a resposta',
  'Continuação': 'Ver a continuação',
};

/**
 * O card do coach (guia, 5.3): o coach na pose do lance, o selo da
 * classificação, até três frases e as ações. Na posição inicial, o resumo da partida.
 */
export function CoachPanel({ review, ply, summary, moments, side, activeLine, onShowLine, onSelectPly }: CoachPanelProps) {
  const full = useMediaQuery(FULL_QUERY);
  const move = ply > 0 ? review.moves[ply - 1] : undefined;
  const before = ply > 0 ? review.positions[ply - 1] : undefined;
  const position = review.positions[ply]!;
  const evaluation = review.evals[ply];
  // A análise tática leva alguns milissegundos: só refaz quando o lance ou a análise mudam.
  const [coach, chooseCoach] = useCoach();
  const explanation = useMemo(() => explainPly(review, ply, coach), [review, ply, coach]);
  // O texto inteiro aberto vale só para o lance em que foi aberto.
  const [expandedPly, setExpandedPly] = useState<number | null>(null);
  const expanded = expandedPly === ply;

  let title: string;
  let paragraphs: string[];
  let lines: ShowLine[] = [];
  let pose: Pose;

  const momentIndex = moments.findIndex((moment) => moment.ply === ply);

  if (ply === 0) {
    title = `Resumo ${ofCoach(coach)}`;
    paragraphs = summary.length ? summary : [`${theCoach(coach)} monta o resumo quando a análise terminar.`];
    pose = summary.length ? resultPose(review.headers.Result, side) : 'analisando';
  } else if (!move || !before || !explanation) {
    title = `${moveNumberLabel(review.positions[ply - 1]!.fen)} ${toPtSan(position.lastMove!.san)}`;
    paragraphs = ['Ainda analisando este lance…'];
    pose = 'analisando';
  } else {
    title = `${moveNumberLabel(before.fen)} ${toPtSan(move.san)}`;
    paragraphs = explanation.paragraphs;
    lines = explanation.lines;
    pose = explanation.pose;
  }

  const { shown, more } = limitSentences(paragraphs, MAX_SENTENCES);
  const text = expanded ? paragraphs : shown;
  const mistake = ply > 0 ? explanation?.mistake : undefined;
  const theme = mistake && THEME_FOR_MISTAKE[mistake];
  const shownLine = lines.find((line) => isActive(line, activeLine));

  return (
    <section className="rounded-panel border-2 border-ink bg-surface p-4 shadow-cartoon">
      {/* O coach flutua à esquerda: o texto contorna e, abaixo dele, usa a largura toda. */}
      <CoachFigure
        coach={coach.id}
        pose={pose}
        size={full ? 120 : 96}
        moment={ply}
        decorative
        className="float-left -mt-1 mr-4 mb-2"
      />
      <div aria-live="polite">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="font-title text-lg font-extrabold text-fg">{title}</h3>
          {move && <ClassificationBadge key={ply} classification={move.classification} withLabel className="anim-pop" />}
          {evaluation && <span className="ml-auto font-num text-sm font-semibold text-fg">{evaluation.scoreText}</span>}
        </div>
        {momentIndex >= 0 && (
          <p className="mt-1 flex items-center gap-1 text-xs text-muted">
            <FlagIcon size={13} aria-hidden />
            Momento-chave {momentIndex + 1} de {moments.length}
          </p>
        )}
        <div key={ply} className="anim-fade">
          {text.map((paragraph) => (
            <p key={paragraph} className="mt-1.5 text-md text-fg">
              {paragraph}
            </p>
          ))}
        </div>
      </div>

      {more && (
        <button
          type="button"
          onClick={() => setExpandedPly(expanded ? null : ply)}
          aria-expanded={expanded}
          className={buttonClass('ghost', 'sm', '-ml-3 mt-1')}
        >
          <CaretDownIcon aria-hidden className={expanded ? 'rotate-180' : ''} />
          {expanded ? 'Mostrar menos' : 'Ver explicação completa'}
        </button>
      )}

      {(lines.length > 0 || theme) && (
        <div className="mt-3 flex flex-wrap gap-2">
          {lines.map((line) => (
            <LineButton key={line.label} line={line} active={line === shownLine} onClick={() => onShowLine(line)} />
          ))}
          {theme && (
            <LinkButton
              size="sm"
              href={`#/temas/${theme}`}
              icon={PuzzlePieceIcon}
              title={`Problemas de ${PUZZLE_THEMES[theme].label.toLowerCase()}`}
            >
              Treinar padrão
            </LinkButton>
          )}
        </div>
      )}
      {shownLine && (
        <p className="mt-2 text-sm text-muted">
          {shownLine.label}:{' '}
          <span className="font-num text-fg">{formatLine(shownLine.fen, uciLineToSan(shownLine.fen, shownLine.moves))}</span>
        </p>
      )}

      {ply === 0 && moments.length > 0 && <MomentList moments={moments} review={review} onSelect={onSelectPly} />}

      <div className="clear-both mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-line pt-2 text-xs text-subtle">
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
        <p className="mt-2 text-xs text-subtle">Setas: navegar · M: próximo momento-chave · F: virar o tabuleiro</p>
      )}
    </section>
  );
}

const isActive = (line: ShowLine, active?: ShowLine) => active?.label === line.label && active.fen === line.fen;

/** Vitória, derrota ou empate de quem treina; numa partida de outros, o coach só olha. */
function resultPose(result: string | undefined, side?: 'white' | 'black'): Pose {
  if (result === '1/2-1/2') return poseForResult('draw');
  if (!side || (result !== '1-0' && result !== '0-1')) return 'neutro';
  return poseForResult((result === '1-0') === (side === 'white') ? 'win' : 'loss');
}

function LineButton({ line, active, onClick }: { line: ShowLine; active: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={buttonClass('secondary', 'sm', active ? 'border-info/70 bg-info/10' : '')}
    >
      <PlayIcon aria-hidden className="text-info" />
      {LINE_ACTIONS[line.label] ?? line.label}
    </button>
  );
}

/** Os lances que decidiram a partida, clicáveis. */
function MomentList({ moments, review, onSelect }: { moments: KeyMoment[]; review: GameReview; onSelect: (ply: number) => void }) {
  const { headers } = review;
  return (
    <div className="clear-both pt-3">
      <h4 className="mb-1.5 text-xs font-semibold tracking-wide text-subtle uppercase">Momentos-chave</h4>
      <ol className="space-y-1">
        {moments.map((moment, index) => {
          const style = CLASSIFICATIONS[moment.classification];
          const name = moment.color === 'w' ? (headers.White ?? 'Brancas') : (headers.Black ?? 'Pretas');
          const before = Math.round(forColor(moment.whiteBefore, moment.color));
          const after = Math.round(forColor(moment.whiteAfter, moment.color));
          return (
            <li key={moment.ply} className="anim-rise" style={stagger(index)}>
              <button
                type="button"
                onClick={() => onSelect(moment.ply)}
                className="press flex min-h-9 w-full items-center gap-2 rounded-chip border border-line px-2.5 py-1.5 text-left text-sm hover:border-subtle hover:bg-surface-2"
              >
                <ClassificationBadge classification={moment.classification} decorative size="sm" />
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
