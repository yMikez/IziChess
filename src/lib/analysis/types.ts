import type { GamePosition } from '../chess/game';
import type { Score } from '../engine/uci';
import type { Color } from '../eval/score';

export type Classification =
  | 'brilliant'
  | 'great'
  | 'best'
  | 'excellent'
  | 'good'
  | 'book'
  | 'forced'
  | 'inaccuracy'
  | 'mistake'
  | 'blunder'
  | 'miss';

/** Uma linha calculada pelo motor (multipv). */
export interface EngineLine {
  /** Pontuação do ponto de vista de quem joga na posição. */
  score: Score;
  /** Chance de vitória das brancas (0 a 100). */
  whiteWin: number;
  /** Texto da avaliação do ponto de vista das brancas (+1.25, M3...). */
  scoreText: string;
  /** Lances em UCI. */
  moves: string[];
}

export type EvalQuality = 'quick' | 'deep' | 'terminal';

/** Avaliação de uma posição da partida. */
export interface PositionEval {
  ply: number;
  quality: EvalQuality;
  /** Chance de vitória das brancas (0 a 100). */
  whiteWin: number;
  scoreText: string;
  bestMove: string | null;
  /** Melhores linhas, da melhor para a pior. Vazio em posições terminais. */
  lines: EngineLine[];
  nodes: number;
  depth: number;
}

export interface MoveReview {
  /** Meio-lance (1 = primeiro lance das brancas). A posição depois do lance é positions[ply]. */
  ply: number;
  color: Color;
  san: string;
  uci: string;
  classification: Classification;
  /** Chance de vitória perdida por quem jogou, em pontos percentuais (0 = perfeito). */
  loss: number;
  /** Precisão do lance (0 a 100). */
  accuracy: number;
  /** Chance de vitória de quem jogou antes e depois do lance. */
  winBefore: number;
  winAfter: number;
  /** Melhor lance segundo o motor, quando o jogado não foi ele. */
  bestMove?: string;
  /** Melhor opção menos a segunda melhor (p.p., ponto de vista de quem jogou). */
  secondBestGap?: number;
  /** O lance ofereceu material novo (qualidade ou mais). */
  isSacrifice: boolean;
  /** Retomada, captura de material solto ou peça atacada posta a salvo. */
  isObvious: boolean;
  /** Avaliação veio da passada profunda (mais confiável)? */
  deep: boolean;
}

export interface OpeningInfo {
  eco: string;
  name: string;
}

export interface GameReview {
  headers: Record<string, string>;
  positions: GamePosition[];
  /** evals[i] avalia positions[i]. Fica undefined até ser calculada. */
  evals: Array<PositionEval | undefined>;
  /** Um por lance. Ausente enquanto faltam as avaliações de que o lance depende. */
  moves: Array<MoveReview | undefined>;
  accuracy: { w?: number; b?: number };
  opening?: OpeningInfo;
}
