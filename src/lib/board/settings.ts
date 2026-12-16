/**
 * Como o tabuleiro aparece (guia, 2.3): o tema das casas, o jogo de peças e
 * o modo 3D. Guardado no localStorage, entra no backup como as outras chaves
 * izichess:*.
 */
export type BoardTheme = 'marfim' | 'papel' | 'noite';
export type PieceSet = 'padrao' | 'izichess';

export interface BoardSettings {
  theme: BoardTheme;
  pieces: PieceSet;
  /** Tabuleiro inclinado, com as peças de pé. */
  threeD: boolean;
}

export const BOARD_THEMES: Record<BoardTheme, { label: string; description: string }> = {
  marfim: { label: 'Marfim', description: 'Claro e frio, o padrão.' },
  papel: { label: 'Papel', description: 'Bege e marrom, de livro antigo.' },
  noite: { label: 'Noite', description: 'Cinza-azulado, mais escuro.' },
};
export const BOARD_THEME_ORDER = Object.keys(BOARD_THEMES) as BoardTheme[];

export const PIECE_SETS: Record<PieceSet, { label: string; description: string }> = {
  padrao: { label: 'Clássicas', description: 'As peças de sempre, fáceis de ler em qualquer tamanho.' },
  izichess: { label: 'IziChess', description: 'Desenhadas no estilo do Pocotó.' },
};
export const PIECE_SET_ORDER = Object.keys(PIECE_SETS) as PieceSet[];

export const DEFAULT_BOARD: BoardSettings = { theme: 'marfim', pieces: 'padrao', threeD: false };

export const BOARD_KEY = 'izichess:board';

export function loadBoardSettings(storage: Pick<Storage, 'getItem'> = localStorage): BoardSettings {
  try {
    const raw: unknown = JSON.parse(storage.getItem(BOARD_KEY) ?? 'null');
    if (!raw || typeof raw !== 'object') return DEFAULT_BOARD;
    const value = raw as Partial<Record<keyof BoardSettings, unknown>>;
    return {
      theme: typeof value.theme === 'string' && value.theme in BOARD_THEMES ? (value.theme as BoardTheme) : DEFAULT_BOARD.theme,
      pieces: typeof value.pieces === 'string' && value.pieces in PIECE_SETS ? (value.pieces as PieceSet) : DEFAULT_BOARD.pieces,
      threeD: value.threeD === true,
    };
  } catch {
    return DEFAULT_BOARD;
  }
}

export function saveBoardSettings(settings: BoardSettings, storage: Pick<Storage, 'setItem'> = localStorage): void {
  storage.setItem(BOARD_KEY, JSON.stringify(settings));
}
