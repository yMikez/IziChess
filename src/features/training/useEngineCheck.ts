import { useCallback, useEffect, useRef } from 'react';
import type { UciEngine } from '../../lib/engine/engine';
import { startFullEngine } from '../../lib/engine/start';
import { formatScore, whiteWinPercent, winPercent } from '../../lib/eval/score';

/** Nós por lance conferido: ~1 s no motor completo, o bastante para separar lance bom de ruim. */
const CHECK_NODES = 1_000_000;

/**
 * Motor para conferir lances dos exercícios que não estão nas linhas salvas.
 * Sobe na primeira conferência (ou em `warmUp`) e desce ao sair da página.
 */
export function useEngineCheck() {
  const engine = useRef<Promise<UciEngine> | null>(null);

  const start = useCallback(() => {
    engine.current ??= startFullEngine(64);
    // Se falhar, a próxima conferência tenta de novo.
    engine.current.catch(() => (engine.current = null));
    return engine.current;
  }, []);

  useEffect(
    () => () => {
      void engine.current?.then((running) => running.quit()).catch(() => undefined);
      engine.current = null;
    },
    [],
  );

  /** Chance de vitória (0 a 100) de quem NÃO joga na posição: quem acabou de lance. */
  const winAfterMove = useCallback(
    async (fenAfter: string): Promise<number> => {
      const running = await start();
      const result = await running.search(fenAfter, { nodes: CHECK_NODES, multiPv: 1 });
      const score = result.lines[0]?.score;
      if (!score) throw new Error('O motor não avaliou a posição.');
      return 100 - winPercent(score);
    },
    [start],
  );

  /** Avaliação da posição para a barra: chance das brancas (0 a 100) e o placar ("+0.35", "-M3"). */
  const evaluate = useCallback(
    async (fen: string): Promise<{ whiteWin: number; scoreText: string }> => {
      const running = await start();
      const result = await running.search(fen, { nodes: CHECK_NODES, multiPv: 1 });
      const score = result.lines[0]?.score;
      if (!score) throw new Error('O motor não avaliou a posição.');
      const side = fen.split(' ')[1] === 'b' ? 'b' : 'w';
      return { whiteWin: whiteWinPercent(score, side), scoreText: formatScore(score, side) };
    },
    [start],
  );

  return { warmUp: start, winAfterMove, evaluate };
}
