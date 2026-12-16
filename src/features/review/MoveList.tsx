import { useEffect, useRef } from 'react';
import type { GameReview, MoveReview } from '../../lib/analysis/types';
import { moveNumberLabel, toPtSan } from '../../lib/chess/notation';
import { CLASSIFICATIONS } from './classification';

interface MoveListProps {
  review: GameReview;
  selectedPly: number;
  onSelect: (ply: number) => void;
}

interface Cell {
  ply: number;
  san: string;
  move?: MoveReview;
}

interface Row {
  number: string;
  white?: Cell;
  black?: Cell;
}

function buildRows(review: GameReview): Row[] {
  const rows: Row[] = [];
  for (let ply = 1; ply < review.positions.length; ply++) {
    const before = review.positions[ply - 1]!;
    const san = toPtSan(review.positions[ply]!.lastMove!.san);
    const cell: Cell = { ply, san, move: review.moves[ply - 1] };
    if (before.sideToMove === 'w' || rows.length === 0) {
      rows.push({ number: moveNumberLabel(before.fen).replace(/\.+$/, '') });
    }
    const row = rows.at(-1)!;
    if (before.sideToMove === 'w') row.white = cell;
    else row.black = cell;
  }
  return rows;
}

export function MoveList({ review, selectedPly, onSelect }: MoveListProps) {
  const selectedRef = useRef<HTMLButtonElement>(null);
  const rows = buildRows(review);

  useEffect(() => {
    selectedRef.current?.scrollIntoView({ block: 'nearest' });
  }, [selectedPly]);

  const renderCell = (cell?: Cell) => {
    if (!cell) return <span />;
    const style = cell.move ? CLASSIFICATIONS[cell.move.classification] : undefined;
    const selected = cell.ply === selectedPly;
    return (
      <button
        ref={selected ? selectedRef : undefined}
        type="button"
        onClick={() => onSelect(cell.ply)}
        aria-current={selected ? 'true' : undefined}
        className={`flex items-center justify-between gap-2 rounded-chip px-2 py-1 text-left transition-colors duration-(--dur-fast) ${
          selected ? 'bg-info/15 font-semibold text-fg ring-1 ring-info' : 'text-muted hover:bg-surface-2 hover:text-fg'
        }`}
      >
        <span>{cell.san}</span>
        {style ? (
          <span
            className="flex h-5 min-w-5 items-center justify-center rounded-chip px-1 text-xs font-semibold text-ink"
            style={{ backgroundColor: style.color }}
            title={style.label}
          >
            {style.glyph}
          </span>
        ) : (
          <span className="size-1.5 animate-pulse rounded-full bg-subtle" title="Analisando" />
        )}
      </button>
    );
  };

  return (
    <ol className="grid max-h-80 grid-cols-[2.5rem_1fr_1fr] gap-x-1 gap-y-0.5 overflow-y-auto pr-1 font-num text-sm">
      {rows.map((row) => (
        <li key={row.number} className="contents">
          <span className="py-1 pr-1 text-right text-subtle">{row.number}.</span>
          {renderCell(row.white)}
          {renderCell(row.black)}
        </li>
      ))}
    </ol>
  );
}
