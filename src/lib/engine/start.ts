import { UciEngine } from './engine';
import { engineScriptPath } from './flavors';
import { WorkerTransport } from './transport';

/** Threads do motor: deixa um núcleo livre para a interface continuar fluida. */
export function engineThreads(): number {
  return Math.max(1, (navigator.hardwareConcurrency || 2) - 1);
}

/** Mensagem quando a página não pode rodar o motor multi-thread. */
export const NOT_ISOLATED_MESSAGE =
  'O Chrome não liberou a memória compartilhada que o Stockfish usa. Recarregue a aba do IziChess; se continuar, desative e ative a extensão em chrome://extensions.';

/** Sobe o Stockfish completo num Web Worker (só nas páginas da extensão). */
export async function startFullEngine(hashMb: number): Promise<UciEngine> {
  // Sem isolamento de origem cruzada não existe SharedArrayBuffer, e o motor
  // morreria com um erro sem sentido para quem usa.
  if (!globalThis.crossOriginIsolated) throw new Error(NOT_ISOLATED_MESSAGE);
  return UciEngine.start(new WorkerTransport(engineScriptPath('full')), { Threads: engineThreads(), Hash: hashMb });
}
