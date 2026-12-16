import { defaultPieces, type PieceRenderObject } from 'react-chessboard';
import {
  BOARD_THEME_ORDER,
  BOARD_THEMES,
  PIECE_SET_ORDER,
  PIECE_SETS,
  type BoardTheme,
  type PieceSet,
} from '../../lib/board/settings';
import { Card, choiceClass } from '../ui/Layout';
import { IZICHESS_PIECES } from '../ui/pieces';
import { updateBoardSettings, useBoardSettings } from '../ui/useBoardSettings';

const PIECES: Record<PieceSet, PieceRenderObject> = { padrao: defaultPieces, izichess: IZICHESS_PIECES };

/** O tabuleiro (guia, 2.3): tema das casas, jogo de peças e o modo 3D. */
export function BoardCard() {
  const settings = useBoardSettings();
  return (
    <Card title="Tabuleiro" description="Vale para a revisão, o treino e os problemas.">
      <h3 className="mb-2 text-sm font-semibold text-muted" id="tema-tabuleiro">
        Cores das casas
      </h3>
      <div className="grid gap-3 half:grid-cols-3" role="radiogroup" aria-labelledby="tema-tabuleiro">
        {BOARD_THEME_ORDER.map((id) => (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={settings.theme === id}
            onClick={() => updateBoardSettings({ theme: id })}
            className={choiceClass(settings.theme === id, 'flex items-center gap-3 text-left')}
          >
            <ThemeSample theme={id} />
            <span>
              <span className="block text-md font-semibold text-fg">{BOARD_THEMES[id].label}</span>
              <span className="mt-0.5 block text-sm leading-snug text-muted">{BOARD_THEMES[id].description}</span>
            </span>
          </button>
        ))}
      </div>

      <h3 className="mt-5 mb-2 text-sm font-semibold text-muted" id="pecas-tabuleiro">
        Peças
      </h3>
      <div className="grid gap-3 half:grid-cols-2" role="radiogroup" aria-labelledby="pecas-tabuleiro">
        {PIECE_SET_ORDER.map((id) => (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={settings.pieces === id}
            onClick={() => updateBoardSettings({ pieces: id })}
            className={choiceClass(settings.pieces === id, 'flex items-center gap-3 text-left')}
          >
            <PieceSample set={id} theme={settings.theme} />
            <span>
              <span className="block text-md font-semibold text-fg">{PIECE_SETS[id].label}</span>
              <span className="mt-0.5 block text-sm leading-snug text-muted">{PIECE_SETS[id].description}</span>
            </span>
          </button>
        ))}
      </div>

      <label className="mt-5 flex cursor-pointer items-start gap-3 text-md text-muted">
        <input
          type="checkbox"
          className="mt-1 size-4 accent-fg"
          checked={settings.threeD}
          onChange={(event) => updateBoardSettings({ threeD: event.target.checked })}
        />
        <span>
          Tabuleiro em 3D: inclinado, com as peças de pé.
          <span className="mt-0.5 block text-sm text-subtle">
            Fica bonito, mas as casas de cima ficam menores e mais difíceis de acertar.
          </span>
        </span>
      </label>
    </Card>
  );
}

/** Um canto de tabuleiro 4×4 com as cores do tema (data-board vale só aqui dentro). */
function ThemeSample({ theme }: { theme: BoardTheme }) {
  return (
    <span data-board={theme} aria-hidden className="grid size-14 shrink-0 grid-cols-4 overflow-hidden rounded-chip border-2 border-ink">
      {Array.from({ length: 16 }, (_, index) => (
        <span key={index} className={(Math.floor(index / 4) + index) % 2 ? 'bg-(--board-dark)' : 'bg-(--board-light)'} />
      ))}
    </span>
  );
}

/** Cavalo branco na casa clara e cavalo preto na escura, no tema escolhido. */
function PieceSample({ set, theme }: { set: PieceSet; theme: BoardTheme }) {
  const pieces = PIECES[set];
  return (
    <span data-board={theme} aria-hidden className="flex shrink-0 overflow-hidden rounded-chip border-2 border-ink">
      {(['wN', 'bN'] as const).map((type, index) => (
        <span key={type} className={`size-12 ${index ? 'bg-(--board-dark)' : 'bg-(--board-light)'}`}>
          {pieces[type]?.()}
        </span>
      ))}
    </span>
  );
}
