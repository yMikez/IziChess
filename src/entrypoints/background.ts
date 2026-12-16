import { browser } from 'wxt/browser';
import { defineBackground } from 'wxt/utils/define-background';

const ANALYSIS_PAGE = '/analysis.html';

export default defineBackground(() => {
  // Clicar no ícone abre a aba do IziChess, ou foca a que já estiver aberta.
  browser.action.onClicked.addListener(async () => {
    const url = browser.runtime.getURL(ANALYSIS_PAGE);
    // getContexts enxerga as páginas da própria extensão sem pedir a permissão "tabs".
    const contexts = await browser.runtime.getContexts({ contextTypes: ['TAB'] });
    const existing = contexts.find((context) => context.documentUrl?.startsWith(url) && context.tabId >= 0);
    if (existing) {
      await browser.tabs.update(existing.tabId, { active: true });
      await browser.windows.update(existing.windowId, { focused: true });
      return;
    }
    await browser.tabs.create({ url });
  });
});
