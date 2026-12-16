/**
 * Gera src/data/puzzles.json: os problemas por tema que vão na extensão,
 * tirados do banco de puzzles do Lichess (CC0).
 *
 *   node scripts/fetch-puzzles.ts        baixa a amostra em data-dev/puzzles.csv
 *   npx jiti scripts/build-puzzles.ts    escolhe os problemas
 *
 * Só entram puzzles bem avaliados e muito jogados. Em cada tema, a escolha
 * se espalha por faixas de rating (600 a 2300) para servir do iniciante ao
 * avançado.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { PUZZLE_THEMES, type PuzzleTheme } from '../src/lib/training/themes.ts';

const INPUT = resolve(import.meta.dirname, '../data-dev/puzzles.csv');
const OUTPUT = resolve(import.meta.dirname, '../src/data/puzzles.json');
const PER_THEME = 100;
const MIN_RATING = 600;
const MAX_RATING = 2300;
const BUCKET = 100;

interface Row {
  id: string;
  fen: string;
  moves: string;
  rating: number;
  popularity: number;
  tags: Set<string>;
}

const [header, ...lines] = readFileSync(INPUT, 'utf8').trim().split('\n');
const columns = header!.split(',');
const at = (name: string) => columns.indexOf(name);
const rows: Row[] = [];
for (const line of lines) {
  const cells = line.split(',');
  const rating = Number(cells[at('Rating')]);
  const popularity = Number(cells[at('Popularity')]);
  const plays = Number(cells[at('NbPlays')]);
  const deviation = Number(cells[at('RatingDeviation')]);
  if (popularity < 85 || plays < 300 || deviation > 90 || rating < MIN_RATING || rating > MAX_RATING) continue;
  rows.push({
    id: cells[at('PuzzleId')]!,
    fen: cells[at('FEN')]!,
    moves: cells[at('Moves')]!,
    rating,
    popularity,
    tags: new Set(cells[at('Themes')]!.split(' ')),
  });
}

/** Rodízio pelas faixas de rating, os mais populares primeiro em cada faixa. */
function spread(candidates: Row[], count: number): Row[] {
  const buckets = new Map<number, Row[]>();
  for (const row of candidates) {
    const bucket = Math.floor(row.rating / BUCKET);
    buckets.set(bucket, [...(buckets.get(bucket) ?? []), row]);
  }
  for (const bucket of buckets.values()) bucket.sort((a, b) => b.popularity - a.popularity || a.id.localeCompare(b.id));
  const ordered = [...buckets.keys()].sort((a, b) => a - b).map((key) => buckets.get(key)!);
  const chosen: Row[] = [];
  for (let round = 0; chosen.length < count && ordered.some((bucket) => bucket.length > round); round++) {
    for (const bucket of ordered) {
      if (chosen.length >= count) break;
      const row = bucket[round];
      if (row) chosen.push(row);
    }
  }
  return chosen.sort((a, b) => a.rating - b.rating);
}

const puzzles: Array<[id: string, fen: string, moves: string, rating: number]> = [];
const indexOf = new Map<string, number>();
const themes = {} as Record<PuzzleTheme, number[]>;

for (const [theme, info] of Object.entries(PUZZLE_THEMES) as Array<[PuzzleTheme, (typeof PUZZLE_THEMES)[PuzzleTheme]]>) {
  const candidates = rows.filter(
    (row) => info.lichess.some((tag) => row.tags.has(tag)) && (!info.require || info.require.some((tag) => row.tags.has(tag))),
  );
  const chosen = spread(candidates, PER_THEME);
  themes[theme] = chosen.map((row) => {
    let index = indexOf.get(row.id);
    if (index === undefined) {
      index = puzzles.length;
      indexOf.set(row.id, index);
      puzzles.push([row.id, row.fen, row.moves, row.rating]);
    }
    return index;
  });
  console.log(`${theme}: ${chosen.length} (${chosen[0]?.rating}–${chosen.at(-1)?.rating}) de ${candidates.length}`);
}

writeFileSync(OUTPUT, `${JSON.stringify({ source: 'Lichess puzzle database (CC0)', puzzles, themes })}\n`);
console.log(`${puzzles.length} puzzles em ${OUTPUT}`);
