import type { GamePosition, ParsedGame } from '../chess/game';
import { UciEngine } from '../engine/engine';
import { ENGINE_FLAVORS, type EngineFlavorId } from '../engine/flavors';
import type { EngineTransport } from '../engine/transport';
import type { InfoLine } from '../engine/uci';
import { formatScore, whiteWinPercent, type Color } from '../eval/score';

/**
 * Configuração de uma execução. O limite da busca é `nodes` OU `depth`.
 *
 * Prefira `nodes`: com várias threads o Stockfish usa os núcleos extras para
 * calcular melhor, não para chegar mais rápido a uma profundidade, então o
 * tempo de uma busca por profundidade varia muito e explode em posições
 * táticas. Com limite de nós, o tempo é previsível (nós ÷ velocidade).
 */
export interface BenchConfig {
  flavor: EngineFlavorId;
  threads: number;
  hashMb: number;
  nodes?: number;
  depth?: number;
}

export interface PositionResult {
  ply: number;
  bestMove: string | null;
  /** Chance de vitória das brancas (0 a 100). */
  whiteWin: number;
  scoreText: string;
  depth: number;
  nodes: number;
  timeMs: number;
}

export interface BenchRun {
  config: BenchConfig;
  engineName: string;
  /** Do Worker criado até o motor responder `readyok` (inclui baixar e compilar o WASM). */
  loadMs: number;
  /** Soma do tempo de análise de todas as posições. */
  totalMs: number;
  positions: PositionResult[];
}

export interface BenchProgress {
  done: number;
  total: number;
  /** Última linha do motor na posição em análise, com quem joga nela. */
  current?: { info: InfoLine; sideToMove: Color; ply: number };
}

export interface BenchSummary {
  label: string;
  engineName: string;
  loadMs: number;
  totalMs: number;
  positions: number;
  avgMs: number;
  maxMs: number;
  /** Milhares de nós por segundo, média da partida. */
  knps: number;
}

export interface BenchComparison {
  /** Fração das posições em que o melhor lance coincide com a referência (0 a 1). */
  bestMoveAgreement: number;
  /** Diferença média de chance de vitória das brancas, em pontos percentuais. */
  meanWinDiff: number;
  maxWinDiff: number;
}

export type TransportFactory = (flavor: EngineFlavorId) => EngineTransport;

/**
 * Analisa todas as posições não terminais da partida com uma configuração.
 * Abortar o `signal` encerra o motor na hora e rejeita a promessa.
 */
export async function runBenchmark(
  game: ParsedGame,
  config: BenchConfig,
  createTransport: TransportFactory,
  onProgress?: (progress: BenchProgress) => void,
  signal?: AbortSignal,
): Promise<BenchRun> {
  signal?.throwIfAborted();
  const positions = game.positions.filter((position) => !position.isTerminal);

  const loadStart = performance.now();
  const engine = await UciEngine.start(createTransport(config.flavor), {
    Threads: config.threads,
    Hash: config.hashMb,
  });
  const loadMs = performance.now() - loadStart;
  const onAbort = () => engine.quit();
  signal?.addEventListener('abort', onAbort, { once: true });

  try {
    await engine.newGame();
    const results: PositionResult[] = [];
    let totalMs = 0;

    for (const position of positions) {
      signal?.throwIfAborted();
      onProgress?.({ done: results.length, total: positions.length });
      const start = performance.now();
      const result = await engine.search(position.fen, {
        nodes: config.nodes,
        depth: config.depth,
        onInfo: (info) =>
          onProgress?.({
            done: results.length,
            total: positions.length,
            current: { info, sideToMove: position.sideToMove, ply: position.ply },
          }),
      });
      const timeMs = performance.now() - start;
      totalMs += timeMs;
      results.push(toPositionResult(position, result.bestMove, result.lines[0], timeMs));
    }

    onProgress?.({ done: positions.length, total: positions.length });
    return { config, engineName: engine.name, loadMs, totalMs, positions: results };
  } catch (error) {
    signal?.throwIfAborted();
    throw error;
  } finally {
    signal?.removeEventListener('abort', onAbort);
    engine.quit();
  }
}

