# IziChess

Extensão do Chrome que analisa suas partidas **terminadas** do chess.com com o Stockfish rodando no seu próprio computador, e explica os lances como um coach. A cara da extensão é o Pocotó, um cavalo engraçadinho.

> **Regra de ouro:** o IziChess só analisa partidas que já acabaram. Usar ajuda de motor numa partida em andamento viola a política de fair play do chess.com e dá banimento. Isso faz parte do projeto, não é uma opção.

## Estado atual: fase 1 (fundação)

- Projeto WXT (Manifest V3) + React + TypeScript + Tailwind.
- Stockfish 19 em WebAssembly, multi-thread, dentro da extensão (motor completo e lite).
- Cliente UCI tipado (`UciEngine`), com fila de buscas, multipv e cancelamento.
- **Laboratório do motor:** a página que abre ao clicar no ícone mede quanto tempo cada configuração leva para analisar uma partida inteira e quanto ela concorda com a análise mais profunda.

## Como rodar

Requisitos: Node 22 ou mais novo e Google Chrome.

```bash
npm install
npm run build
```

Depois, no Chrome:

1. Abra `chrome://extensions`.
2. Ligue o **Modo do desenvolvedor** (canto superior direito).
3. Clique em **Carregar sem compactação** e escolha a pasta `.output/chrome-mv3`.
4. Clique no ícone do IziChess na barra de extensões.

Depois de mudar o código, rode `npm run build` de novo e clique em recarregar (↻) no card da extensão.

## Scripts

| Comando | O que faz |
| --- | --- |
| `npm run build` | Gera a extensão em `.output/chrome-mv3` |
| `npm test` | Roda os testes (Vitest), incluindo testes com o Stockfish de verdade no Node |
| `npm run compile` | Checa os tipos (TypeScript) |
| `npm run bench` | Build + abre a extensão num Chrome de testes e roda a bateria completa de benchmark |
| `npm run bench -- quick` | Só confere que os dois motores carregam e analisam |

## Estrutura

```
src/
  entrypoints/
    background.ts          clique no ícone abre a aba do IziChess
    analysis/              página principal da extensão (hoje: laboratório do motor)
  features/engine-lab/     interface do laboratório
  lib/
    engine/                cliente UCI, transporte via Web Worker, builds do Stockfish
    eval/                  pontuação → chance de vitória, formatação
    chess/                 PGN → posições, partidas de exemplo
    bench/                 benchmark e comparação entre configurações
tests/                     testes de integração com o motor (Node)
scripts/bench.mjs          benchmark automatizado com Puppeteer
```

Os arquivos do motor não ficam no repositório: o build copia de `node_modules/stockfish/bin` (ver o hook em `wxt.config.ts`).

## Por que o manifesto tem `cross_origin_*`

O Stockfish multi-thread usa `SharedArrayBuffer`, que o Chrome só libera em páginas com isolamento de origem cruzada. As chaves `cross_origin_embedder_policy` e `cross_origin_opener_policy` dão esse isolamento às páginas da extensão. Sem elas, o motor multi-thread nem carrega.

## Licenças

O Stockfish é GPLv3 (texto em `engine/COPYING-stockfish.txt` dentro do build). Ele roda como um programa separado, conversando por UCI. Por enquanto o IziChess é só para uso pessoal; se um dia for publicado, o código-fonte do Stockfish precisa acompanhar a distribuição.
