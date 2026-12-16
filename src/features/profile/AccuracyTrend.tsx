import { useEffect, useRef, useState, type MouseEvent } from 'react';
import type { GameFacts } from '../../lib/profile/profile';
import { formatPercent, gameLine, RESULT_LABELS } from './format';

interface AccuracyTrendProps {
  games: GameFacts[];
  onOpen: (game: GameFacts) => void;
}

const HEIGHT = 168;
const PAD_LEFT = 34;
const PAD_RIGHT = 12;
const PAD_Y = 12;
/** Rótulo da média: 6 px acima da linha, sem encostar nela. */
const AVERAGE_LABEL_GAP = 6;

/**
 * Precisão de cada partida, da mais antiga à mais recente. Uma série só:
 * linha de 2 px, marcador por partida, média como referência com rótulo
 * direto. Passar o mouse mostra a partida; clicar abre a revisão.
 */
export function AccuracyTrend({ games, onOpen }: AccuracyTrendProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(640);
  const [hover, setHover] = useState<number | null>(null);

  useEffect(() => {
    const element = containerRef.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setWidth(Math.max(240, entry.contentRect.width));
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const points = games.filter((game): game is GameFacts & { accuracy: number } => game.accuracy !== undefined);
  const plotWidth = width - PAD_LEFT - PAD_RIGHT;
  const x = (index: number) => PAD_LEFT + (points.length <= 1 ? plotWidth / 2 : (index / (points.length - 1)) * plotWidth);
  const y = (accuracy: number) => PAD_Y + (1 - accuracy / 100) * (HEIGHT - 2 * PAD_Y);
  const average = points.reduce((sum, game) => sum + game.accuracy, 0) / (points.length || 1);
  const path = points.map((game, index) => `${index ? 'L' : 'M'}${x(index).toFixed(1)},${y(game.accuracy).toFixed(1)}`).join('');

  const indexFromPointer = (event: MouseEvent<SVGSVGElement>) => {
    if (points.length <= 1) return 0;
    const rect = event.currentTarget.getBoundingClientRect();
    const ratio = (event.clientX - rect.left - PAD_LEFT) / plotWidth;
    return Math.min(points.length - 1, Math.max(0, Math.round(ratio * (points.length - 1))));
  };

  const hovered = hover !== null ? points[hover] : undefined;

  return (
    <div ref={containerRef} className="relative">
      <svg
        width={width}
        height={HEIGHT}
        role="img"
        aria-label={`Precisão nas últimas ${points.length} partidas, média de ${formatPercent(average)}`}
        className="block cursor-pointer touch-none"
        onPointerMove={(event) => setHover(indexFromPointer(event))}
        onPointerLeave={() => setHover(null)}
        onClick={(event) => {
          const game = points[indexFromPointer(event)];
          if (game) onOpen(game);
        }}
      >
        {[0, 25, 50, 75, 100].map((tick) => (
          <g key={tick}>
            <line x1={PAD_LEFT} x2={width - PAD_RIGHT} y1={y(tick)} y2={y(tick)} className="stroke-line" strokeWidth={1} />
            <text x={PAD_LEFT - 6} y={y(tick) + 4} textAnchor="end" className="fill-subtle font-num text-xs">
              {tick}
            </text>
          </g>
        ))}
        <line
          x1={PAD_LEFT}
          x2={width - PAD_RIGHT}
          y1={y(average)}
          y2={y(average)}
          className="stroke-subtle"
          strokeWidth={1.5}
          strokeDasharray="6 4"
        />
        <text x={width - PAD_RIGHT} y={y(average) - AVERAGE_LABEL_GAP} textAnchor="end" className="fill-muted stroke-surface text-xs [paint-order:stroke]" strokeWidth={4} strokeLinejoin="round">
          média <tspan className="font-num">{formatPercent(average)}</tspan>
        </text>
        {hovered && hover !== null && (
          <line x1={x(hover)} x2={x(hover)} y1={PAD_Y / 2} y2={HEIGHT - PAD_Y / 2} className="stroke-subtle" strokeWidth={1} />
        )}
        <path d={path} fill="none" className="stroke-series" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        {points.map((game, index) => (
          <circle
            key={game.key}
            cx={x(index)}
            cy={y(game.accuracy)}
            r={hover === index ? 5.5 : 4}
            className="fill-series stroke-surface"
            strokeWidth={2}
          />
        ))}
      </svg>

      {hovered && hover !== null && (
        <div
          className="pointer-events-none absolute top-0 z-20 -translate-x-1/2 -translate-y-full rounded-chip border border-line bg-canvas px-3 py-2 text-xs whitespace-nowrap"
          style={{ left: Math.min(width - 90, Math.max(90, x(hover))) }}
        >
          <div className="text-sm font-semibold text-fg">
            <span className="font-num">{formatPercent(hovered.accuracy)}</span> de precisão
          </div>
          <div className="text-muted">{gameLine(hovered)}</div>
          <div className="text-subtle">
            {RESULT_LABELS[hovered.result]} · {hovered.mistakes.length}{' '}
            {hovered.mistakes.length === 1 ? 'erro' : 'erros'} · clique para rever
          </div>
        </div>
      )}
    </div>
  );
}
