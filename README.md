# IziChess

Extensão do Chrome que analisa suas partidas **terminadas** do chess.com com o Stockfish rodando no seu próprio computador, e explica os lances como um coach. A cara da extensão é o Pocotó, um cavalo engraçadinho.

> **Regra de ouro:** o IziChess só analisa partidas que já acabaram. Usar ajuda de motor numa partida em andamento viola a política de fair play do chess.com e dá banimento. Isso faz parte do projeto, não é uma opção.

## Estado atual: versão 1.0 (fase 5, polimento)

- **Configurações** (engrenagem no topo da tela inicial): usuário do chess.com, coach, força da análise, lembrete no ícone e seus dados.
- **Força da análise:** rápida (metade do tempo, boa para lotes), padrão ou profunda (o dobro do tempo). Na revisão, **Analisar mais fundo** refaz só aquela partida na força profunda, e o status mostra com que força a análise salva foi feita.
- **Backup:** exporta tudo (análises, exercícios, progresso e preferências) num arquivo JSON, e importa de volta juntando com o que já está aqui, sem apagar nada mais novo. Também dá para apagar tudo.
- **PGN anotado:** na revisão, **Copiar PGN anotado** ou **Baixar .pgn** gera a partida com a avaliação de cada lance (`[%eval]`, que o Lichess desenha no gráfico), os símbolos (!!, !, ?!, ?, ??), o comentário do coach nos lances que importam e a melhor linha como variante nos erros.
- **Partidas novas:** na lista do chess.com, as partidas já analisadas ganham um ✓, e uma faixa oferece **Analisar as N novas** (as mais recentes antes da última já analisada).
- **Lembrete no ícone:** o ícone da extensão mostra quantos exercícios tem o treino do dia. O service worker recalcula de meia em meia hora; dá para desligar nas configurações.
- **Tela de erro com o Pocotó** se alguma tela quebrar, aviso claro se o Chrome não liberar a memória compartilhada do motor, e armazenamento ilimitado (`unlimitedStorage`) para o Chrome não apagar o histórico quando o disco aperta.
- **Sobre** (rodapé da tela inicial): versão, privacidade, jogo limpo, atalhos de teclado, créditos e licenças.

### Fase 6 (identidade visual e tabuleiro livre)

- **Visual de cartum dos anos 30:** o Pocotó e o elenco em poses de verdade, cores vivas, Fraunces macia nos títulos e números, Libre Franklin no texto e Limelight só no logo. As classificações viram selos redondos com contorno de tinta, sempre símbolo e cor juntos, e os ícones são os do Phosphor no peso cheio.
- **Tabuleiro:** temas Marfim, Papel e Noite, peças clássicas ou do IziChess e um modo 3D opcional, nas configurações.
- **Casas possíveis:** escolher ou arrastar uma peça marca as casas para onde ela pode ir (bolinha na casa vazia, anel em volta do que pode ser capturado), na revisão, no treino e nos problemas.
- **Sua linha na revisão:** mexa as peças em qualquer posição da partida (ou de uma variante do coach) para testar uma ideia. O Stockfish avalia cada posição da sua linha, ← e → andam por ela e **Voltar à partida** (Esc) volta para onde você estava.
- **Sons:** estalos de madeira quando as peças andam (captura, roque, xeque e promoção têm o seu), cliques e um "plop" no acerto, dois toques ocos no erro, faíscas de cliques no lance brilhante e madeira rachando no erro grave. Nada de nota musical. São sintetizados na hora com a Web Audio (`src/lib/sound`), sem arquivos de áudio. Liga, desliga e volume nas configurações.
- **Depois do exercício:** no treino e nos problemas, o tabuleiro fica livre para explorar (com **Voltar à posição**), e **Tentar de novo** refaz do zero só como prática, sem contar no progresso nem no seu nível.

### Fase 4 (coaches e treino)

- **Três coaches:** Vovó Torre (iniciante: explica o que é cada tática e sugere um hábito depois de cada erro), Pocotó (intermediário) e Mestre Bispo (avançado: mostra a avaliação do motor e linhas mais longas). A escolha fica nas configurações e no rodapé do painel do coach.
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
- **Análises salvas:** a análise fica no IndexedDB e reabre na hora.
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

### Instalar uma cópia para usar no dia a dia

Para não depender da pasta de desenvolvimento:

1. Rode `npm run zip`. Sai o arquivo `.output/izichess-1.0.0-chrome.zip` (uns 77 MB, quase tudo o Stockfish).
2. Descompacte numa pasta fixa, por exemplo `Documentos/IziChess-extensao`, e carregue essa pasta como no passo 3 acima.
3. Para atualizar, descompacte a versão nova **por cima, na mesma pasta**, e clique em recarregar (↻) no card da extensão.

Os dados (análises, exercícios, progresso) ficam presos à extensão instalada. Uma extensão sem compactação é identificada pela pasta de onde foi carregada: atualizar na mesma pasta e recarregar mantém tudo; **remover** a extensão ou carregar de outra pasta começa do zero. Antes de qualquer uma dessas, faça um backup em Configurações → Seus dados → **Exportar backup**, e depois importe.

## Scripts

