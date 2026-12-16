import { useEffect, useState } from 'react';
import { formatWhen } from '../../lib/chesscom/format';
import { analysisStore, type SavedAnalysis } from '../../lib/storage/analyses';

interface RecentAnalysesProps {
  onOpen: (pgn: string) => void;
}

const formatAccuracy = (value: number | undefined) => (value === undefined ? '–' : value.toFixed(1).replace('.', ','));

/** Partidas já analisadas, guardadas no banco local: abrem na hora, sem rodar o motor. */
export function RecentAnalyses({ onOpen }: RecentAnalysesProps) {
  const [records, setRecords] = useState<SavedAnalysis[] | null>(null);

  useEffect(() => {
    let active = true;
    analysisStore()
      .recent(8)
      .then((found) => active && setRecords(found))
      .catch(() => active && setRecords([]));
    return () => {
      active = false;
    };
  }, []);

  if (!records || records.length === 0) return null;

  return (
    <section className="mb-6 rounded-2xl border border-stone-800 bg-stone-900 p-6">
      <h2 className="mb-1 text-lg font-semibold text-stone-50">Análises salvas</h2>
      <p className="mb-4 text-sm text-stone-400">Abrem na hora, sem rodar o motor de novo.</p>
      <ul className="divide-y divide-stone-800 overflow-hidden rounded-xl border border-stone-800">
        {records.map(({ key, pgn, summary, analyzedAt }) => (
          <li key={key}>
            <button
              type="button"
              onClick={() => onOpen(pgn)}
              className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-stone-800/70 focus-visible:bg-stone-800/70"
            >
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm text-stone-100">
                  {summary.white} × {summary.black}
                  {summary.result && summary.result !== '*' && (
                    <span className="ml-2 text-stone-400">{summary.result.replace('1/2', '½')}</span>
                  )}
                </span>
                <span className="mt-0.5 block truncate text-xs text-stone-400">
                  {[summary.opening, `${Math.ceil(summary.plies / 2)} lances`].filter(Boolean).join(' · ')}
                </span>
              </span>
              <span className="shrink-0 text-right text-xs text-stone-400">
                <span className="block text-stone-300">
                  Precisão {formatAccuracy(summary.accuracy.w)} · {formatAccuracy(summary.accuracy.b)}
                </span>
                <span className="block">analisada {formatWhen(analyzedAt)}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
