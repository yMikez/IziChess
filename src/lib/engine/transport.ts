/**
 * Canal de texto com um motor UCI. Separado do UciEngine para que o mesmo
 * código rode no navegador (Web Worker) e nos testes (Node).
 */
export interface EngineTransport {
  send(command: string): void;
  onLine(listener: (line: string) => void): void;
  onError(listener: (error: Error) => void): void;
  terminate(): void;
}

/** Motor rodando num Web Worker (stockfish.js), dentro de uma página da extensão. */
export class WorkerTransport implements EngineTransport {
  private readonly worker: Worker;
  private readonly lineListeners: Array<(line: string) => void> = [];
  private readonly errorListeners: Array<(error: Error) => void> = [];

  constructor(scriptUrl: string) {
    this.worker = new Worker(scriptUrl);
    this.worker.onmessage = (event: MessageEvent) => {
      for (const line of String(event.data).split('\n')) {
        for (const listener of this.lineListeners) listener(line);
      }
    };
    this.worker.onerror = (event: ErrorEvent) => {
      event.preventDefault();
      this.emitError(new Error(event.message || 'O motor de xadrez parou de responder.'));
    };
    this.worker.onmessageerror = () => {
      this.emitError(new Error('Mensagem inválida vinda do motor de xadrez.'));
    };
  }

  send(command: string): void {
    this.worker.postMessage(command);
  }

  onLine(listener: (line: string) => void): void {
    this.lineListeners.push(listener);
  }

  onError(listener: (error: Error) => void): void {
    this.errorListeners.push(listener);
  }

  terminate(): void {
    this.worker.terminate();
  }

  private emitError(error: Error): void {
    for (const listener of this.errorListeners) listener(error);
  }
}