| Comando | O que faz |
| --- | --- |
| `npm run build` | Gera a extensão em `.output/chrome-mv3` |
| `npm run zip` | Build + compacta em `.output/izichess-<versão>-chrome.zip` |
| `npm test` | Roda os testes (Vitest), incluindo testes com o Stockfish de verdade no Node |
| `npm run compile` | Checa os tipos (TypeScript) |
| `npm run bench` | Build + abre a extensão num Chrome de testes e roda a bateria completa de benchmark |
| `npm run bench -- quick` | Só confere que os dois motores carregam e analisam |
| `npm run validate` | Build + analisa Kasparov × Topalov num Chrome de testes e imprime as classificações (aceita `-- <id> <meio-lance>`) |
| `node scripts/build-openings.ts` | Baixa o banco de aberturas do Lichess e regera `src/data/openings.json` |
| `npm run personagens -- <pasta>` | Recorta os personagens, as peças e o logo das artes originais (`src/assets/personagens`) e regera os ícones (`public/icon/*.png`) |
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
    app/                   tela de erro (quando alguma tela quebra)
    home/                  tela inicial: resumo, partidas do chess.com, PGN, exemplos
    settings/              configurações (usuário, coach, tabuleiro, força, ícone, backup) e Sobre
    review/                tela de revisão (tabuleiro, gráfico, lances, coach, momentos-chave, exportar PGN)
    training/              treino do dia e "Refaça seus erros"
    batch/                 análise em lote
    profile/               "Seu perfil": padrões entre as partidas
    puzzles/               problemas por tema
    coach/                 o coach na tela (poses e animações) e a escolha do coach
    ui/                    botões, cards, ícones (Phosphor), tabuleiro, temas
    import/                abre uma partida do chess.com pelo id
    engine-lab/            laboratório do motor
  lib/
    analysis/              análise em duas passadas, classificação, precisão, aberturas, material, força
    chesscom/              cliente da API pública do chess.com
    engine/                cliente UCI, transporte via Web Worker, builds do Stockfish
    eval/                  pontuação → chance de vitória, formatação
    chess/                 PGN → posições, notação em português, partidas de exemplo
    tactics/               detector de táticas (garfo, cravada, espeto...) e análise de linhas
    coach/                 textos dos coaches, poses, momentos-chave, precisão por fase, PGN anotado
    training/              exercícios, repetição espaçada, problemas por tema, número no ícone
    profile/               perfil: fatos de cada partida e o resumo entre elas
    batch/                 fila da análise em lote
    storage/               banco local (IndexedDB): análises, exercícios e backup
    board/                 tema do tabuleiro, jogo de peças e 3D
    sound/                 sons sintetizados (Web Audio) e a configuração deles
    bench/                 benchmark e comparação entre configurações
  data/openings.json       aberturas (Lichess, CC0)
  data/puzzles.json        problemas por tema (Lichess, CC0), gerado por scripts/build-puzzles.ts
  assets/personagens/      Pocotó, elenco, peças e logo (webp; o build gera 160 e 360 px)
  assets/fonts/            Limelight, Libre Franklin, Fraunces (OFL)
  styles/tokens.css        cores, fontes, tamanhos e movimento do guia de design
tests/                     testes de integração com o motor (Node)
scripts/                   benchmark, validação, aberturas, puzzles, personagens e ícones
public/icon/               ícones da extensão (gerados por npm run personagens)
public/fonts/              licenças das fontes (OFL)
```

Os arquivos do motor não ficam no repositório: o build copia de `node_modules/stockfish/bin` (ver o hook em `wxt.config.ts`).

## Por que o manifesto tem `cross_origin_*`

O Stockfish multi-thread usa `SharedArrayBuffer`, que o Chrome só libera em páginas com isolamento de origem cruzada. As chaves `cross_origin_embedder_policy` e `cross_origin_opener_policy` dão esse isolamento às páginas da extensão. Sem elas, o motor multi-thread nem carrega.

## Permissões

| Permissão | Para quê |
| --- | --- |
| `https://api.chess.com/*` | Arquivo público de partidas terminadas |
| `https://www.chess.com/*` | O botão nas páginas de partida |
| `alarms`, `storage` | O número do treino do dia no ícone, recalculado pelo service worker |
| `unlimitedStorage` | O Chrome não apaga o histórico de análises quando o disco aperta |

Nenhuma delas gera aviso na instalação além do acesso ao chess.com.

O botão no chess.com carrega dois arquivos da extensão, os únicos expostos ao site (`web_accessible_resources`): o ícone do logo e a fonte Libre Franklin. O botão não lê nada da página além da URL.

## Licenças

O banco de aberturas é do projeto [lichess-org/chess-openings](https://github.com/lichess-org/chess-openings) (CC0).

Os puzzles são do [banco de puzzles do Lichess](https://database.lichess.org/#puzzles) (CC0). A amostra usada para medir o detector de táticas fica só em `data-dev/` (fora do git); os 1.163 problemas por tema vão na extensão em `src/data/puzzles.json`.

As fontes (Limelight, Libre Franklin, Fraunces) são SIL Open Font License 1.1, com os textos em `public/fonts/`. Os ícones são do [Phosphor](https://phosphoricons.com) (MIT). O Pocotó, o elenco, as peças do IziChess e o logo são do próprio IziChess.

Os créditos e as licenças também aparecem na página **Sobre**, dentro da extensão.

O Stockfish é GPLv3 (texto em `engine/COPYING-stockfish.txt` dentro do build). Ele roda como um programa separado, conversando por UCI. Por enquanto o IziChess é só para uso pessoal; se um dia for publicado, o código-fonte do Stockfish precisa acompanhar a distribuição.
