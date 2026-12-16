import { useEffect, useRef } from 'react';
import type { GameReview, MoveReview } from '../../lib/analysis/types';
import { moveNumberLabel, toPtSan } from '../../lib/chess/notation';
import { REDUCED_MOTION_QUERY, useMediaQuery } from '../ui/useMediaQuery';
import { ClassificationBadge } from './ClassificationBadge';

interface MoveListProps {
  review: GameReview;
  selectedPly: number;
  onSelect: (ply: number) => void;
  /** 'list': três colunas com rolagem vertical (tela cheia). 'strip': uma faixa horizontal, com o lance atual no meio. */
  layout?: 'list' | 'strip';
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

export function MoveList({ review, selectedPly, onSelect, layout = 'list' }: MoveListProps) {
  const containerRef = useRef<HTMLOListElement>(null);
  const selectedRef = useRef<HTMLButtonElement>(null);
  const reducedMotion = useMediaQuery(REDUCED_MOTION_QUERY);
  const rows = buildRows(review);

  // Mantém o lance atual à vista rolando só a lista, nunca a página.
  useEffect(() => {
    const container = containerRef.current;
    const selected = selectedRef.current;
    if (!container) return;
    const behavior = reducedMotion ? 'auto' : 'smooth';
    if (layout === 'strip') {
      const left = selected ? selected.offsetLeft - (container.clientWidth - selected.offsetWidth) / 2 : 0;
      container.scrollTo({ left, behavior });
      return;
    }
    // Sem `return container.scrollTo(...)`: no Chrome novo ele devolve uma Promise, e o React a chamaria como limpeza.
    if (!selected) {
      container.scrollTo({ top: 0, behavior });
      return;
    }
    const top = selected.offsetTop;
    const bottom = top + selected.offsetHeight;
    if (top < container.scrollTop) container.scrollTo({ top: top - 4, behavior });
    else if (bottom > container.scrollTop + container.clientHeight) {
      container.scrollTo({ top: bottom - container.clientHeight + 4, behavior });
    }
  }, [selectedPly, layout, reducedMotion]);

  const renderCell = (cell?: Cell) => {
    if (!cell) return layout === 'list' ? <span /> : null;
    const selected = cell.ply === selectedPly;
    return (
      <button
        ref={selected ? selectedRef : undefined}
        type="button"
        onClick={() => onSelect(cell.ply)}
        aria-current={selected ? 'true' : undefined}
        className={`flex items-center gap-2 rounded-chip px-2 text-left transition-colors duration-(--dur-fast) ${
          layout === 'strip' ? 'min-h-9 shrink-0' : 'justify-between py-1'
        } ${selected ? 'bg-info/15 font-semibold text-fg ring-1 ring-info' : 'text-muted hover:bg-surface-2 hover:text-fg'}`}
      >
        <span>{cell.san}</span>
        {cell.move ? (
          <ClassificationBadge classification={cell.move.classification} />
        ) : (
          <span className="size-1.5 animate-pulse rounded-full bg-subtle" title="Analisando" />
        )}
      </button>
    );
  };

  if (layout === 'strip') {
    return (
      <ol
        ref={containerRef}
        aria-label="Lances da partida"
        className="relative flex items-center gap-1 overflow-x-auto px-1 py-1 font-num text-sm [scrollbar-width:thin]"
      >
        {rows.map((row) => (
          <li key={row.number} className="flex shrink-0 items-center gap-1">
            <span className="pl-1 text-subtle">{row.number}.</span>
            {renderCell(row.white)}
            {renderCell(row.black)}
          </li>
        ))}
      </ol>
    );
  }

  return (
    <ol
      ref={containerRef}
      aria-label="Lances da partida"
      className="relative grid max-h-80 grid-cols-[2.5rem_1fr_1fr] gap-x-1 gap-y-0.5 overflow-y-auto pr-1 font-num text-sm"
    >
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
