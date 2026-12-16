import { useState, type PointerEvent } from 'react';

interface SparklineProps {
  values: number[];
  /** O que a linha mostra, para o leitor de tela ("Rating nas últimas 10 partidas"). */
  label: string;
  width?: number;
  height?: number;
}

/** Folga para o ponto final (raio 4 + anel 2) não ser cortado. */
const PAD = 6;

/**
 * Uma linha pequena, sem eixos: a tendência, não os detalhes. Linha de 2 px,
 * ponto no último valor; passar o mouse mostra o valor de cada partida.
 */
export function Sparkline({ values, label, width = 160, height = 40 }: SparklineProps) {
  const [hover, setHover] = useState<number | null>(null);
  if (values.length === 0) return null;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const x = (index: number) =>
    values.length === 1 ? width / 2 : PAD + (index * (width - 2 * PAD)) / (values.length - 1);
  // Tudo igual: linha reta no meio.
  const y = (value: number) => (max === min ? height / 2 : PAD + ((max - value) * (height - 2 * PAD)) / (max - min));
  const points = values.map((value, index) => `${x(index)},${y(value)}`).join(' ');
  const last = values.length - 1;
  const shown = hover ?? last;

  const onMove = (event: PointerEvent<SVGRectElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const fraction = (event.clientX - box.left) / box.width;
    setHover(Math.min(last, Math.max(0, Math.round(fraction * last))));
  };

  return (
    <span className="relative inline-block">
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={`${label}: de ${values[0]} para ${values[last]}`}
        className="block overflow-visible"
      >
        <polyline points={points} fill="none" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" className="stroke-series" />
        <circle cx={x(shown)} cy={y(values[shown]!)} r={4} strokeWidth={2} className="fill-series stroke-surface" />
        {/* Área de hover maior que a linha. */}
        <rect
          x={0}
          y={0}
          width={width}
          height={height}
          fill="transparent"
          onPointerMove={onMove}
          onPointerLeave={() => setHover(null)}
        />
      </svg>
      {hover !== null && (
        <span
          className="pointer-events-none absolute -top-6 -translate-x-1/2 rounded-chip border border-line bg-surface-2 px-1.5 font-num text-xs whitespace-nowrap text-fg"
          style={{ left: x(hover) }}
        >
          {values[hover]}
        </span>
      )}
    </span>
  );
}
