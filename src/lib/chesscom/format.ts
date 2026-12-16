import type { TimeClass } from './api';

export const TIME_CLASS_LABELS: Record<TimeClass, string> = {
  bullet: 'Bullet',
  blitz: 'Blitz',
  rapid: 'Rápida',
  daily: 'Diária',
};

function formatSeconds(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  const minutes = seconds / 60;
  return Number.isInteger(minutes) ? String(minutes) : minutes.toFixed(1).replace('.', ',');
}

/** "180" → "3+0", "180+2" → "3+2", "30" → "30s+0", "1/86400" → "1 dia por lance". */
export function formatTimeControl(control: string): string {
  const daily = /^1\/(\d+)$/.exec(control);
  if (daily) {
    const days = Math.round(Number(daily[1]) / 86400);
    return `${days} ${days === 1 ? 'dia' : 'dias'} por lance`;
  }
  const match = /^(\d+)(?:\+(\d+))?$/.exec(control);
  if (!match) return control;
  return `${formatSeconds(Number(match[1]))}+${match[2] ?? '0'}`;
}

const dateFormat = new Intl.DateTimeFormat('pt-BR', {
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
});

/** "há 5 min", "há 3 h", "ontem", ou a data. */
export function formatWhen(time: number, now = Date.now()): string {
  const minutes = Math.round((now - time) / 60000);
  if (minutes < 1) return 'agora';
  if (minutes < 60) return `há ${minutes} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `há ${hours} h`;
  return dateFormat.format(time).replace('.', '');
}
