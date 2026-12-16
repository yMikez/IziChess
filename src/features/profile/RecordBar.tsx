import type { Record3 } from '../../lib/profile/profile';

const SEGMENTS = [
  { key: 'win', one: 'vitória', many: 'vitórias', color: 'bg-win' },
  { key: 'draw', one: 'empate', many: 'empates', color: 'bg-draw' },
  { key: 'loss', one: 'derrota', many: 'derrotas', color: 'bg-loss' },
] as const;

/** "2 vitórias, 0 empates e 4 derrotas" */
export function recordLabel(record: Record3): string {
  const parts = SEGMENTS.map((segment) => `${record[segment.key]} ${record[segment.key] === 1 ? segment.one : segment.many}`);
  return `${parts[0]}, ${parts[1]} e ${parts[2]}`;
}

/**
 * Vitórias, empates e derrotas numa barra empilhada (verde, cinza, vermelho),
 * sempre com os números ao lado: a cor não carrega o sentido sozinha.
 * `compact` é a versão de tabela: barra curta e só os números.
 */
export function RecordBar({ record, compact = false }: { record: Record3; compact?: boolean }) {
  const total = record.win + record.draw + record.loss;
  const bar = (
    <span className={`flex h-2 gap-0.5 overflow-hidden rounded-full ${compact ? 'w-16' : 'w-full'} ${total ? '' : 'bg-surface-2'}`} aria-hidden>
      {SEGMENTS.map(
        (segment) =>
          record[segment.key] > 0 && <span key={segment.key} className={segment.color} style={{ flexGrow: record[segment.key] }} />,
      )}
    </span>
  );

  if (compact) {
    return (
      <span className="inline-flex items-center justify-end gap-2" title={recordLabel(record)}>
        {bar}
        <span className="sr-only">{recordLabel(record)}</span>
        <span aria-hidden className="font-num text-muted">
          {record.win}·{record.draw}·{record.loss}
        </span>
      </span>
    );
  }

  return (
    <div>
      {bar}
      <ul className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted">
        {SEGMENTS.map((segment) => (
          <li key={segment.key} className="inline-flex items-center gap-1.5">
            <span aria-hidden className={`inline-block size-2.5 rounded-full ${segment.color}`} />
            <span className="font-num text-fg">{record[segment.key]}</span>
            {record[segment.key] === 1 ? segment.one : segment.many}
          </li>
        ))}
      </ul>
    </div>
  );
}
