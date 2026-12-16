import { useEffect, useRef, useState, type MouseEvent } from 'react';
import type { GameReview } from '../../lib/analysis/types';
import { moveNumberLabel, toPtSan } from '../../lib/chess/notation';
import { CHART_GROUPS, CLASSIFICATIONS } from './classification';

interface EvalGraphProps {
  review: GameReview;
  selectedPly: number;
  onSelect: (ply: number) => void;
}

const HEIGHT = 132;
const PAD_X = 8;
const PAD_Y = 10;
/** Cor da superfície do card (stone-900): anel em volta dos marcadores. */
const SURFACE = '#1c1917';
const LINE = '#e7e5e4';
const SECONDARY_TEXT = '#a8a29e';
const ACCENT = '#fbbf24';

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

  const markers = review.moves.flatMap((move) => {
    const group = move ? CLASSIFICATIONS[move.classification].chartGroup : undefined;
    const evaluation = move ? review.evals[move.ply] : undefined;
    return move && group && evaluation ? [{ ply: move.ply, group, win: evaluation.whiteWin }] : [];
  });

  const plyFromPointer = (event: MouseEvent<SVGSVGElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const ratio = (event.clientX - rect.left - PAD_X) / (rect.width - 2 * PAD_X);
    return Math.min(maxPly, Math.max(0, Math.round(ratio * maxPly)));
  };

  const hovered = hoverPly !== null ? describePly(review, hoverPly) : null;

  return (
    <div ref={containerRef} className="relative">
      <svg
        width={width}
        height={HEIGHT}
        role="img"
        aria-label="Gráfico da chance de vitória das brancas a cada lance"
        className="block cursor-pointer touch-none"
        onPointerMove={(event) => setHoverPly(plyFromPointer(event))}
        onPointerLeave={() => setHoverPly(null)}
        onClick={(event) => onSelect(plyFromPointer(event))}
      >
        {segments.map((points, index) => (
          <path key={`area-${index}`} d={areaPath(points)} fill={LINE} fillOpacity={0.12} />
        ))}
        <line x1={PAD_X} x2={width - PAD_X} y1={y(50)} y2={y(50)} stroke={SECONDARY_TEXT} strokeWidth={1.5} strokeDasharray="6 4" />
        <text x={width - PAD_X} y={y(50) - 5} textAnchor="end" fontSize={11} fill={SECONDARY_TEXT}>
          igual
        </text>
        {segments.map((points, index) => (
          <path
            key={`line-${index}`}
            d={linePath(points)}
            fill="none"
            stroke={LINE}
            strokeWidth={2}
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        ))}
        <line x1={x(selectedPly)} x2={x(selectedPly)} y1={PAD_Y / 2} y2={HEIGHT - PAD_Y / 2} stroke={ACCENT} strokeWidth={1.5} />
        {hoverPly !== null && hoverPly !== selectedPly && (
          <line x1={x(hoverPly)} x2={x(hoverPly)} y1={PAD_Y / 2} y2={HEIGHT - PAD_Y / 2} stroke={SECONDARY_TEXT} strokeWidth={1} />
        )}
        {markers.map((marker) => (
          <circle
            key={marker.ply}
            cx={x(marker.ply)}
            cy={y(marker.win)}
            r={4.5}
            fill={CHART_GROUPS[marker.group].color}
            stroke={SURFACE}
            strokeWidth={2}
          />
        ))}
      </svg>

      {hovered && hoverPly !== null && (
        <div
          className="pointer-events-none absolute top-0 z-20 -translate-x-1/2 -translate-y-full rounded-lg border border-stone-700 bg-stone-950/95 px-3 py-2 text-xs whitespace-nowrap shadow-xl"
          style={{ left: Math.min(width - 70, Math.max(70, x(hoverPly))) }}
        >
          <div className="text-sm font-semibold text-stone-50 tabular-nums">{hovered.score}</div>
          <div className="text-stone-300">{hovered.title}</div>
          {hovered.classification && (
            <div className="mt-1 flex items-center gap-1.5 text-stone-300">
              <span className="inline-block h-0.5 w-3 rounded" style={{ backgroundColor: hovered.color }} />
              {hovered.classification}
            </div>
          )}
        </div>
      )}

      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-stone-400">
        <span>Área clara: chance de vitória das brancas</span>
        {Object.values(CHART_GROUPS).map((group) => (
          <span key={group.label} className="flex items-center gap-1.5">
            <span className="inline-block size-2 rounded-full" style={{ backgroundColor: group.color }} />
            {group.label}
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
    classification: style ? `${style.glyph} ${style.label}` : undefined,
    color: style?.color,
  };
}
