import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  comparisonMatrix,
  compareRuns,
  configLabel,
  formatNodes,
  pickReference,
  runBenchmark,
  summarize,
  type BenchComparison,
  type BenchConfig,
  type BenchProgress,
  type BenchRun,
  type BenchSummary,
} from '../../lib/bench/benchmark';
import { parsePgn, type ParsedGame } from '../../lib/chess/game';
import { KASPAROV_TOPALOV_1999, SAMPLE_GAMES } from '../../lib/chess/sample-games';
import { ENGINE_FLAVORS, engineScriptPath, type EngineFlavorId } from '../../lib/engine/flavors';
import { WorkerTransport } from '../../lib/engine/transport';
import { formatScore } from '../../lib/eval/score';
import { formatDuration, formatPercent, formatPoints, formatSpeed } from './format';

interface ResultRow {
  run: BenchRun;
  summary: BenchSummary;
  comparison?: BenchComparison;
  isReference: boolean;
}

interface Job {
  label: string;
  index: number;
  count: number;
  /** performance.now() do início desta configuração (inclui carregar o motor). */
  startedAt: number;
  progress?: BenchProgress;
}

type LimitMode = 'nodes' | 'depth';

interface FormState {
  flavor: EngineFlavorId;
  threads: number;
  hashMb: number;
  limitMode: LimitMode;
  nodes: number;
  depth: number;
}

/** Relatório lido pelo `npm run bench` (scripts/bench.mjs). */
interface AutomationReport {
  status: 'running' | 'done' | 'error';
  system: SystemInfo;
  job?: { label: string; index: number; count: number; done: number; total: number };
  results: Array<BenchSummary & Partial<BenchComparison> & { isReference: boolean }>;
  error?: string;
}

interface SystemInfo {
  crossOriginIsolated: boolean;
  cores: number;
  defaultThreads: number;
}

declare global {
  interface Window {
    __izichessBench?: AutomationReport;
  }
}

const PASTE_PGN = 'pgn';
const HASH_OPTIONS = [64, 128, 256];
const NODE_OPTIONS = [250_000, 500_000, 1_000_000, 2_000_000, 4_000_000, 8_000_000];

const createTransport = (flavor: EngineFlavorId) => new WorkerTransport(engineScriptPath(flavor));

function readSystemInfo(): SystemInfo {
  const cores = navigator.hardwareConcurrency || 2;
  return {
    crossOriginIsolated: self.crossOriginIsolated,
    cores,
    // Deixa um núcleo livre para a interface continuar fluida.
    defaultThreads: Math.max(1, cores - 1),
  };
}

function automationConfigs(mode: string | null, threads: number): BenchConfig[] | null {
  if (mode === 'matrix') return comparisonMatrix(threads);
  if (mode === 'quick') {
    return [
      { flavor: 'lite', threads, hashMb: 64, nodes: 200_000 },
      { flavor: 'full', threads, hashMb: 64, nodes: 200_000 },
    ];
  }
  return null;
}

function toBenchConfig({ limitMode, nodes, depth, ...rest }: FormState): BenchConfig {
  return limitMode === 'nodes' ? { ...rest, nodes } : { ...rest, depth };
}

function buildRows(runs: BenchRun[]): ResultRow[] {
  const reference = pickReference(runs);
  return runs.map((run) => ({
    run,
    summary: summarize(run),
    comparison: reference && run !== reference ? compareRuns(run, reference) : undefined,
    isReference: run === reference,
  }));
}

