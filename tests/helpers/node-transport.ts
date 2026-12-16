import { createRequire } from 'node:module';
import type { EngineTransport } from '../../src/lib/engine/transport';

const require = createRequire(import.meta.url);

interface NodeStockfish {
  processCommand(command: string): void;
  terminate(): void;
  listener?: (line: string) => void;
}

const { findEngine } = require('stockfish') as { findEngine(flavor: string): string };
const ENGINE_PATH = findEngine('lite-single');

/**
 * Stockfish (lite, single-thread) rodando no Node, para testes.
 *
 * Dois cuidados que o build de Node exige:
 * - O módulo guarda a configuração do WASM no próprio escopo, então uma segunda
 *   instância vinda do mesmo `require` quebra. Recarregamos o módulo a cada vez.
 * - Os comandos são adiados com setImmediate: chamar processCommand de dentro
 *   do callback de saída do motor reentra no WASM e quebra a busca
 *   ("RuntimeError: unreachable"). No navegador o Worker já é assíncrono.
 */
export class NodeTransport implements EngineTransport {
  private readonly engine: NodeStockfish;
  private readonly lineListeners: Array<(line: string) => void> = [];

  constructor() {
    delete require.cache[ENGINE_PATH];
    const create = require(ENGINE_PATH) as () => NodeStockfish;
    this.engine = create();
    this.engine.listener = (line) => {
      for (const listener of this.lineListeners) listener(line);
    };
  }

  send(command: string): void {
    // 'quit' no build de Node encerra o processo inteiro; terminate() basta.
    if (command === 'quit') return;
    setImmediate(() => this.engine.processCommand(command));
  }

  onLine(listener: (line: string) => void): void {
    this.lineListeners.push(listener);
  }

  onError(): void {
    // O build de Node lança exceções direto; não há canal de erro separado.
  }

  terminate(): void {
    this.engine.terminate();
  }
}
