import { useCallback, useEffect, useRef } from 'react';
import { UciEngine } from '../../lib/engine/engine';
import { engineScriptPath } from '../../lib/engine/flavors';
import { WorkerTransport } from '../../lib/engine/transport';
import { winPercent } from '../../lib/eval/score';

/** Nós por lance conferido: ~1 s no motor completo, o bastante para separar lance bom de ruim. */
const CHECK_NODES = 1_000_000;

/**
 * Motor para conferir lances dos exercícios que não estão nas linhas salvas.
 * Sobe na primeira conferência (ou em `warmUp`) e desce ao sair da página.
 */
export function useEngineCheck() {
  const engine = useRef<Promise<UciEngine> | null>(null);

  const start = useCallback(() => {
    engine.current ??= UciEngine.start(new WorkerTransport(engineScriptPath('full')), {
      Threads: Math.max(1, (navigator.hardwareConcurrency || 2) - 1),
      Hash: 64,
    });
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

  return { warmUp: start, winAfterMove };
}
