import type { Classification, GameReview } from '../../lib/analysis/types';
import { PHASE_LABELS, type GamePhase, type PhaseAccuracy } from '../../lib/coach/moments';
import { CLASSIFICATIONS, SUMMARY_ORDER } from './classification';

const formatAccuracy = (value: number) => value.toLocaleString('pt-BR', { maximumFractionDigits: 1 });

/** Precisão (geral e por fase) e contagem de lances por categoria, lado a lado para os dois jogadores. */
export function PlayerSummary({ review, phases }: { review: GameReview; phases?: PhaseAccuracy }) {
  const counts = { w: new Map<Classification, number>(), b: new Map<Classification, number>() };
  for (const move of review.moves) {
    if (!move) continue;
    const map = counts[move.color];
    map.set(move.classification, (map.get(move.classification) ?? 0) + 1);
  }
  const { headers } = review;
  const players = [
    { color: 'w' as const, name: headers.White ?? 'Brancas', elo: headers.WhiteElo },
    { color: 'b' as const, name: headers.Black ?? 'Pretas', elo: headers.BlackElo },
  ];

  return (
    <section className="rounded-card border border-line bg-surface p-4">
      <table className="w-full text-sm">
        <thead>
          <tr>
            <th className="w-1/2" />
            {players.map((player) => (
              <th key={player.color} className="px-2 pb-3 text-center align-bottom font-normal">
                <div className="flex items-center justify-center gap-1.5">
                  <span
                    className={`size-2.5 rounded-full ring-1 ring-subtle ${player.color === 'w' ? 'bg-ivory' : 'bg-canvas'}`}
                  />
                  <span className="max-w-32 truncate font-medium text-fg" title={player.name}>
                    {player.name}
                  </span>
                </div>
                {player.elo && <div className="font-num text-xs text-subtle">{player.elo}</div>}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr className="border-b border-line">
            <th className="py-2 text-left font-normal text-subtle">Precisão</th>
            {players.map((player) => {
              const accuracy = review.accuracy[player.color];
              return (
                <td key={player.color} className="py-2 text-center font-num text-xl font-semibold text-fg">
                  {accuracy === undefined ? '…' : formatAccuracy(accuracy)}
                </td>
              );
            })}
          </tr>
          {phases &&
            (Object.keys(PHASE_LABELS) as GamePhase[]).map((phase, index, all) => (
              <tr key={phase} className={index === all.length - 1 ? 'border-b border-line' : undefined}>
                <th className="py-1 pl-3 text-left font-normal text-subtle">{PHASE_LABELS[phase]}</th>
                {players.map((player) => {
                  const value = phases[phase][player.color];
                  return (
                    <td key={player.color} className="py-1 text-center font-num text-muted">
                      {value === undefined ? <span className="text-subtle" title="A partida não chegou a esta fase">—</span> : formatAccuracy(value)}
                    </td>
                  );
                })}
              </tr>
            ))}
          {SUMMARY_ORDER.map((classification) => {
            const style = CLASSIFICATIONS[classification];
            return (
              <tr key={classification}>
                <th className="py-1 text-left font-normal text-muted">
                  <span className="flex items-center gap-2">
                    <span
                      className="flex h-5 min-w-5 items-center justify-center rounded-chip px-1 font-num text-xs font-semibold text-ink"
                      style={{ backgroundColor: style.color }}
                      aria-hidden
                    >
                      {style.glyph}
                    </span>
                    {style.label}
                  </span>
                </th>
                {players.map((player) => (
                  <td key={player.color} className="py-1 text-center font-num text-fg">
                    {counts[player.color].get(classification) ?? 0}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}
