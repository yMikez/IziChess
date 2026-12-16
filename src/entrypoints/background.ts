import { browser, type Browser } from 'wxt/browser';
import { defineBackground } from 'wxt/utils/define-background';
import { isOpenGameMessage } from '../lib/messages';

const ANALYSIS_PAGE = '/analysis.html';

/**
 * Abre a aba do IziChess, ou reaproveita a que já estiver aberta: duas análises
 * ao mesmo tempo dividiriam o processador e as duas ficariam lentas.
 */
async function openAnalysis(hash = '', nearTab?: Browser.tabs.Tab): Promise<void> {
  const base = browser.runtime.getURL(ANALYSIS_PAGE);
  // getContexts enxerga as páginas da própria extensão sem pedir a permissão "tabs".
  const contexts = await browser.runtime.getContexts({ contextTypes: ['TAB'] });
  const existing = contexts.find((context) => context.documentUrl?.startsWith(base) && context.tabId >= 0);
  if (existing) {
    await browser.tabs.update(existing.tabId, hash ? { url: base + hash, active: true } : { active: true });
    await browser.windows.update(existing.windowId, { focused: true });
    return;
  }
  await browser.tabs.create({
    url: base + hash,
    // Abre ao lado da aba do chess.com de onde veio o pedido.
    ...(nearTab?.index !== undefined ? { index: nearTab.index + 1, windowId: nearTab.windowId } : {}),
  });
}

export default defineBackground(() => {
  browser.action.onClicked.addListener(() => openAnalysis());

  // Pedido do botão na página de uma partida do chess.com.
  browser.runtime.onMessage.addListener((message: unknown, sender) => {
    if (sender.id !== browser.runtime.id || !isOpenGameMessage(message)) return;
    void openAnalysis(`#/chesscom/${message.kind}/${message.id}`, sender.tab);
  });
});
