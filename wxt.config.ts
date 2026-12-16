import { resolve } from 'node:path';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'wxt';
import { prepareCharacters } from './scripts/personagens';
import { CHESSCOM_BUTTON_ASSETS } from './src/lib/chesscom/button-assets';
import { ENGINE_FLAVORS } from './src/lib/engine/flavors';

const STOCKFISH_BIN = resolve(import.meta.dirname, 'node_modules/stockfish/bin');

export default defineConfig({
  srcDir: 'src',
  modules: ['@wxt-dev/module-react'],
  vite: () => ({
    plugins: [tailwindcss()],
  }),
  manifest: {
    name: 'IziChess',
    description: 'Análise instrutiva das suas partidas terminadas do chess.com.',
    // Sem popup: o clique no ícone abre a aba de análise (ver background.ts).
    action: { default_title: 'Abrir o IziChess' },
    // alarms + storage: o número do treino do dia no ícone, recalculado pelo
    // service worker. unlimitedStorage: o Chrome não apaga o histórico de
    // análises quando o disco aperta. Nenhuma das três gera aviso na instalação.
    permissions: ['alarms', 'storage', 'unlimitedStorage'],
    // api.chess.com: arquivo público de partidas terminadas.
    // www.chess.com: botão nas páginas de partida e o endpoint que diz quem jogou.
    host_permissions: ['https://api.chess.com/*', 'https://www.chess.com/*'],
    // O Stockfish multi-thread usa SharedArrayBuffer, que só existe em páginas
    // com isolamento de origem cruzada. Estas duas chaves dão isso às páginas
    // da extensão.
    cross_origin_embedder_policy: { value: 'require-corp' },
    cross_origin_opener_policy: { value: 'same-origin' },
    content_security_policy: {
      extension_pages: "script-src 'self' 'wasm-unsafe-eval'; object-src 'self';",
    },
    web_accessible_resources: [
      { resources: [CHESSCOM_BUTTON_ASSETS.icon, CHESSCOM_BUTTON_ASSETS.font], matches: ['https://www.chess.com/*'] },
    ],
  },
  hooks: {
    // Copia os motores direto do node_modules para o build, em vez de guardar
    // ~200 MB de binários no repositório.
    'build:publicAssets': async (_wxt, files) => {
      for (const flavor of Object.values(ENGINE_FLAVORS)) {
        for (const file of [flavor.script, flavor.wasm]) {
          files.push({ absoluteSrc: resolve(STOCKFISH_BIN, file), relativeDest: `engine/${file}` });
        }
      }
      files.push({
        absoluteSrc: resolve(import.meta.dirname, 'node_modules/stockfish/Copying.txt'),
        relativeDest: 'engine/COPYING-stockfish.txt',
      });
      // Pocotó, elenco, peças e logo em @360 e @160, feitos das mestras de 720 px.
      files.push(...(await prepareCharacters(import.meta.dirname)));
      // A fonte do botão no chess.com, num caminho fixo (a da página de análise sai com hash).
      files.push({
        absoluteSrc: resolve(import.meta.dirname, 'src/assets/fonts/libre-franklin-latin-600-normal.woff2'),
        relativeDest: CHESSCOM_BUTTON_ASSETS.font,
      });
    },
  },
});
