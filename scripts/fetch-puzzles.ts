#!/usr/bin/env node
/**
 * Baixa uma amostra do banco de puzzles do Lichess (CC0), usada só para
 * medir o detector de motivos táticos. Não vai para a extensão.
 *
 *   node scripts/fetch-puzzles.ts            60 mil puzzles em data-dev/puzzles.csv
 *   node scripts/fetch-puzzles.ts 100000     outra quantidade
 *
 * Lê o arquivo compactado em fluxo e para quando tem puzzles suficientes:
 * não baixa os ~300 MB inteiros.
 *
 * O arquivo está no formato do pzstd: antes de cada frame zstd vem um frame
 * "pulável" (magic 0x184D2A50, 4 bytes de conteúdo) com o tamanho do frame
 * seguinte. Cada frame descompacta sozinho.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { zstdDecompressSync } from 'node:zlib';

const URL = 'https://database.lichess.org/lichess_db_puzzle.csv.zst';
const SKIPPABLE_MAGIC = 0x184d2a50;
const wanted = Number(process.argv[2] ?? 60_000);
const outDir = resolve(import.meta.dirname, '../data-dev');
const outFile = resolve(outDir, 'puzzles.csv');

const controller = new AbortController();
const response = await fetch(URL, { signal: controller.signal });
if (!response.ok || !response.body) throw new Error(`Falhou: ${response.status}`);
const reader = response.body.getReader();

let pending = Buffer.alloc(0);
let text = '';
const lines: string[] = [];

/** Descompacta os frames completos que já chegaram. */
function drain(): void {
  while (pending.length >= 12) {
    const magic = pending.readUInt32LE(0);
    if (magic !== SKIPPABLE_MAGIC) throw new Error('Formato inesperado: esperava o frame de tamanho do pzstd.');
    const skipSize = pending.readUInt32LE(4);
    const frameSize = pending.readUInt32LE(8);
    const start = 8 + skipSize;
    if (pending.length < start + frameSize) return;
    text += zstdDecompressSync(pending.subarray(start, start + frameSize)).toString('utf8');
    pending = pending.subarray(start + frameSize);
    const parts = text.split('\n');
    text = parts.pop() ?? '';
    for (const line of parts) lines.push(line);
    if (lines.length > wanted) return;
  }
}

while (lines.length <= wanted) {
  const { value, done } = await reader.read();
  if (done) break;
  pending = Buffer.concat([pending, value]);
  drain();
}
controller.abort();

mkdirSync(outDir, { recursive: true });
writeFileSync(outFile, `${lines.slice(0, wanted + 1).join('\n')}\n`);
console.log(`${Math.min(lines.length - 1, wanted)} puzzles em ${outFile}`);
process.exit(0);
