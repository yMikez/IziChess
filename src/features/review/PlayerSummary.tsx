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
    <section className="rounded-2xl border border-stone-800 bg-stone-900 p-4">
      <table className="w-full text-sm">
        <thead>
          <tr>
            <th className="w-1/2" />
            {players.map((player) => (
              <th key={player.color} className="px-2 pb-3 text-center align-bottom font-normal">
                <div className="flex items-center justify-center gap-1.5">
                  <span
                    className={`size-2.5 rounded-full ring-1 ring-stone-500 ${player.color === 'w' ? 'bg-stone-100' : 'bg-stone-950'}`}
                  />
                  <span className="max-w-32 truncate font-medium text-stone-100" title={player.name}>
                    {player.name}
                  </span>
                </div>
                {player.elo && <div className="text-xs text-stone-500">{player.elo}</div>}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr className="border-b border-stone-800">
            <th className="py-2 text-left font-normal text-stone-400">Precisão</th>
            {players.map((player) => {
              const accuracy = review.accuracy[player.color];
              return (
                <td key={player.color} className="py-2 text-center text-2xl font-semibold text-stone-50">
                  {accuracy === undefined ? '…' : formatAccuracy(accuracy)}
                </td>
              );
            })}
          </tr>
          {phases &&
            (Object.keys(PHASE_LABELS) as GamePhase[]).map((phase, index, all) => (
              <tr key={phase} className={index === all.length - 1 ? 'border-b border-stone-800' : undefined}>
                <th className="py-1 pl-3 text-left font-normal text-stone-400">{PHASE_LABELS[phase]}</th>
                {players.map((player) => {
                  const value = phases[phase][player.color];
                  return (
                    <td key={player.color} className="py-1 text-center text-stone-300 tabular-nums">
                      {value === undefined ? <span className="text-stone-600" title="A partida não chegou a esta fase">—</span> : formatAccuracy(value)}
                    </td>
                  );
                })}
              </tr>
            ))}
          {SUMMARY_ORDER.map((classification) => {
            const style = CLASSIFICATIONS[classification];
            return (
              <tr key={classification}>
                <th className="py-1 text-left font-normal text-stone-300">
                  <span className="flex items-center gap-2">
                    <span
                      className="flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[11px] font-bold text-white"
                      style={{ backgroundColor: style.color }}
                      aria-hidden
                    >
                      {style.glyph}
                    </span>
                    {style.label}
                  </span>
                </th>
                {players.map((player) => (
                  <td key={player.color} className="py-1 text-center text-stone-200 tabular-nums">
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
