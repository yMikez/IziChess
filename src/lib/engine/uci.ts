/**
 * Parser das linhas do protocolo UCI que o Stockfish emite.
 *
 * Toda pontuação aqui é do ponto de vista de QUEM JOGA na posição analisada,
 * como o UCI define. A conversão para o ponto de vista das brancas fica em
 * `src/lib/eval`.
 */

export type Score =
  /** Centipeões. 100 = um peão de vantagem para quem joga. */
  | { kind: 'cp'; value: number }
  /** Mate em N lances. Positivo: quem joga dá mate. Negativo: leva mate. 0: já levou mate. */
  | { kind: 'mate'; value: number };

export interface InfoLine {
  depth: number;
  seldepth?: number;
  /** 1 = melhor linha, 2 = segunda melhor, etc. */
  multipv: number;
  score: Score;
  /** Presente quando a pontuação é só um limite (busca ainda não resolveu a janela). */
  bound?: 'lower' | 'upper';
  /** Vitória/empate/derrota em milésimos, se UCI_ShowWDL estiver ligado. */
  wdl?: [number, number, number];
  nodes?: number;
  nps?: number;
  timeMs?: number;
  hashfull?: number;
  /** Linha principal em notação UCI (ex.: e2e4, e7e8q). */
  pv: string[];
}

export interface BestMove {
  /** null quando não há lance legal (mate ou afogamento). */
  bestMove: string | null;
  ponder?: string;
}

const INT_FIELDS = {
  depth: 'depth',
  seldepth: 'seldepth',
  multipv: 'multipv',
  nodes: 'nodes',
  nps: 'nps',
  time: 'timeMs',
  hashfull: 'hashfull',
} as const;

/**
 * Lê uma linha `info ...`. Devolve null para linhas sem pontuação
 * (`info string`, `info currmove`, etc.), que não interessam à análise.
 */
export function parseInfo(line: string): InfoLine | null {
  const tokens = line.trim().split(/\s+/);
  if (tokens[0] !== 'info' || tokens[1] === 'string') return null;

  const info: Partial<InfoLine> & { pv: string[] } = { pv: [], multipv: 1 };

  for (let i = 1; i < tokens.length; i++) {
    const token = tokens[i] ?? '';

    if (token === 'pv') {
      info.pv = tokens.slice(i + 1);
      break;
    }

    if (token in INT_FIELDS) {
      const value = Number(tokens[i + 1]);
      if (Number.isFinite(value)) {
        info[INT_FIELDS[token as keyof typeof INT_FIELDS]] = value;
      }
      i++;
      continue;
    }

    switch (token) {
      case 'score': {
        const kind = tokens[i + 1];
        const value = Number(tokens[i + 2]);
        if ((kind === 'cp' || kind === 'mate') && Number.isFinite(value)) {
          info.score = { kind, value };
        }
        i += 2;
        break;
      }
      case 'lowerbound':
        info.bound = 'lower';
        break;
      case 'upperbound':
        info.bound = 'upper';
        break;
      case 'wdl': {
        const wdl = tokens.slice(i + 1, i + 4).map(Number);
        if (wdl.length === 3 && wdl.every(Number.isFinite)) {
          info.wdl = wdl as [number, number, number];
        }
        i += 3;
        break;
      }
      case 'currmove':
      case 'currmovenumber':
      case 'tbhits':
      case 'cpuload':
      case 'sbhits':
        i++;
        break;
      default:
        break;
    }
  }

  if (!info.score || info.depth === undefined) return null;
  return info as InfoLine;
}

/** Lê `bestmove e2e4 ponder e7e5` ou `bestmove (none)`. */
export function parseBestMove(line: string): BestMove | null {
  const tokens = line.trim().split(/\s+/);
  if (tokens[0] !== 'bestmove' || tokens.length < 2) return null;

  const move = tokens[1] ?? '(none)';
  const bestMove = move === '(none)' ? null : move;
  const ponderIndex = tokens.indexOf('ponder');
  const ponder = ponderIndex > 0 ? tokens[ponderIndex + 1] : undefined;
  return ponder ? { bestMove, ponder } : { bestMove };
}
