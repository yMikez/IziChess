import { UciEngine } from './engine';
import { engineScriptPath } from './flavors';
import { WorkerTransport } from './transport';

/** Threads do motor: deixa um núcleo livre para a interface continuar fluida. */
export function engineThreads(): number {
  return Math.max(1, (navigator.hardwareConcurrency || 2) - 1);
}

/** Sobe o Stockfish completo num Web Worker (só nas páginas da extensão). */
export function startFullEngine(hashMb: number): Promise<UciEngine> {
  return UciEngine.start(new WorkerTransport(engineScriptPath('full')), { Threads: engineThreads(), Hash: hashMb });
}
