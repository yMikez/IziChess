/** Uma partida na fila da análise em lote. */
export interface BatchItem {
  /** Id estável na fila (o id do chess.com, ou um índice). */
  id: string;
  /** "vs Fulano (1600) · Blitz · há 2 h". */
  title: string;
  pgn: string;
}

const BATCH_KEY = 'izichess:batch';

/** Guarda a fila para a página de lote (sobrevive a um recarregamento da aba). */
export function saveBatch(items: BatchItem[]): void {
  sessionStorage.setItem(BATCH_KEY, JSON.stringify(items));
}

export function loadBatch(): BatchItem[] {
  try {
    const parsed: unknown = JSON.parse(sessionStorage.getItem(BATCH_KEY) ?? '[]');
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is BatchItem =>
        typeof item === 'object' &&
        item !== null &&
        typeof (item as BatchItem).id === 'string' &&
        typeof (item as BatchItem).title === 'string' &&
        typeof (item as BatchItem).pgn === 'string',
    );
  } catch {
    return [];
  }
}

/** Tempo restante, a partir da média das partidas já analisadas. */
export function estimateRemaining(durationsMs: number[], remaining: number): number | undefined {
  if (durationsMs.length === 0 || remaining === 0) return undefined;
  const average = durationsMs.reduce((sum, value) => sum + value, 0) / durationsMs.length;
  return average * remaining;
}

/** "menos de 1 min", "~4 min", "~1 h 10 min". */
export function formatDuration(ms: number): string {
  const minutes = Math.round(ms / 60_000);
  if (minutes < 1) return 'menos de 1 min';
  if (minutes < 60) return `~${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest ? `~${hours} h ${rest} min` : `~${hours} h`;
}

/** Teto do "Analisar as novas", o mesmo do maior lote. */
export const MAX_FRESH = 50;

/**
 * As partidas novas de uma lista da mais recente para a mais antiga: as que
 * vêm antes da primeira já analisada. Sem nenhuma analisada na lista, não há
 * como saber o que é novo.
 */
export function freshItems<T>(items: T[], isAnalyzed: (item: T) => boolean, max = MAX_FRESH): T[] {
  const first = items.findIndex(isAnalyzed);
  return first > 0 ? items.slice(0, Math.min(first, max)) : [];
}
