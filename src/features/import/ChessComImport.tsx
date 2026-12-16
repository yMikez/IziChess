import { useCallback, useEffect, useRef, useState } from 'react';
import { locateGame, type GameKind, type LocateResult } from '../../lib/chesscom/api';
import { savedUsername } from '../../lib/chesscom/settings';
import type { PocotoMood } from '../../lib/mascot/pocoto';
import { Pocoto } from '../mascot/Pocoto';

interface ChessComImportProps {
  kind: GameKind;
  id: string;
  /** Abre o PGN na revisão; devolve uma mensagem se ele for inválido. */
  onOpenPgn: (pgn: string) => string | null;
  onBack: () => void;
}

type State = { status: 'searching' } | { status: 'error'; message: string } | Exclude<LocateResult, { status: 'found' }>;

const IMPORT_MOODS: Record<State['status'], PocotoMood> = {
  searching: 'analyzing',
  'not-archived': 'thinking',
  'unknown-players': 'thinking',
  error: 'worried',
};

/**
 * Abre uma partida do chess.com pelo id (vinda do botão na página da partida).
 * Só abre o que está no arquivo público, que tem apenas partidas terminadas.
 */
export function ChessComImport({ kind, id, onOpenPgn, onBack }: ChessComImportProps) {
  const [state, setState] = useState<State>({ status: 'searching' });
  // Só a busca mais recente pode mudar a tela.
  const attempt = useRef(0);

  const run = useCallback(async () => {
    const current = ++attempt.current;
    setState({ status: 'searching' });
    try {
      const result = await locateGame({ kind, id }, savedUsername());
      if (current !== attempt.current) return;
      if (result.status !== 'found') {
        setState(result);
        return;
      }
      const error = onOpenPgn(result.game.pgn);
      if (error) setState({ status: 'error', message: error });
    } catch (caught) {
      if (current === attempt.current) setState({ status: 'error', message: (caught as Error).message });
    }
  }, [kind, id, onOpenPgn]);

  useEffect(() => {
    void run();
    return () => {
      attempt.current++;
    };
  }, [run]);

  return (
    <div className="mx-auto flex min-h-screen max-w-lg flex-col items-center justify-center px-6 text-center">
      <Pocoto mood={IMPORT_MOODS[state.status]} size={96} className="mb-6" decorative />
      <Message state={state} />
      {state.status !== 'searching' && (
        <div className="mt-6 flex gap-3">
          <button
            type="button"
            onClick={() => void run()}
            className="rounded-lg bg-amber-400 px-4 py-2 font-semibold text-stone-900 hover:bg-amber-300"
          >
            Tentar de novo
          </button>
          <button
            type="button"
            onClick={onBack}
            className="rounded-lg border border-stone-700 px-4 py-2 text-stone-300 hover:border-stone-500"
          >
            Ir para o início
          </button>
        </div>
      )}
    </div>
  );
}

function Message({ state }: { state: State }) {
  switch (state.status) {
    case 'searching':
      return <p className="text-lg text-stone-200">Procurando a partida no chess.com…</p>;
    case 'not-archived':
      return (
        <>
          <h1 className="text-xl font-semibold text-stone-50">Essa partida ainda não está no arquivo</h1>
          <p className="mt-2 text-stone-400">
            O IziChess só analisa partidas terminadas. Se ela acabou agora, o chess.com pode levar alguns minutos para
            arquivá-la: espere um pouco e tente de novo.
          </p>
        </>
      );
    case 'unknown-players':
      return (
        <>
          <h1 className="text-xl font-semibold text-stone-50">Não consegui descobrir quem jogou</h1>
          <p className="mt-2 text-stone-400">
            Salve seu usuário do chess.com na tela inicial e tente de novo: o IziChess procura a partida no seu arquivo.
          </p>
        </>
      );
    case 'error':
      return (
        <>
          <h1 className="text-xl font-semibold text-stone-50">Não deu para abrir a partida</h1>
          <p className="mt-2 text-stone-400">{state.message}</p>
        </>
      );
  }
}
