import type { GameReview, MoveReview } from '../../lib/analysis/types';
import { formatLine, moveNumberLabel, toPtSan, uciLineToSan } from '../../lib/chess/notation';
import { CLASSIFICATIONS } from './classification';

interface CoachPanelProps {
  review: GameReview;
  ply: number;
}

const percent = (points: number) => `${Math.round(points)}%`;

/**
 * O comentário do lance selecionado. Por enquanto, frases montadas a partir
 * dos fatos da análise. A fase 3 traz as explicações táticas de verdade.
 */
export function CoachPanel({ review, ply }: CoachPanelProps) {
  const move = ply > 0 ? review.moves[ply - 1] : undefined;
  const before = ply > 0 ? review.positions[ply - 1] : undefined;
  const position = review.positions[ply]!;
  const evaluation = review.evals[ply];

  let title: string;
  let body: string[];
  let style = undefined as (typeof CLASSIFICATIONS)[keyof typeof CLASSIFICATIONS] | undefined;

  if (ply === 0) {
    title = 'Posição inicial';
    body = ['Use as setas do teclado ou clique nos lances para navegar pela partida.'];
  } else if (!move || !before) {
    title = `${moveNumberLabel(review.positions[ply - 1]!.fen)} ${toPtSan(position.lastMove!.san)}`;
    body = ['Ainda analisando este lance…'];
  } else {
    style = CLASSIFICATIONS[move.classification];
    title = `${moveNumberLabel(before.fen)} ${toPtSan(move.san)}`;
    body = describe(review, move);
  }

  const bestLine = bestLineText(review, ply);

  return (
    <section className="rounded-2xl border border-stone-800 bg-stone-900 p-4">
      <div className="flex items-start gap-3">
        <div
          aria-hidden
          className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-amber-400 text-2xl text-stone-900"
          title="Pocotó"
        >
          ♞
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-semibold text-stone-50">{title}</h3>
            {style && (
              <span
                className="flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold text-white"
                style={{ backgroundColor: style.color }}
              >
                <span aria-hidden>{style.glyph}</span>
                {style.label}
              </span>
            )}
            {evaluation && (
              <span className="ml-auto text-sm font-semibold text-stone-200 tabular-nums">
                {evaluation.scoreText}
              </span>
            )}
          </div>
          {body.map((paragraph) => (
            <p key={paragraph} className="mt-1.5 text-sm leading-relaxed text-stone-300">
              {paragraph}
            </p>
          ))}
          {bestLine && (
            <p className="mt-2 text-xs text-stone-400">
              <span className="text-stone-500">{bestLine.label}: </span>
              <span className="font-mono text-stone-300">{bestLine.text}</span>
            </p>
          )}
          {move && (
            <p className="mt-2 text-[11px] text-stone-500">
              {move.deep ? 'Confirmado na análise profunda.' : 'Análise rápida (pode mudar no refino).'}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}

function describe(review: GameReview, move: MoveReview): string[] {
  const before = review.positions[move.ply - 1]!;
  const bestSan = move.bestMove ? uciLineToSan(before.fen, [move.bestMove])[0] : undefined;
  const lost = percent(move.loss);

  switch (move.classification) {
    case 'brilliant':
      return [
        'Que lance! Você entregou material de propósito, e o motor confirma que é o melhor caminho.',
        move.winBefore > 90
          ? 'Mesmo com a posição já boa, esse sacrifício era a forma mais forte de vencer.'
          : 'Sacrifícios assim só funcionam quando a conta tática fecha, e aqui ela fecha.',
      ];
    case 'great':
      return [
        `Lance único! A segunda melhor opção perdia cerca de ${percent(move.secondBestGap ?? 0)} de chance de vitória.`,
      ];
    case 'best':
      return ['Melhor lance da posição.'];
    case 'excellent':
      return [`Excelente. ${bestSan ? `O motor preferia ${bestSan}, mas a diferença é mínima.` : ''}`.trim()];
    case 'good':
      return [`Bom lance. ${bestSan ? `${bestSan} era um pouco mais preciso.` : ''}`.trim()];
    case 'book':
      return [review.opening ? `Lance de teoria: ${review.opening.name}.` : 'Lance de teoria.'];
    case 'forced':
      return ['Era o único lance legal.'];
    case 'inaccuracy':
      return [`Imprecisão: você deixou escapar ${lost} de chance de vitória.${bestSan ? ` Melhor era ${bestSan}.` : ''}`];
    case 'mistake':
      return [`Erro: esse lance custou ${lost} de chance de vitória.${bestSan ? ` O certo era ${bestSan}.` : ''}`];
    case 'blunder':
      return [`Erro grave! Esse lance jogou fora ${lost} de chance de vitória.${bestSan ? ` O certo era ${bestSan}.` : ''}`];
    case 'miss':
      return [
        `Chance perdida: o adversário tinha acabado de errar, e esse lance devolveu ${lost} da vantagem.`,
        bestSan ? `Para punir o erro, o caminho era ${bestSan}.` : '',
      ].filter(Boolean);
  }
}

/** Depois de um lance ruim, a linha que deveria ter sido jogada; nos outros, o plano do motor a partir daqui. */
function bestLineText(review: GameReview, ply: number): { label: string; text: string } | undefined {
  const move = ply > 0 ? review.moves[ply - 1] : undefined;
  if (move?.bestMove && !['brilliant', 'great', 'best', 'book', 'forced'].includes(move.classification)) {
    const before = review.positions[ply - 1]!;
    const line = review.evals[ply - 1]?.lines[0]?.moves ?? [move.bestMove];
    return { label: 'Melhor linha', text: formatLine(before.fen, uciLineToSan(before.fen, line, 8)) };
  }
  const evaluation = review.evals[ply];
  const position = review.positions[ply]!;
  const moves = evaluation?.lines[0]?.moves;
  if (!moves?.length) return undefined;
  return { label: 'Plano do motor', text: formatLine(position.fen, uciLineToSan(position.fen, moves, 8)) };
}
