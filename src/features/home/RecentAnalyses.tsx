import { useEffect, useState } from 'react';
import { formatWhen } from '../../lib/chesscom/format';
import { analysisStore, type SavedAnalysis } from '../../lib/storage/analyses';
import { stagger } from '../ui/motion';
import { Card } from '../ui/Layout';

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
    <Card className="mb-6" title="Análises salvas" description="Abrem na hora, sem rodar o motor de novo.">
      <ul className="divide-y divide-line overflow-hidden rounded-card border border-line">
        {records.map(({ key, pgn, summary, analyzedAt }, index) => (
          <li key={key} className="anim-rise" style={stagger(index)}>
            <button
              type="button"
              onClick={() => onOpen(pgn)}
              className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-surface-2 focus-visible:bg-surface-2"
            >
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm text-fg">
                  {summary.white} × {summary.black}
                  {summary.result && summary.result !== '*' && (
                    <span className="ml-2 text-subtle">{summary.result.replace('1/2', '½')}</span>
                  )}
                </span>
                <span className="mt-0.5 block truncate text-xs text-subtle">
                  {[summary.opening, `${Math.ceil(summary.plies / 2)} lances`].filter(Boolean).join(' · ')}
                </span>
              </span>
              <span className="shrink-0 text-right text-xs text-subtle">
                <span className="block text-muted">
                  Precisão{' '}
                  <span className="font-num">
                    {formatAccuracy(summary.accuracy.w)} · {formatAccuracy(summary.accuracy.b)}
                  </span>
                </span>
                <span className="block">analisada {formatWhen(analyzedAt)}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </Card>
  );
}
