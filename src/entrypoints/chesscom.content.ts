import { browser } from 'wxt/browser';
import { defineContentScript } from 'wxt/utils/define-content-script';
import { parseGameUrl } from '../lib/chesscom/api';
import type { OpenGameMessage } from '../lib/messages';
import { pocotoIconSvg } from '../lib/mascot/pocoto';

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

const STYLE = `
  :host { all: initial; }
  .wrap {
    position: fixed; right: 20px; bottom: 20px; z-index: 2147483000;
    display: flex; align-items: center; gap: 2px;
    font: 600 14px/1 system-ui, -apple-system, "Segoe UI", sans-serif;
    filter: drop-shadow(0 4px 12px rgb(0 0 0 / 0.35));
  }
  button { font: inherit; cursor: pointer; border: 0; }
  .open {
    display: flex; align-items: center; gap: 8px;
    padding: 8px 14px 8px 8px; border-radius: 999px 0 0 999px;
    background: #fbbf24; color: #1c1917;
  }
  .open:hover { background: #fcd34d; }
  .knight {
    display: grid; place-items: center; width: 30px; height: 30px; border-radius: 999px;
    background: #1c1917;
  }
  .knight svg { display: block; }
  .close {
    padding: 0 10px; align-self: stretch; border-radius: 0 999px 999px 0;
    background: #f59e0b; color: #1c1917; font-size: 16px;
  }
  .close:hover { background: #fcd34d; }
  button:focus-visible { outline: 2px solid #fff; outline-offset: 2px; }
`;

function createButton(onOpen: () => void, onDismiss: () => void): HTMLElement {
  const host = document.createElement('izichess-button');
  // Shadow root fechado: o CSS do chess.com não mexe no botão, e vice-versa.
  const shadow = host.attachShadow({ mode: 'closed' });
  shadow.innerHTML = `
    <style>${STYLE}</style>
    <div class="wrap">
      <button class="open" type="button" title="Abre a revisão no IziChess (só partidas terminadas)">
        <span class="knight" aria-hidden="true">${pocotoIconSvg(26)}</span>Analisar no IziChess
      </button>
      <button class="close" type="button" aria-label="Esconder o botão do IziChess nesta partida">×</button>
    </div>`;
  shadow.querySelector('.open')!.addEventListener('click', onOpen);
  shadow.querySelector('.close')!.addEventListener('click', onDismiss);
  return host;
}
