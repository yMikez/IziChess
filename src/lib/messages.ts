import type { GameKind } from './chesscom/api';

/** Mensagem do botão na página do chess.com para o service worker. */
export interface OpenGameMessage {
  type: 'izichess:open-chesscom-game';
  kind: GameKind;
  id: string;
}

export function isOpenGameMessage(message: unknown): message is OpenGameMessage {
  if (typeof message !== 'object' || message === null) return false;
  const { type, kind, id } = message as Record<string, unknown>;
  return (
    type === 'izichess:open-chesscom-game' &&
    (kind === 'live' || kind === 'daily') &&
    typeof id === 'string' &&
    /^\d{1,20}$/.test(id)
  );
}
