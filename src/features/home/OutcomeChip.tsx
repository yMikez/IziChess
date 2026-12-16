import type { GameResult } from '../../lib/profile/profile';

const OUTCOMES: Record<GameResult, { label: string; className: string }> = {
  win: { label: 'Vitória', className: 'border-win/60 text-win' },
  loss: { label: 'Derrota', className: 'border-loss/60 text-loss' },
  draw: { label: 'Empate', className: 'border-draw/60 text-draw' },
};

/** O resultado de quem treina numa partida, escrito (a cor só reforça). */
export function OutcomeChip({ outcome, className = '' }: { outcome: GameResult; className?: string }) {
  const style = OUTCOMES[outcome];
  return (
    <span className={`inline-block shrink-0 rounded-chip border px-2 py-1 text-xs font-semibold ${style.className} ${className}`}>
      {style.label}
    </span>
  );
}
