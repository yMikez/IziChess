#!/usr/bin/env node
/**
 * Mede o detector de motivos táticos contra os temas dos puzzles do Lichess.
 *
 *   npm run eval:tactics              todos os puzzles de data-dev/puzzles.csv
 *   npm run eval:tactics -- 10000     só os primeiros 10 mil
 *
 * Para cada puzzle, roda o detector na solução (do ponto de vista de quem
 * resolve) e compara com os temas marcados. Precisão = quando o detector diz
 * "garfo", o puzzle é mesmo de garfo. Os temas do Lichess não são exaustivos
 * (um puzzle de garfo pode ter uma cravada não marcada), então a precisão
 * medida é um piso: os falsos positivos vão para data-dev/eval-tactics.json
 * para conferir na mão.
 *
 * Pré-requisito: node scripts/fetch-puzzles.ts
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Chess } from 'chess.js';
import { analyzeLine, type LineAnalysis } from '../src/lib/tactics/line';

const root = resolve(import.meta.dirname, '..');
const limit = Number(process.argv[2] ?? Infinity);

type Check = (line: LineAnalysis) => boolean;
const has = (type: string): Check => (line) => line.motifs.some(({ motif }) => motif.type === type);

/** Tema do Lichess → o que o detector precisa achar. */
const THEMES: Record<string, Check> = {
  fork: has('fork'),
  pin: has('pin'),
  skewer: has('skewer'),
  discoveredAttack: has('discovered-attack'),
  discoveredCheck: (line) => line.motifs.some(({ motif }) => motif.type === 'discovered-attack' && motif.check),
  doubleCheck: has('double-check'),
  hangingPiece: has('hanging-piece'),
  trappedPiece: has('trapped-piece'),
  promotion: has('promotion'),
  mate: (line) => line.mate !== undefined,
  backRankMate: (line) => line.mate?.shape === 'back-rank',
  smotheredMate: (line) => line.mate?.shape === 'smothered',
};

interface Stat {
  tp: number;
  fp: number;
  fn: number;
  tpSamples: string[];
  fpSamples: string[];
  fnSamples: string[];
}
const stats: Record<string, Stat> = Object.fromEntries(
  Object.keys(THEMES).map((theme) => [theme, { tp: 0, fp: 0, fn: 0, tpSamples: [], fpSamples: [], fnSamples: [] }]),
);

const rows = readFileSync(resolve(root, 'data-dev/puzzles.csv'), 'utf8').trim().split('\n').slice(1);
const started = Date.now();
let count = 0;
for (const row of rows) {
  if (count >= limit) break;
  const [id, fen, movesText, , , , , themesText] = row.split(',');
  if (!id || !fen || !movesText || themesText === undefined) continue;
  const moves = movesText.split(' ');
  const board = new Chess(fen);
  let setup;
  try {
    setup = board.move({ from: moves[0]!.slice(0, 2), to: moves[0]!.slice(2, 4), promotion: moves[0]![4] });
  } catch {
    continue;
  }
  const line = analyzeLine(board.fen(), moves.slice(1), { maxPlies: 20, previous: { uci: moves[0]!, captured: setup.captured } });
  const themes = new Set(themesText.split(' '));
  for (const [theme, check] of Object.entries(THEMES)) {
    const stat = stats[theme]!;
    const found = check(line);
    const expected = themes.has(theme);
    if (found && expected) {
      stat.tp++;
      if (stat.tpSamples.length < 40) stat.tpSamples.push(id);
    }
    else if (found) {
      stat.fp++;
      if (stat.fpSamples.length < 40) stat.fpSamples.push(id);
    } else if (expected) {
      stat.fn++;
      if (stat.fnSamples.length < 40) stat.fnSamples.push(id);
    }
  }
  count++;
}

const pct = (value: number) => (Number.isFinite(value) ? `${(value * 100).toFixed(1)}%` : '–');
console.log(`${count} puzzles em ${((Date.now() - started) / 1000).toFixed(1)} s\n`);
console.log('tema               precisão  cobertura   acertos  falsos+  perdidos');
for (const [theme, { tp, fp, fn }] of Object.entries(stats)) {
  console.log(
    `${theme.padEnd(18)} ${pct(tp / (tp + fp)).padStart(8)}  ${pct(tp / (tp + fn)).padStart(9)}   ${String(tp).padStart(7)}  ${String(fp).padStart(7)}  ${String(fn).padStart(8)}`,
  );
}
writeFileSync(resolve(root, 'data-dev/eval-tactics.json'), JSON.stringify(stats, null, 2));