export function EngineLab() {
  const system = useMemo(readSystemInfo, []);
  const [gameChoice, setGameChoice] = useState(KASPAROV_TOPALOV_1999.id);
  const [pgnText, setPgnText] = useState('');
  const [config, setConfig] = useState<FormState>({
    flavor: 'full',
    threads: system.defaultThreads,
    hashMb: 128,
    limitMode: 'nodes',
    nodes: 1_000_000,
    depth: 14,
  });
  const [runs, setRuns] = useState<BenchRun[]>([]);
  const [job, setJob] = useState<Job | null>(null);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const autoStarted = useRef(false);

  const rows = useMemo(() => buildRows(runs), [runs]);

  const loadGame = useCallback((): ParsedGame => {
    if (gameChoice === PASTE_PGN) return parsePgn(pgnText);
    const sample = SAMPLE_GAMES.find((game) => game.id === gameChoice) ?? KASPAROV_TOPALOV_1999;
    return parsePgn(sample.pgn);
  }, [gameChoice, pgnText]);

  const runConfigs = useCallback(async (configs: BenchConfig[], game: ParsedGame) => {
    const controller = new AbortController();
    abortRef.current = controller;
    setError(null);
    try {
      for (const [index, item] of configs.entries()) {
        const label = configLabel(item);
        const startedAt = performance.now();
        setJob({ label, index, count: configs.length, startedAt });
        const run = await runBenchmark(
          game,
          item,
          createTransport,
          (progress) => setJob({ label, index, count: configs.length, startedAt, progress }),
          controller.signal,
        );
        setRuns((previous) => [...previous, run]);
      }
    } catch (caught) {
      if (!controller.signal.aborted) setError((caught as Error).message);
    } finally {
      abortRef.current = null;
      setJob(null);
    }
  }, []);

  const start = (configs: BenchConfig[]) => {
    let game: ParsedGame;
    try {
      game = loadGame();
    } catch (caught) {
      setError((caught as Error).message);
      return;
    }
    void runConfigs(configs, game);
  };

  // ?bench=matrix (bateria completa) ou ?bench=quick (só confere que os motores
  // carregam) rodam sozinhos ao abrir a página. Usado pelo npm run bench.
  useEffect(() => {
    if (autoStarted.current) return;
    const mode = new URLSearchParams(location.search).get('bench');
    const configs = automationConfigs(mode, system.defaultThreads);
    if (!configs) return;
    autoStarted.current = true;
    void runConfigs(configs, parsePgn(KASPAROV_TOPALOV_1999.pgn));
  }, [runConfigs, system.defaultThreads]);

  useEffect(() => {
    window.__izichessBench = {
      status: error ? 'error' : job ? 'running' : 'done',
      system,
      job: job
        ? { label: job.label, index: job.index, count: job.count, done: job.progress?.done ?? 0, total: job.progress?.total ?? 0 }
        : undefined,
      results: rows.map((row) => ({ ...row.summary, ...row.comparison, isReference: row.isReference })),
      error: error ?? undefined,
    };
  }, [rows, job, error, system]);

  const running = job !== null;

  return (
    <div className="mx-auto max-w-6xl px-6 py-8">
      <header className="mb-8 flex items-center gap-4">
        <div
          aria-hidden
          className="flex size-14 items-center justify-center rounded-2xl bg-amber-400 text-4xl text-stone-900 shadow-lg shadow-amber-400/20"
        >
          ♞
        </div>
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-stone-50">IziChess</h1>
          <p className="text-stone-400">Laboratório do motor · fase 1</p>
        </div>
      </header>

      <p className="mb-8 max-w-3xl text-stone-300">
        Mede quanto tempo o Stockfish leva para analisar uma partida inteira neste computador e quanto cada
        configuração concorda com a análise mais profunda. É com esses números que vamos escolher o motor e a
        profundidade da análise de verdade.
      </p>

      <div className="grid gap-6 lg:grid-cols-[22rem_1fr]">
        <div className="space-y-6">
          <SystemPanel system={system} />

          <section className="rounded-2xl border border-stone-800 bg-stone-900 p-5">
            <h2 className="mb-4 font-semibold text-stone-100">Configuração</h2>

            <Field label="Partida">
              <select
                aria-label="Partida"
                className="w-full rounded-lg border border-stone-700 bg-stone-800 px-3 py-2"
                value={gameChoice}
                disabled={running}
                onChange={(event) => setGameChoice(event.target.value)}
              >
                {SAMPLE_GAMES.map((game) => (
                  <option key={game.id} value={game.id}>
                    {game.title}
                  </option>
                ))}
                <option value={PASTE_PGN}>Colar um PGN…</option>
              </select>
              {gameChoice === PASTE_PGN && (
                <textarea
                  aria-label="PGN da partida"
                  className="mt-2 h-32 w-full rounded-lg border border-stone-700 bg-stone-800 px-3 py-2 font-mono text-xs"
                  placeholder="1. e4 e5 2. Nf3 ..."
                  value={pgnText}
                  disabled={running}
                  onChange={(event) => setPgnText(event.target.value)}
                />
              )}
            </Field>

            <Field label="Motor">
              <div className="grid grid-cols-2 gap-2">
                {Object.values(ENGINE_FLAVORS).map((flavor) => (
                  <button
                    key={flavor.id}
                    type="button"
                    disabled={running}
                    title={flavor.description}
                    onClick={() => setConfig({ ...config, flavor: flavor.id })}
                    className={`rounded-lg border px-3 py-2 text-left transition ${
                      config.flavor === flavor.id
                        ? 'border-amber-400 bg-amber-400/10 text-amber-200'
                        : 'border-stone-700 bg-stone-800 hover:border-stone-500'
                    }`}
                  >
                    <span className="block font-medium">{flavor.label}</span>
                    <span className="text-xs text-stone-400">
                      {flavor.approxSizeMb.toLocaleString('pt-BR')} MB
                    </span>
                  </button>
                ))}
              </div>
            </Field>

            <Slider
              label="Threads"
              value={config.threads}
              min={1}
              max={system.cores}
              disabled={running}
              onChange={(threads) => setConfig({ ...config, threads })}
            />

            <Field label="Limite da busca">
              <div className="mb-2 grid grid-cols-2 gap-2">
                {(
                  [
                    ['nodes', 'Nós', 'Tempo previsível: nós ÷ velocidade.'],
                    ['depth', 'Profundidade', 'Com várias threads o tempo varia muito entre posições.'],
                  ] as const
                ).map(([mode, label, hint]) => (
                  <button
                    key={mode}
                    type="button"
                    disabled={running}
                    title={hint}
                    onClick={() => setConfig({ ...config, limitMode: mode })}
                    className={`rounded-lg border px-3 py-1.5 text-sm transition ${
                      config.limitMode === mode
                        ? 'border-amber-400 bg-amber-400/10 text-amber-200'
                        : 'border-stone-700 bg-stone-800 hover:border-stone-500'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {config.limitMode === 'nodes' ? (
                <select
                  aria-label="Nós por posição"
                  className="w-full rounded-lg border border-stone-700 bg-stone-800 px-3 py-2"
                  value={config.nodes}
                  disabled={running}
                  onChange={(event) => setConfig({ ...config, nodes: Number(event.target.value) })}
                >
                  {NODE_OPTIONS.map((nodes) => (
                    <option key={nodes} value={nodes}>
                      {formatNodes(nodes)} por posição
                    </option>
                  ))}
                </select>
              ) : (
                <Slider
                  label="Profundidade"
                  value={config.depth}
                  min={8}
                  max={24}
                  disabled={running}
                  onChange={(depth) => setConfig({ ...config, depth })}
                />
              )}
            </Field>

            <Field label="Hash">
              <select
                aria-label="Hash"
                className="w-full rounded-lg border border-stone-700 bg-stone-800 px-3 py-2"
                value={config.hashMb}
                disabled={running}
                onChange={(event) => setConfig({ ...config, hashMb: Number(event.target.value) })}
              >
                {HASH_OPTIONS.map((mb) => (
                  <option key={mb} value={mb}>
                    {mb} MB
                  </option>
                ))}
              </select>
            </Field>

            <div className="mt-6 space-y-2">
              {running ? (
                <button
                  type="button"
                  onClick={() => abortRef.current?.abort()}
                  className="w-full rounded-lg bg-rose-500 px-4 py-2.5 font-semibold text-white hover:bg-rose-400"
                >
                  Cancelar
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    disabled={!system.crossOriginIsolated}
                    onClick={() => start([toBenchConfig(config)])}
                    className="w-full rounded-lg bg-amber-400 px-4 py-2.5 font-semibold text-stone-900 hover:bg-amber-300 disabled:opacity-40"
                  >
                    Analisar partida
                  </button>
                  <button
                    type="button"
                    disabled={!system.crossOriginIsolated}
                    onClick={() => start(comparisonMatrix(system.defaultThreads))}
                    className="w-full rounded-lg border border-stone-600 px-4 py-2.5 font-medium text-stone-200 hover:border-stone-400 disabled:opacity-40"
                  >
                    Rodar comparação completa
                  </button>
                  <p className="text-xs leading-relaxed text-stone-500">
                    A comparação roda {comparisonMatrix(1).length} configurações seguidas e leva uns 5 minutos.
                    Não rode outra análise ao mesmo tempo (nem em outra janela): elas disputam os mesmos núcleos
                    e os números saem errados.
                  </p>
                </>
              )}
            </div>
          </section>
        </div>

        <div className="space-y-6">
          {job && <ProgressPanel job={job} />}
          {error && (
            <div className="rounded-2xl border border-rose-500/40 bg-rose-500/10 p-4 text-rose-200">{error}</div>
          )}
          <ResultsPanel rows={rows} onClear={running ? undefined : () => setRuns([])} />
        </div>
      </div>
    </div>
  );
}

function SystemPanel({ system }: { system: SystemInfo }) {
  return (
    <section className="rounded-2xl border border-stone-800 bg-stone-900 p-5">
      <h2 className="mb-3 font-semibold text-stone-100">Este computador</h2>
      <dl className="space-y-2 text-sm">
        <div className="flex justify-between">
          <dt className="text-stone-400">Núcleos lógicos</dt>
          <dd>{system.cores}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-stone-400">Multi-thread</dt>
          <dd className={system.crossOriginIsolated ? 'text-emerald-400' : 'text-rose-400'}>
            {system.crossOriginIsolated ? 'disponível' : 'indisponível'}
          </dd>
        </div>
      </dl>
      {!system.crossOriginIsolated && (
        <p className="mt-3 text-sm text-rose-300">
          A página não está isolada (crossOriginIsolated = false), então o motor multi-thread não carrega. Confira
          as chaves cross_origin_* no manifesto.
        </p>
      )}
    </section>
  );
}

function ProgressPanel({ job }: { job: Job }) {
  const { progress } = job;
  const fraction = progress ? progress.done / Math.max(1, progress.total) : 0;
  const current = progress?.current;
  const elapsedMs = performance.now() - job.startedAt;
  const remainingMs =
    progress && progress.done > 0 ? (elapsedMs / progress.done) * (progress.total - progress.done) : undefined;

  return (
    <section className="rounded-2xl border border-amber-400/30 bg-stone-900 p-5">
      <div className="mb-2 flex items-baseline justify-between gap-4">
        <h2 className="font-semibold text-stone-100">{job.label}</h2>
        {job.count > 1 && (
          <span className="text-sm text-stone-400">
            configuração {job.index + 1} de {job.count}
          </span>
        )}
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-stone-800">
        <div className="h-full bg-amber-400 transition-[width]" style={{ width: `${fraction * 100}%` }} />
      </div>
      <p className="mt-3 font-mono text-sm text-stone-300">
        {!progress
          ? 'Carregando o motor…'
          : current
            ? `posição ${progress.done + 1}/${progress.total} · prof. ${current.info.depth} · ${formatScore(
                current.info.score,
                current.sideToMove,
              )} · melhor ${current.info.pv[0] ?? '…'}${
                current.info.nps ? ` · ${formatSpeed(current.info.nps / 1000)}` : ''
              }`
            : `posição ${progress.done}/${progress.total}`}
      </p>
      <p className="mt-1 text-sm text-stone-400">
        decorrido {formatDuration(elapsedMs)}
        {remainingMs !== undefined && ` · faltam ~${formatDuration(remainingMs)}`}
      </p>
    </section>
  );
}

function ResultsPanel({ rows, onClear }: { rows: ResultRow[]; onClear?: () => void }) {
  if (rows.length === 0) {
    return (
      <section className="rounded-2xl border border-dashed border-stone-700 p-8 text-center text-stone-400">
        Nenhum resultado ainda. Rode uma análise ou a comparação completa.
      </section>
    );
  }

  return (
    <section className="rounded-2xl border border-stone-800 bg-stone-900 p-5">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="font-semibold text-stone-100">Resultados</h2>
        {onClear && (
          <button type="button" onClick={onClear} className="text-sm text-stone-400 hover:text-stone-200">
            Limpar
          </button>
        )}
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm tabular-nums">
          <thead className="text-left text-stone-400">
            <tr className="border-b border-stone-800">
              <th className="py-2 pr-4 font-medium">Configuração</th>
              <th className="py-2 pr-4 text-right font-medium">Carregar</th>
              <th className="py-2 pr-4 text-right font-medium">Partida inteira</th>
              <th className="py-2 pr-4 text-right font-medium">Média/lance</th>
              <th className="py-2 pr-4 text-right font-medium">Pior lance</th>
              <th className="py-2 pr-4 text-right font-medium">Velocidade</th>
              <th className="py-2 pr-4 text-right font-medium">Mesmo lance</th>
              <th className="py-2 text-right font-medium">Diferença</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ summary, comparison, isReference }, index) => (
              <tr key={index} className="border-b border-stone-800/60 last:border-0">
                <td className="py-2 pr-4">
                  {summary.label}
                  {isReference && (
                    <span className="ml-2 rounded bg-emerald-500/15 px-1.5 py-0.5 text-xs text-emerald-300">
                      referência
                    </span>
                  )}
                </td>
                <td className="py-2 pr-4 text-right">{formatDuration(summary.loadMs)}</td>
                <td className="py-2 pr-4 text-right font-semibold text-stone-100">
                  {formatDuration(summary.totalMs)}
                </td>
                <td className="py-2 pr-4 text-right">{formatDuration(summary.avgMs)}</td>
                <td className="py-2 pr-4 text-right">{formatDuration(summary.maxMs)}</td>
                <td className="py-2 pr-4 text-right">{formatSpeed(summary.knps)}</td>
                <td className="py-2 pr-4 text-right">
                  {comparison ? formatPercent(comparison.bestMoveAgreement) : '—'}
                </td>
                <td className="py-2 text-right" title={comparison ? `máx. ${formatPoints(comparison.maxWinDiff)}` : ''}>
                  {comparison ? formatPoints(comparison.meanWinDiff) : '—'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-4 text-xs leading-relaxed text-stone-500">
        <strong className="text-stone-400">Mesmo lance</strong>: em quantas posições o melhor lance coincide com o
        da referência (motor completo, maior profundidade). <strong className="text-stone-400">Diferença</strong>:
        quanto a chance de vitória estimada se afasta da referência, em média, em pontos percentuais. A busca
        multi-thread não é determinística, então rodar a mesma configuração duas vezes pode variar um pouco.
      </p>
    </section>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="mb-4" role="group" aria-label={label}>
      <span className="mb-1.5 block text-sm text-stone-400">{label}</span>
      {children}
    </div>
  );
}

function Slider(props: {
  label: string;
  value: number;
  min: number;
  max: number;
  disabled: boolean;
  onChange: (value: number) => void;
}) {
  return (
    <label className="mb-4 block">
      <span className="mb-1.5 flex justify-between text-sm text-stone-400">
        {props.label}
        <span className="font-medium text-stone-100 tabular-nums">{props.value}</span>
      </span>
      <input
        type="range"
        className="w-full accent-amber-400"
        min={props.min}
        max={props.max}
        value={props.value}
        disabled={props.disabled}
        onChange={(event) => props.onChange(Number(event.target.value))}
      />
    </label>
  );
}
