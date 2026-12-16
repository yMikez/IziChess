# IziChess

Extensão do Chrome que analisa suas partidas **terminadas** do chess.com com o Stockfish rodando no seu próprio computador, e explica os lances como um coach. A cara da extensão é o Pocotó, um cavalo engraçadinho.

> **Regra de ouro:** o IziChess só analisa partidas que já acabaram. Usar ajuda de motor numa partida em andamento viola a política de fair play do chess.com e dá banimento. Isso faz parte do projeto, não é uma opção.

## Estado atual: fase 2 (análise e revisão)

- **Revisão de partida:** tabuleiro, barra de avaliação, gráfico da partida, lista de lances com classificação, precisão de cada jogador e um painel do coach que explica cada lance.
- **Análise em duas passadas:** uma rápida em todas as posições (500 mil nós, 2 linhas) e uma profunda (4 M nós, 3 linhas) nos lances que importam: erros, sacrifícios, lances únicos e casos na fronteira entre duas categorias.
- **Classificação:** livro, forçado, brilhante, lance único, melhor, excelente, bom, imprecisão, erro, chance perdida e erro grave. Brilhante e lance único só valem depois da análise profunda.
- **Precisão** pela fórmula do Lichess (média ponderada por volatilidade + média harmônica).
- **Aberturas** pelo banco aberto do Lichess (`src/data/openings.json`, gerado por `scripts/build-openings.ts`).
- **chess.com:** lista das suas partidas pelo nome de usuário, e um botão **Analisar no IziChess** nas páginas de partida do site.
- Laboratório do motor (link no rodapé da tela inicial), da fase 1.

### Fair play na prática

- As partidas vêm do arquivo público do chess.com (`api.chess.com/pub`), que só tem partidas **terminadas**. Uma partida que não está lá não é analisada, nem colando o link.
- O botão nas páginas do chess.com não lê o tabuleiro: ele só pega o id da partida na URL e abre a aba do IziChess, que confere o arquivo.
- Nada de avaliação, seta ou dica aparece dentro do chess.com.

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
4. Clique no ícone do IziChess na barra de extensões, digite seu usuário do chess.com e escolha uma partida.

Também dá para abrir uma partida direto do chess.com: na página dela aparece o botão **Analisar no IziChess** no canto inferior direito.

Depois de mudar o código, rode `npm run build` de novo e clique em recarregar (↻) no card da extensão.

## Scripts

| Comando | O que faz |
| --- | --- |
| `npm run build` | Gera a extensão em `.output/chrome-mv3` |
| `npm test` | Roda os testes (Vitest), incluindo testes com o Stockfish de verdade no Node |
| `npm run compile` | Checa os tipos (TypeScript) |
| `npm run bench` | Build + abre a extensão num Chrome de testes e roda a bateria completa de benchmark |
| `npm run bench -- quick` | Só confere que os dois motores carregam e analisam |
| `npm run validate` | Build + analisa Kasparov × Topalov num Chrome de testes e imprime as classificações (aceita `-- <id> <meio-lance>`) |
| `node scripts/build-openings.ts` | Baixa o banco de aberturas do Lichess e regera `src/data/openings.json` |

## Estrutura

```
src/
  entrypoints/
    background.ts          abre/reaproveita a aba do IziChess (ícone e botão do chess.com)
    chesscom.content.ts    botão "Analisar no IziChess" nas páginas de partida
    analysis/              página principal: início, revisão, importação, laboratório
  features/
    home/                  tela inicial: partidas do chess.com, PGN, exemplos
    review/                tela de revisão (tabuleiro, gráfico, lances, coach)
    import/                abre uma partida do chess.com pelo id
    engine-lab/            laboratório do motor
  lib/
    analysis/              análise em duas passadas, classificação, precisão, aberturas, material
    chesscom/              cliente da API pública do chess.com
    engine/                cliente UCI, transporte via Web Worker, builds do Stockfish
    eval/                  pontuação → chance de vitória, formatação
    chess/                 PGN → posições, notação em português, partidas de exemplo
    bench/                 benchmark e comparação entre configurações
  data/openings.json       aberturas (Lichess, CC0)
tests/                     testes de integração com o motor (Node)
scripts/                   benchmark, validação da revisão e gerador de aberturas
```

Os arquivos do motor não ficam no repositório: o build copia de `node_modules/stockfish/bin` (ver o hook em `wxt.config.ts`).

## Por que o manifesto tem `cross_origin_*`

O Stockfish multi-thread usa `SharedArrayBuffer`, que o Chrome só libera em páginas com isolamento de origem cruzada. As chaves `cross_origin_embedder_policy` e `cross_origin_opener_policy` dão esse isolamento às páginas da extensão. Sem elas, o motor multi-thread nem carrega.

## Licenças

O banco de aberturas é do projeto [lichess-org/chess-openings](https://github.com/lichess-org/chess-openings) (CC0).

O Stockfish é GPLv3 (texto em `engine/COPYING-stockfish.txt` dentro do build). Ele roda como um programa separado, conversando por UCI. Por enquanto o IziChess é só para uso pessoal; se um dia for publicado, o código-fonte do Stockfish precisa acompanhar a distribuição.
