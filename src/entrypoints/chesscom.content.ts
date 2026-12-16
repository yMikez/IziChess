import { browser } from 'wxt/browser';
import { defineContentScript } from 'wxt/utils/define-content-script';
import { parseGameUrl } from '../lib/chesscom/api';
import { CHESSCOM_BUTTON_ASSETS } from '../lib/chesscom/button-assets';
import type { OpenGameMessage } from '../lib/messages';

/**
 * Botão "Analisar no IziChess" nas páginas de partida do chess.com.
 *
 * Fair play: este script NÃO lê o tabuleiro nem nada da partida. Ele só pega o
 * id da URL e pede para a extensão abrir a análise; a página de análise só
 * aceita partidas que já estão no arquivo público (que tem apenas partidas
 * terminadas). Nada é mostrado sobre a posição aqui dentro do chess.com.
 */
export default defineContentScript({
  matches: ['https://www.chess.com/*'],
  runAt: 'document_idle',
  main(ctx) {
    let host: HTMLElement | null = null;
    let dismissedFor: string | null = null;

    const update = () => {
      const ref = parseGameUrl(location.href);
      const key = ref ? `${ref.kind}/${ref.id}` : null;
      if (!ref || key === dismissedFor) {
        host?.remove();
        host = null;
        return;
      }
      if (!host) {
        void loadButtonFont();
        host = createButton(
          () => {
            const current = parseGameUrl(location.href);
            if (!current) return;
            const message: OpenGameMessage = { type: 'izichess:open-chesscom-game', ...current };
            void browser.runtime.sendMessage(message);
          },
          () => {
            dismissedFor = key;
            update();
          },
        );
        document.body.append(host);
      }
    };

    update();
    // O chess.com troca de página sem recarregar.
    ctx.addEventListener(window, 'wxt:locationchange', update);
    ctx.onInvalidated(() => host?.remove());
  },
});

/** Os arquivos gerados no build (scripts/personagens.ts, wxt.config.ts) não entram nos tipos de caminho do WXT. */
const extensionUrl = (path: string): string => (browser.runtime.getURL as (path: string) => string)(`/${path}`);

/** A fonte do botão: Libre Franklin 600, carregada da extensão com um nome que não colide com o do site. */
const FONT_FAMILY = 'IziChess Franklin';

async function loadButtonFont(): Promise<void> {
  if ([...document.fonts].some((face) => face.family === FONT_FAMILY)) return;
  try {
    const face = new FontFace(FONT_FAMILY, `url(${extensionUrl(CHESSCOM_BUTTON_ASSETS.font)})`, { weight: '600' });
    document.fonts.add(face);
    await face.load();
  } catch {
    // Se o site bloquear a fonte, o botão usa a sem serifa do sistema.
  }
}

/**
 * As cores e formas são as dos tokens (src/styles/tokens.css), repetidas
 * aqui porque o shadow root não enxerga o CSS da extensão: botão principal
 * âmbar com contorno de tinta e sombra dura.
 */
const STYLE = `
  :host { all: initial; }
  .wrap {
    position: fixed; right: 20px; bottom: 20px; z-index: 2147483000;
    display: flex; align-items: stretch;
    border: 2px solid #1b1410; border-radius: 12px; overflow: hidden;
    box-shadow: 4px 4px 0 rgb(0 0 0 / 0.35);
    font: 600 14px/1 '${FONT_FAMILY}', Arial, sans-serif;
  }
  button {
    font: inherit; cursor: pointer; border: 0; margin: 0;
    background: #ffc83d; color: #1b1410;
    transition: background-color 150ms cubic-bezier(.2,.8,.2,1);
  }
  button:hover { background: #ffd666; }
  .open { display: flex; align-items: center; gap: 8px; padding: 6px 14px 6px 6px; min-height: 44px; }
  .open img { display: block; width: 32px; height: 32px; }
  .close {
    display: grid; place-items: center; min-width: 36px; padding: 0 8px;
    border-left: 2px solid #1b1410;
  }
  .close svg { display: block; width: 16px; height: 16px; fill: currentColor; }
  button:focus-visible { outline: 2px solid #1b1410; outline-offset: -5px; }
`;

/** O X do Phosphor (bold), o mesmo das telas da extensão. */
const CLOSE_ICON =
  '<svg viewBox="0 0 256 256" aria-hidden="true"><path d="M208.49,191.51a12,12,0,0,1-17,17L128,145,64.49,208.49a12,12,0,0,1-17-17L111,128,47.51,64.49a12,12,0,0,1,17-17L128,111l63.51-63.52a12,12,0,0,1,17,17L145,128Z"/></svg>';

function createButton(onOpen: () => void, onDismiss: () => void): HTMLElement {
  const host = document.createElement('izichess-button');
  // Shadow root fechado: o CSS do chess.com não mexe no botão, e vice-versa.
  const shadow = host.attachShadow({ mode: 'closed' });
  const icon = extensionUrl(CHESSCOM_BUTTON_ASSETS.icon);
  shadow.innerHTML = `
    <style>${STYLE}</style>
    <div class="wrap">
      <button class="open" type="button" title="Abre a revisão no IziChess (só partidas terminadas)">
        <img src="${icon}" alt="" width="32" height="32">Analisar no IziChess
      </button>
      <button class="close" type="button" aria-label="Esconder o botão do IziChess nesta partida">${CLOSE_ICON}</button>
    </div>`;
  shadow.querySelector('.open')!.addEventListener('click', onOpen);
  shadow.querySelector('.close')!.addEventListener('click', onDismiss);
  return host;
}
