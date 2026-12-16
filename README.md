# IziChess

Extensão do Chrome que analisa suas partidas **terminadas** do chess.com com o Stockfish rodando no seu próprio computador, e explica os lances como um coach. A cara da extensão é o Pocotó, um cavalo engraçadinho.

> **Regra de ouro:** o IziChess só analisa partidas que já acabaram. Usar ajuda de motor numa partida em andamento viola a política de fair play do chess.com e dá banimento. Isso faz parte do projeto, não é uma opção.

## Estado atual: fase 4 (coaches e treino)

- **Três coaches:** Vovó Torre (iniciante: explica o que é cada tática e sugere um hábito depois de cada erro), Pocotó (intermediário) e Mestre Bispo (avançado: mostra a avaliação do motor e linhas mais longas). A escolha fica no fim da tela inicial e no rodapé do painel do coach.
- **Análise em lote:** em "Suas partidas do chess.com", **Analisar em lote** analisa as últimas 5, 10, 20 ou 50 partidas, uma por vez, com o motor completo. As que já estão salvas só ganham os exercícios.
- **Seu perfil** (botão no topo da tela inicial): placar, precisão partida a partida (gráfico ou tabela), precisão por fase, os erros que mais se repetem (peça solta, ataque duplo sofrido, mate permitido...), aberturas por cor e ritmos. O coach resume o que mais pesa e sugere um hábito. Precisa do usuário do chess.com salvo.
- **Treino do dia:** os erros das suas partidas voltam para revisão em 1, 3, 7 e 30 dias, enquanto você acertar de primeira; com dica ou erro, voltam no dia seguinte. Até 10 erros novos por dia.
- **Problemas por tema:** 1.163 problemas do Lichess em 13 temas (garfos, cravadas, mates, defesa...), escolhidos perto do seu nível, que sobe e desce a cada problema. Os temas dos seus erros mais comuns aparecem primeiro, marcados como ponto fraco.

### Fase 3 (professor)

- **O Pocotó explica cada lance:** o que dá errado depois de um erro (garfo, cravada, espeto, ataque descoberto, xeque duplo, peça solta, peça presa, ameaça de mate, mate do corredor, mate abafado, caçada ao rei, par de bispos) e o que era melhor. Cada explicação vem com botões **▶** que tocam a linha no tabuleiro.
- **Detector de táticas próprio** (`src/lib/tactics`), conferido em 60 mil puzzles do Lichess: garfo com 80% de precisão, mates com 99,5% ou mais. As táticas só contam quando a continuação confirma (o material cai de verdade).
- **Resumo do Pocotó:** na posição inicial, quem jogou melhor, o momento decisivo, o lance mais bonito e de 3 a 5 momentos-chave clicáveis. O botão **Próximo momento-chave** (tecla M) pula entre eles.
- **Precisão por fase:** abertura, meio-jogo e final para cada jogador.
- **Refaça seus erros:** os erros, erros graves e chances perdidas de quem treina viram exercícios. Dica em dois níveis (qual peça, para onde), solução depois de 3 tentativas, e o Stockfish confere lances que não estão nas linhas salvas. O progresso fica no banco local.
- **Análises salvas:** a análise fica no IndexedDB e reabre na hora. **Analisar de novo** roda o motor outra vez.
- **O Pocotó tem cara:** 8 expressões em SVG (sorrindo, comemorando, atento, pensativo, preocupado, assustado, analisando, dormindo) que acompanham o lance, e o ícone da extensão.

### Fase 2 (análise e revisão)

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
| `npm run icons` | Regera os ícones da extensão (`public/icon/*.png`) a partir do SVG do Pocotó |
| `npx jiti scripts/fetch-puzzles.ts [N]` | Baixa N puzzles do Lichess (padrão 60 mil) para `data-dev/puzzles.csv`, só para desenvolvimento |
| `npx jiti scripts/build-puzzles.ts` | Escolhe os problemas por tema da amostra baixada e regera `src/data/puzzles.json` |
| `npm run eval:tactics` | Mede precisão e cobertura do detector de táticas nos puzzles baixados |
| `npx jiti scripts/inspect-tactics.ts <tema> tp\|fp\|fn N` | Mostra exemplos de acertos, falsos positivos ou perdidos de um tema |

## Estrutura

```
src/
  entrypoints/
    background.ts          abre/reaproveita a aba do IziChess (ícone e botão do chess.com)
    chesscom.content.ts    botão "Analisar no IziChess" nas páginas de partida
    analysis/              página principal: início, revisão, importação, laboratório
  features/
    home/                  tela inicial: partidas do chess.com, PGN, exemplos
    review/                tela de revisão (tabuleiro, gráfico, lances, coach, momentos-chave)
    training/              treino do dia e "Refaça seus erros"
    batch/                 análise em lote
    profile/               "Seu perfil": padrões entre as partidas
    puzzles/               problemas por tema
    coach/                 escolha do coach
    mascot/                o Pocotó em React
    import/                abre uma partida do chess.com pelo id
    engine-lab/            laboratório do motor
  lib/
    analysis/              análise em duas passadas, classificação, precisão, aberturas, material
    chesscom/              cliente da API pública do chess.com
    engine/                cliente UCI, transporte via Web Worker, builds do Stockfish
    eval/                  pontuação → chance de vitória, formatação
    chess/                 PGN → posições, notação em português, partidas de exemplo
    tactics/               detector de táticas (garfo, cravada, espeto...) e análise de linhas
    coach/                 textos dos coaches, momentos-chave, precisão por fase
    training/              exercícios, repetição espaçada, problemas por tema
    profile/               perfil: fatos de cada partida e o resumo entre elas
    batch/                 fila da análise em lote
    storage/               banco local (IndexedDB): análises e exercícios
    mascot/                as expressões do Pocotó em SVG
    bench/                 benchmark e comparação entre configurações
  data/openings.json       aberturas (Lichess, CC0)
  data/puzzles.json        problemas por tema (Lichess, CC0), gerado por scripts/build-puzzles.ts
tests/                     testes de integração com o motor (Node)
scripts/                   benchmark, validação, aberturas, puzzles, ícones
public/icon/               ícones da extensão (gerados por npm run icons)
```

Os arquivos do motor não ficam no repositório: o build copia de `node_modules/stockfish/bin` (ver o hook em `wxt.config.ts`).

## Por que o manifesto tem `cross_origin_*`

O Stockfish multi-thread usa `SharedArrayBuffer`, que o Chrome só libera em páginas com isolamento de origem cruzada. As chaves `cross_origin_embedder_policy` e `cross_origin_opener_policy` dão esse isolamento às páginas da extensão. Sem elas, o motor multi-thread nem carrega.

## Licenças

O banco de aberturas é do projeto [lichess-org/chess-openings](https://github.com/lichess-org/chess-openings) (CC0).

Os puzzles são do [banco de puzzles do Lichess](https://database.lichess.org/#puzzles) (CC0). A amostra usada para medir o detector de táticas fica só em `data-dev/` (fora do git); os 1.163 problemas por tema vão na extensão em `src/data/puzzles.json`.

O Stockfish é GPLv3 (texto em `engine/COPYING-stockfish.txt` dentro do build). Ele roda como um programa separado, conversando por UCI. Por enquanto o IziChess é só para uso pessoal; se um dia for publicado, o código-fonte do Stockfish precisa acompanhar a distribuição.
