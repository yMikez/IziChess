import type { GameResult } from '../../lib/profile/profile';

const OUTCOMES: Record<GameResult, { label: string; className: string }> = {
  win: { label: 'Vitória', className: 'bg-win' },
  loss: { label: 'Derrota', className: 'bg-loss' },
  draw: { label: 'Empate', className: 'bg-draw' },
};

/** O resultado de quem treina numa partida, escrito (a cor só reforça): figurinha cheia, como os selos. */
export function OutcomeChip({ outcome, className = '' }: { outcome: GameResult; className?: string }) {
  const style = OUTCOMES[outcome];
  return (
    <span className={`inline-block shrink-0 rounded-full border-2 border-ink px-2.5 py-0.5 font-sans text-xs font-bold text-ink ${style.className} ${className}`}>
      {style.label}
    </span>
  );
}
