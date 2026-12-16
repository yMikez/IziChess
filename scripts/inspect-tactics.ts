#!/usr/bin/env node
/**
 * Mostra o que o detector viu em puzzles específicos (para entender erros).
 *
 *   npx jiti scripts/inspect-tactics.ts fork fp 8     8 falsos positivos de garfo
 *   npx jiti scripts/inspect-tactics.ts pin fn 8      8 cravadas que o detector perdeu
 *   npx jiti scripts/inspect-tactics.ts skewer tp 8   8 espetos que ele acertou
 *   npx jiti scripts/inspect-tactics.ts 00008 0000D   puzzles pelo id
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Chess } from 'chess.js';
import { analyzeLine } from '../src/lib/tactics/line';

const root = resolve(import.meta.dirname, '..');
const args = process.argv.slice(2);
let ids: string[];
if (args[1] === 'tp' || args[1] === 'fp' || args[1] === 'fn') {
  const stats = JSON.parse(readFileSync(resolve(root, 'data-dev/eval-tactics.json'), 'utf8'));
  const samples: string[] = stats[args[0]!][`${args[1]}Samples`];
  ids = samples.slice(0, Number(args[2] ?? 6));
} else {
  ids = args;
}

const rows = new Map(
  readFileSync(resolve(root, 'data-dev/puzzles.csv'), 'utf8')
    .trim()
    .split('\n')
    .slice(1)
    .map((row) => [row.split(',')[0]!, row.split(',')] as const),
);

for (const id of ids) {
  const row = rows.get(id);
  if (!row) continue;
  const [, fen, movesText, , , , , themes] = row;
  const moves = movesText!.split(' ');
  const board = new Chess(fen);
  const setup = board.move({ from: moves[0]!.slice(0, 2), to: moves[0]!.slice(2, 4), promotion: moves[0]![4] });
  const line = analyzeLine(board.fen(), moves.slice(1), { maxPlies: 20, previous: { uci: moves[0]!, captured: setup.captured } });
  console.log(`\n${id}  https://lichess.org/training/${id}`);
  console.log(`  FEN: ${board.fen()}`);
  console.log(`  temas: ${themes}`);
  console.log(`  (adversário jogou ${setup.san})  solução: ${line.steps.map((s) => s.san).join(' ')}`);
  console.log(`  ganho: ${line.materialGain}${line.mate ? `  mate em ${line.mate.moves} (${line.mate.shape})` : ''}`);
  for (const { motif, step } of line.motifs) {
    console.log(`   - [${line.steps[step]!.san}] ${JSON.stringify(motif)}`);
  }
}
