import type { Classification } from './types';

/**
 * Limites de chance de vitória perdida (pontos percentuais) para cada
 * categoria. Mesma escala de "pontos esperados" que o chess.com descreve:
 * até 2 excelente, até 5 bom, até 10 imprecisão, até 20 erro, acima erro grave.
 */
export const LOSS_LIMITS = {
  excellent: 2,
  good: 5,
  inaccuracy: 10,
  mistake: 20,
} as const;

/** Distância mínima entre a melhor e a segunda melhor opção para um lance ser "único". */
export const ONLY_MOVE_GAP = 20;

/** Depois de um sacrifício brilhante, quem jogou não pode ficar abaixo disso (não perdido). */
const BRILLIANT_MIN_AFTER = 40;

/**
 * Zona de resultado pela chance de vitória de quem joga: perdendo (< 30),
 * indefinido (30 a 70) ou ganhando (> 70). Um lance único muda a zona.
 */
export function outcomeZone(win: number): 0 | 1 | 2 {
  if (win < 30) return 0;
  return win <= 70 ? 1 : 2;
}

/** Fatos sobre um lance, já calculados, que decidem a classificação. */
export interface MoveFacts {
  /** Chance de vitória perdida por quem jogou (pontos percentuais, ≥ 0). */
  loss: number;
  /** O lance jogado é o melhor lance do motor. */
  playedIsBest: boolean;
  /** Chance de vitória de quem jogou antes e depois do lance (0 a 100). */
  winBefore: number;
  winAfter: number;
  /** Melhor opção menos a segunda melhor, do ponto de vista de quem joga. Indefinido sem multipv. */
  secondBestGap?: number;
  isBook: boolean;
  /** Só havia um lance legal. */
  isForced: boolean;
  /** O lance deixa material (≥ qualidade) para o adversário ganhar. */
  isSacrifice: boolean;
  /** Retomada na casa onde o adversário acabou de capturar. */
  isRecapture: boolean;
  /** Lance óbvio: retomada, captura de material solto, ou tirar uma peça atacada do perigo. */
  isObvious: boolean;
  /** As duas posições do lance passaram pela análise profunda. */
  confirmed: boolean;
  /** Quem jogou estava em xeque. */
  wasInCheck: boolean;
  /** Depois do lance, quem jogou tem mate forçado. */
  forcesMate: boolean;
  /** Quanto o lance anterior do adversário deu de chance a quem joga agora (p.p., ≥ 0). */
  opportunity: number;
}

/** Classifica um lance. Função pura: toda a análise já está nos fatos. */
export function classify(facts: MoveFacts): Classification {
  if (facts.isBook) return 'book';
  if (facts.isForced) return 'forced';
  if (isBrilliant(facts)) return 'brilliant';
  if (isGreat(facts)) return 'great';
  if (facts.playedIsBest) return 'best';

  const category = categoryByLoss(facts.loss);
  if (category !== 'blunder' && isMiss(facts)) return 'miss';
  return category;
}

export function categoryByLoss(loss: number): Classification {
  if (loss <= LOSS_LIMITS.excellent) return 'excellent';
  if (loss <= LOSS_LIMITS.good) return 'good';
  if (loss <= LOSS_LIMITS.inaccuracy) return 'inaccuracy';
  if (loss <= LOSS_LIMITS.mistake) return 'mistake';
  return 'blunder';
}

/**
 * Brilhante: um sacrifício correto. O lance oferece material novo, é o melhor
 * (ou quase), não deixa quem jogou perdido, e não acontece numa posição já
 * completamente ganha — a não ser que seja a única forma de ganhar ou que
 * force mate (a combinação de mate é o ponto do sacrifício). Só vale com
 * confirmação da análise profunda.
 */
function isBrilliant(facts: MoveFacts): boolean {
  if (!facts.confirmed || !facts.isSacrifice || facts.isRecapture) return false;
  if (facts.loss > LOSS_LIMITS.excellent) return false;
  if (facts.winAfter < BRILLIANT_MIN_AFTER) return false;
  const alreadyWinning = facts.winBefore > 90;
  const onlyWay = (facts.secondBestGap ?? 0) >= ONLY_MOVE_GAP;
  return !alreadyWinning || onlyWay || facts.forcesMate;
}

/**
 * Lance único: o melhor lance, a segunda melhor opção é bem pior e muda o
 * rumo da partida (de ganhando para indefinido, de indefinido para perdendo).
 * Fica de fora o óbvio (retomar, tomar o que está solto, salvar peça atacada,
 * sair de xeque). Só vale com confirmação da análise profunda.
 */
function isGreat(facts: MoveFacts): boolean {
  if (!facts.confirmed || !facts.playedIsBest || facts.isObvious || facts.wasInCheck) return false;
  if (facts.secondBestGap === undefined || facts.secondBestGap < ONLY_MOVE_GAP) return false;
  return outcomeZone(facts.winBefore) > outcomeZone(facts.winBefore - facts.secondBestGap);
}

/**
 * Chance perdida: o adversário errou feio no lance anterior e quem joga
 * devolveu boa parte do que ganhou.
 */
function isMiss(facts: MoveFacts): boolean {
  return (
    facts.opportunity >= LOSS_LIMITS.inaccuracy &&
    facts.loss > LOSS_LIMITS.good &&
    facts.loss >= facts.opportunity / 2
  );
}