function toPositionResult(
  position: GamePosition,
  bestMove: string | null,
  line: InfoLine | undefined,
  timeMs: number,
): PositionResult {
  if (!line) {
    throw new Error(`O motor não devolveu avaliação para o lance ${position.ply}.`);
  }
  return {
    ply: position.ply,
    bestMove,
    whiteWin: whiteWinPercent(line.score, position.sideToMove),
    scoreText: formatScore(line.score, position.sideToMove),
    depth: line.depth,
    nodes: line.nodes ?? 0,
    timeMs,
  };
}

export function configLabel(config: BenchConfig): string {
  const threads = config.threads === 1 ? '1 thread' : `${config.threads} threads`;
  return `${ENGINE_FLAVORS[config.flavor].label} · ${limitLabel(config)} · ${threads}`;
}

export function limitLabel({ nodes, depth }: Pick<BenchConfig, 'nodes' | 'depth'>): string {
  if (nodes !== undefined) return formatNodes(nodes);
  return `prof. ${depth ?? '?'}`;
}

/** 500 mil nós, 2 M nós */
export function formatNodes(nodes: number): string {
  if (nodes >= 1_000_000) return `${(nodes / 1_000_000).toLocaleString('pt-BR')} M nós`;
  return `${Math.round(nodes / 1000).toLocaleString('pt-BR')} mil nós`;
}

export function summarize(run: BenchRun): BenchSummary {
  const times = run.positions.map((position) => position.timeMs);
  const nodes = run.positions.reduce((sum, position) => sum + position.nodes, 0);
  return {
    label: configLabel(run.config),
    engineName: run.engineName,
    loadMs: run.loadMs,
    totalMs: run.totalMs,
    positions: run.positions.length,
    avgMs: run.totalMs / Math.max(1, run.positions.length),
    maxMs: Math.max(0, ...times),
    knps: run.totalMs > 0 ? nodes / run.totalMs : 0,
  };
}

/** Compara uma execução com a de referência, posição a posição. */
export function compareRuns(run: BenchRun, reference: BenchRun): BenchComparison {
  const referenceByPly = new Map(reference.positions.map((position) => [position.ply, position]));
  let compared = 0;
  let agreements = 0;
  let diffSum = 0;
  let maxDiff = 0;

  for (const position of run.positions) {
    const ref = referenceByPly.get(position.ply);
    if (!ref) continue;
    compared++;
    if (position.bestMove === ref.bestMove) agreements++;
    const diff = Math.abs(position.whiteWin - ref.whiteWin);
    diffSum += diff;
    maxDiff = Math.max(maxDiff, diff);
  }

  return {
    bestMoveAgreement: compared ? agreements / compared : 0,
    meanWinDiff: compared ? diffSum / compared : 0,
    maxWinDiff: maxDiff,
  };
}

/**
 * A referência é a execução mais confiável: motor completo com o maior limite
 * de nós (ou, sem execuções por nós, a maior profundidade).
 */
export function pickReference(runs: BenchRun[]): BenchRun | undefined {
  return [...runs]
    .filter((run) => run.config.flavor === 'full')
    .sort(
      (a, b) =>
        (b.config.nodes ?? 0) - (a.config.nodes ?? 0) ||
        (b.config.depth ?? 0) - (a.config.depth ?? 0) ||
        b.config.threads - a.config.threads,
    )[0];
}

/**
 * Bateria padrão de comparação, toda por limite de nós. Responde duas
 * perguntas: lite ou completo com o mesmo orçamento, e quanto cada orçamento
 * se aproxima de uma análise bem mais funda (a referência, 8 M nós).
 */
export function comparisonMatrix(maxThreads: number): BenchConfig[] {
  const base = { threads: maxThreads, hashMb: 128 };
  return [
    { ...base, flavor: 'lite', nodes: 500_000 },
    { ...base, flavor: 'lite', nodes: 2_000_000 },
    { ...base, flavor: 'full', nodes: 500_000 },
    { ...base, flavor: 'full', nodes: 2_000_000 },
    { ...base, flavor: 'full', nodes: 8_000_000 },
  ];
}
