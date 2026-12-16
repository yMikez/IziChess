/**
 * Gera src/data/openings.json a partir da base de aberturas do Lichess
 * (https://github.com/lichess-org/chess-openings, licença CC0).
 *
 *   node scripts/build-openings.ts
 *
 * Toda posição que aparece em alguma linha da base entra no livro. As
 * posições finais de cada linha recebem o nome da abertura.
 */
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Chess } from 'chess.js';
import { positionKey } from '../src/lib/chess/fen.ts';

const SOURCE = 'https://raw.githubusercontent.com/lichess-org/chess-openings/master';
const FILES = ['a', 'b', 'c', 'd', 'e'];
const OUTPUT = resolve(import.meta.dirname, '../src/data/openings.json');

const names: Array<[eco: string, name: string]> = [];
/** chave da posição → índice em `names`, ou -1 se a posição não tem nome próprio */
const positions: Record<string, number> = {};
/** quantos lances a linha que deu nome à posição tem (prefere a mais curta) */
const namedAtLength: Record<string, number> = {};

for (const file of FILES) {
  const response = await fetch(`${SOURCE}/${file}.tsv`);
  if (!response.ok) throw new Error(`Falha ao baixar ${file}.tsv: ${response.status}`);
  const rows = (await response.text()).trim().split('\n').slice(1);

  for (const row of rows) {
    const [eco, name, pgn] = row.split('\t');
    if (!eco || !name || !pgn) continue;

    const chess = new Chess();
    chess.loadPgn(pgn);
    const moves = chess.history();
    const board = new Chess();
    for (const san of moves) {
      board.move(san);
      const key = positionKey(board.fen());
      if (!(key in positions)) positions[key] = -1;
    }

    const finalKey = positionKey(board.fen());
    const previous = namedAtLength[finalKey];
    if (previous === undefined || moves.length < previous) {
      positions[finalKey] = names.push([eco, name]) - 1;
      namedAtLength[finalKey] = moves.length;
    }
  }
}

writeFileSync(OUTPUT, JSON.stringify({ source: `${SOURCE} (CC0)`, names, positions }));
console.log(`${names.length} nomes, ${Object.keys(positions).length} posições → ${OUTPUT}`);
