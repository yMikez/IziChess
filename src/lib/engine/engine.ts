import type { EngineTransport } from './transport';
import { parseBestMove, parseInfo, type BestMove, type InfoLine } from './uci';

export type OptionValue = string | number | boolean;

/** Limite da busca. Informe um deles; sem nenhum, a busca vai até profundidade 18. */
export interface SearchLimits {
  depth?: number;
  nodes?: number;
  movetimeMs?: number;
}

export interface SearchOptions extends SearchLimits {
  /** Quantas linhas alternativas calcular (1 = só a melhor). */
  multiPv?: number;
  /** Chamado a cada linha `info` com pontuação, para mostrar progresso. */
  onInfo?: (info: InfoLine) => void;
}

export interface SearchResult extends BestMove {
  /** Linha final de cada multipv, ordenadas (lines[0] é a melhor). */
  lines: InfoLine[];
}

interface PendingWait {
  /** Recebe cada linha do motor; devolve true quando a espera terminou. */
  onLine(line: string): boolean;
  reject(error: Error): void;
}

const DEFAULT_DEPTH = 18;

/**
 * Cliente UCI. Serializa as buscas (uma de cada vez) e transforma o texto do
 * motor em objetos tipados.
 */
export class UciEngine {
  name = '';

  private readonly pending = new Set<PendingWait>();
  private readonly options = new Map<string, string>();
  private queue: Promise<unknown> = Promise.resolve();
  private failure: Error | null = null;
  private closed = false;

  private constructor(private readonly transport: EngineTransport) {
    transport.onLine((line) => this.dispatch(line));
    transport.onError((error) => this.fail(error));
  }

  /**
   * Inicia o protocolo (`uci`), aplica as opções e espera o motor ficar pronto.
   * `timeoutMs` cobre o carregamento do WASM, que no motor completo leva alguns segundos.
   */
  static async start(
    transport: EngineTransport,
    options: Record<string, OptionValue> = {},
    timeoutMs = 60_000,
  ): Promise<UciEngine> {
    const engine = new UciEngine(transport);
    const timer = setTimeout(
      () => engine.fail(new Error(`O motor não respondeu em ${timeoutMs / 1000}s.`)),
      timeoutMs,
    );
    try {
      const handshake = engine.waitFor((line) => {
        if (line.startsWith('id name ')) engine.name = line.slice('id name '.length).trim();
        return line === 'uciok';
      });
      transport.send('uci');
      await handshake;
      for (const [name, value] of Object.entries(options)) engine.sendOption(name, value);
      await engine.isReady();
      return engine;
    } catch (error) {
      transport.terminate();
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  isReady(): Promise<void> {
    const ready = this.waitFor((line) => line === 'readyok');
    this.transport.send('isready');
    return ready.then(() => undefined);
  }

  /** Altera uma opção UCI (ex.: Threads, Hash) entre buscas. */
  setOption(name: string, value: OptionValue): Promise<void> {
    return this.enqueue(async () => {
      if (this.sendOption(name, value)) await this.isReady();
    });
  }

  /** Avisa o motor de que começou outra partida (limpa a tabela de hash). */
  newGame(): Promise<void> {
    return this.enqueue(async () => {
      this.transport.send('ucinewgame');
      await this.isReady();
    });
  }

  /** Analisa uma posição (FEN). Buscas pedidas em sequência rodam em fila. */
  search(fen: string, options: SearchOptions = {}): Promise<SearchResult> {
    return this.enqueue(() => this.runSearch(fen, options));
  }

  /** Interrompe a busca atual; ela termina devolvendo o melhor lance até então. */
  stop(): void {
    this.transport.send('stop');
  }

  /** Encerra o motor. Pode ser chamado mais de uma vez. */
  quit(): void {
    if (this.closed) return;
    this.closed = true;
    this.fail(new Error('O motor foi encerrado.'));
    try {
      this.transport.send('quit');
    } finally {
      this.transport.terminate();
    }
  }

  private runSearch(fen: string, options: SearchOptions): Promise<SearchResult> {
    this.sendOption('MultiPV', options.multiPv ?? 1);

    const finalLines = new Map<number, InfoLine>();
    const done = new Promise<SearchResult>((resolve, reject) => {
      this.addWait({
        onLine: (line) => {
          if (line.startsWith('info ')) {
            const info = parseInfo(line);
            if (!info) return false;
            // Uma linha com pontuação exata vale mais que um limite (lower/upperbound)
            // da mesma profundidade; uma linha mais profunda sempre substitui.
            const previous = finalLines.get(info.multipv);
            if (!info.bound || !previous || previous.depth < info.depth) {
              finalLines.set(info.multipv, info);
            }
            options.onInfo?.(info);
            return false;
          }
          const best = parseBestMove(line);
          if (!best) return false;
          const lines = [...finalLines.values()].sort((a, b) => a.multipv - b.multipv);
          resolve({ ...best, lines });
          return true;
        },
        reject,
      });
    });

    this.transport.send(`position fen ${fen}`);
    this.transport.send(`go ${formatLimits(options)}`);
    return done;
  }

  /** Envia `setoption` se o valor mudou. Devolve true se enviou. */
  private sendOption(name: string, value: OptionValue): boolean {
    const text = String(value);
    if (this.options.get(name) === text) return false;
    this.options.set(name, text);
    this.transport.send(`setoption name ${name} value ${text}`);
    return true;
  }

  private enqueue<T>(task: () => Promise<T>): Promise<T> {
    const run = this.queue.then(() => {
      if (this.failure) throw this.failure;
      return task();
    });
    // A fila segue mesmo se uma tarefa falhar; quem chamou recebe o erro.
    this.queue = run.catch(() => undefined);
    return run;
  }

  private waitFor(predicate: (line: string) => boolean): Promise<string> {
    return new Promise((resolve, reject) => {
      this.addWait({
        onLine: (line) => {
          if (!predicate(line)) return false;
          resolve(line);
          return true;
        },
        reject,
      });
    });
  }

  private addWait(wait: PendingWait): void {
    if (this.failure) {
      wait.reject(this.failure);
      return;
    }
    this.pending.add(wait);
  }

  private dispatch(rawLine: string): void {
    const line = rawLine.trim();
    if (!line) return;
    for (const wait of [...this.pending]) {
      if (wait.onLine(line)) this.pending.delete(wait);
    }
  }

  private fail(error: Error): void {
    if (this.failure) return;
    this.failure = error;
    for (const wait of this.pending) wait.reject(error);
    this.pending.clear();
  }
}

function formatLimits({ depth, nodes, movetimeMs }: SearchLimits): string {
  if (nodes !== undefined) return `nodes ${Math.round(nodes)}`;
  if (movetimeMs !== undefined) return `movetime ${Math.round(movetimeMs)}`;
  return `depth ${Math.round(depth ?? DEFAULT_DEPTH)}`;
}
