const decimal = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1, minimumFractionDigits: 1 });
const integer = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 });

/** 340 ms, 1,2 s, 2 min 05 s */
export function formatDuration(ms: number): string {
  if (ms < 1000) return `${integer.format(ms)} ms`;
  if (ms < 60_000) return `${decimal.format(ms / 1000)} s`;
  const minutes = Math.floor(ms / 60_000);
  const seconds = Math.round((ms % 60_000) / 1000);
  return `${minutes} min ${String(seconds).padStart(2, '0')} s`;
}

/** Velocidade em milhões de nós por segundo. */
export function formatSpeed(knps: number): string {
  return `${decimal.format(knps / 1000)} M nós/s`;
}

export function formatPercent(fraction: number): string {
  return `${integer.format(fraction * 100)}%`;
}

/** Pontos percentuais de chance de vitória. */
export function formatPoints(points: number): string {
  return `${decimal.format(points)} p.p.`;
}
