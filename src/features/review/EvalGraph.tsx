import { useEffect, useRef, useState, type MouseEvent } from 'react';
import type { Classification, GameReview } from '../../lib/analysis/types';
import { moveNumberLabel, toPtSan } from '../../lib/chess/notation';
import { CLASSIFICATIONS, MARKED } from './classification';
import { ClassificationBadge } from './ClassificationBadge';

interface EvalGraphProps {
  review: GameReview;
  selectedPly: number;
  onSelect: (ply: number) => void;
}

const HEIGHT = 132;
const PAD_X = 8;
const PAD_Y = 10;
/** Faixa de selos embaixo do gráfico: até três linhas de selos de 20 px. */
const LANE_ROW = 24;
const LANE_ROWS = 3;

/**
 * Chance de vitória das brancas a cada meio-lance. Uma série só: linha de
 * 2 px com área clara por baixo (a "parte" das brancas), referência em 50%,
 * marcadores só nos lances que importam. Passar o mouse mostra o lance; clicar
 * vai até ele. A lista de lances ao lado é a visão em tabela dos mesmos dados.
 */
export function EvalGraph({ review, selectedPly, onSelect }: EvalGraphProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(600);
  const [hoverPly, setHoverPly] = useState<number | null>(null);

  useEffect(() => {
    const element = containerRef.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setWidth(Math.max(200, entry.contentRect.width));
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const maxPly = Math.max(1, review.positions.length - 1);
  const x = (ply: number) => PAD_X + (ply / maxPly) * (width - 2 * PAD_X);
  const y = (win: number) => PAD_Y + (1 - win / 100) * (HEIGHT - 2 * PAD_Y);

  // A análise chega aos poucos: desenha cada trecho contínuo de avaliações.
  const segments: Array<Array<[number, number]>> = [];
  let current: Array<[number, number]> = [];
  review.evals.forEach((evaluation, ply) => {
    if (evaluation) current.push([x(ply), y(evaluation.whiteWin)]);
    else if (current.length) {
      segments.push(current);
      current = [];
    }
  });
  if (current.length) segments.push(current);

  const baseline = y(0);
  const linePath = (points: Array<[number, number]>) =>
    points.map(([px, py], index) => `${index ? 'L' : 'M'}${px.toFixed(1)},${py.toFixed(1)}`).join('');
  const areaPath = (points: Array<[number, number]>) =>
    `${linePath(points)}L${points.at(-1)![0].toFixed(1)},${baseline}L${points[0]![0].toFixed(1)},${baseline}Z`;

  const markers = placeMarkers(
    review.moves.flatMap((move) => {
      const evaluation = move ? review.evals[move.ply] : undefined;
      return move && evaluation && CLASSIFICATIONS[move.classification].marked
        ? [{ ply: move.ply, classification: move.classification, win: evaluation.whiteWin, x: x(move.ply) }]
        : [];
    }),
    width,
  );
  const laneRows = markers.reduce((rows, marker) => Math.max(rows, marker.row + 1), 0);

  const plyFromPointer = (event: MouseEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const ratio = (event.clientX - rect.left - PAD_X) / (rect.width - 2 * PAD_X);
    return Math.min(maxPly, Math.max(0, Math.round(ratio * maxPly)));
  };

  const hovered = hoverPly !== null ? describePly(review, hoverPly) : null;

  return (
    <div ref={containerRef} className="relative">
      {/* O gráfico e a faixa de selos são uma área só: passar o mouse mostra o lance, clicar vai até ele. */}
      <div
        className="cursor-pointer touch-none"
        onPointerMove={(event) => setHoverPly(plyFromPointer(event))}
        onPointerLeave={() => setHoverPly(null)}
        onClick={(event) => onSelect(plyFromPointer(event))}
      >
        <svg width={width} height={HEIGHT} role="img" aria-label="Gráfico da chance de vitória das brancas a cada lance" className="block">
          {segments.map((points, index) => (
            <path key={`area-${index}`} d={areaPath(points)} className="fill-fg" fillOpacity={0.12} />
          ))}
          <line x1={PAD_X} x2={width - PAD_X} y1={y(50)} y2={y(50)} className="stroke-subtle" strokeWidth={1.5} strokeDasharray="6 4" />
          <text x={width - PAD_X} y={y(50) - 6} textAnchor="end" className="fill-muted text-xs">
            igual
          </text>
          {segments.map((points, index) => (
            <path
              key={`line-${index}`}
              d={linePath(points)}
              fill="none"
              className="stroke-fg"
              strokeWidth={2}
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          ))}
          <line x1={x(selectedPly)} x2={x(selectedPly)} y1={PAD_Y / 2} y2={HEIGHT - PAD_Y / 2} className="stroke-info" strokeWidth={2} />
          {hoverPly !== null && hoverPly !== selectedPly && (
            <line x1={x(hoverPly)} x2={x(hoverPly)} y1={PAD_Y / 2} y2={HEIGHT - PAD_Y / 2} className="stroke-subtle" strokeWidth={1} />
          )}
          {markers.map((marker) => (
            <circle
              key={marker.ply}
              cx={x(marker.ply)}
              cy={y(marker.win)}
              r={4.5}
              className={`${CLASSIFICATIONS[marker.classification].fill} stroke-surface`}
              strokeWidth={2}
            />
          ))}
        </svg>

        {laneRows > 0 && (
          <div className="relative mt-1" style={{ height: laneRows * LANE_ROW }} aria-hidden>
            {markers.map((marker) => (
              <span
                key={marker.ply}
                className={`absolute rounded-chip ${marker.ply === selectedPly ? 'ring-2 ring-info ring-offset-2 ring-offset-surface' : ''}`}
                style={{ left: marker.left, top: marker.row * LANE_ROW + 2 }}
              >
                <ClassificationBadge classification={marker.classification} decorative />
              </span>
            ))}
          </div>
        )}
      </div>

      {hovered && hoverPly !== null && (
        <div
          className="pointer-events-none absolute top-0 z-20 -translate-x-1/2 -translate-y-full rounded-chip border border-line bg-canvas px-3 py-2 text-xs whitespace-nowrap"
          style={{ left: Math.min(width - 70, Math.max(70, x(hoverPly))) }}
        >
          <div className="font-num text-sm font-semibold text-fg">{hovered.score}</div>
          <div className="font-num text-muted">{hovered.title}</div>
          {hovered.classification && <ClassificationBadge classification={hovered.classification} withLabel className="mt-1.5" />}
        </div>
      )}

      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-subtle">
        <span>Área clara: chance de vitória das brancas</span>
        {MARKED.map((classification) => (
          <span key={classification} className="flex items-center gap-1.5">
            <ClassificationBadge classification={classification} decorative />
            {CLASSIFICATIONS[classification].label}
          </span>
        ))}
      </div>
    </div>
  );
}

function describePly(review: GameReview, ply: number) {
  const evaluation = review.evals[ply];
  const position = review.positions[ply];
  const move = ply > 0 ? review.moves[ply - 1] : undefined;
  if (!position) return null;

  const before = review.positions[ply - 1];
  const title =
    position.lastMove && before
      ? `${moveNumberLabel(before.fen)} ${toPtSan(position.lastMove.san)}`
      : 'Posição inicial';
  const style = move ? CLASSIFICATIONS[move.classification] : undefined;
  return {
    title,
    score: evaluation
      ? `${evaluation.scoreText} · brancas ${Math.round(evaluation.whiteWin)}%`
      : 'calculando…',
    classification: move && style?.marked ? move.classification : undefined,
  };
}

/** Largura aproximada do selo: 20 px, ou 24 px com dois caracteres ("!!", "??"). */
const badgeWidth = (classification: Classification) => (CLASSIFICATIONS[classification].glyph.length > 1 && !CLASSIFICATIONS[classification].icon ? 24 : 20);

/**
 * Põe cada selo embaixo do seu lance, sem um cobrir o outro: vai para a
 * primeira linha da faixa com espaço; sem espaço, fica na linha menos cheia.
 */
function placeMarkers<T extends { x: number; classification: Classification }>(markers: T[], width: number) {
  const rightEdges: number[] = [];
  return markers.map((marker) => {
    const badge = badgeWidth(marker.classification);
    const left = Math.min(width - badge, Math.max(0, marker.x - badge / 2));
    let row = rightEdges.findIndex((edge) => left >= edge + 2);
    if (row < 0) row = rightEdges.length < LANE_ROWS ? rightEdges.length : rightEdges.indexOf(Math.min(...rightEdges));
    rightEdges[row] = left + badge;
    return { ...marker, left, row };
  });
}
