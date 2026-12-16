/**
 * Builds do Stockfish 19 (stockfish.js) que a extensão distribui.
 *
 * Os dois são multi-thread: precisam de `crossOriginIsolated`, que as páginas
 * da extensão têm (ver wxt.config.ts). Com Threads=1 eles se comportam como
 * single-thread, então não precisamos distribuir as versões "-single".
 */
export interface EngineFlavor {
  id: EngineFlavorId;
  label: string;
  description: string;
  script: string;
  wasm: string;
  approxSizeMb: number;
}

export type EngineFlavorId = 'full' | 'lite';

export const ENGINE_FLAVORS: Record<EngineFlavorId, EngineFlavor> = {
  full: {
    id: 'full',
    label: 'Completo',
    description: 'Rede neural grande. Mais forte, mais pesado para carregar.',
    script: 'stockfish-19.js',
    wasm: 'stockfish-19.wasm',
    approxSizeMb: 94,
  },
  lite: {
    id: 'lite',
    label: 'Lite',
    description: 'Rede neural de ~1 MB. Carrega na hora, mas é mais fraco.',
    script: 'stockfish-19-lite.js',
    wasm: 'stockfish-19-lite.wasm',
    approxSizeMb: 1.7,
  },
};

/** Caminho do script do motor dentro da extensão (servido de /engine). */
export function engineScriptPath(flavor: EngineFlavorId): string {
  return `/engine/${ENGINE_FLAVORS[flavor].script}`;
}
