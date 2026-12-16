<p align="center">
  <img src="src/assets/personagens/logo/logo-icone-512.png" width="112" alt="O Pocotó, mascote do IziChess">
</p>

<h1 align="center">IziChess</h1>

<p align="center">
  <b>Revise suas partidas do chess.com com o Stockfish e aprenda com cada erro.</b><br>
  Extensão para Chrome e Edge, de graça, sem conta e sem mandar nada para servidor nenhum.
</p>

![Revisão de uma partida: tabuleiro, lista de lances classificados e o Pocotó comemorando um lance brilhante](docs/imagens/revisao.webp)

Terminou uma partida no chess.com? Clique em **Analisar no IziChess** e o Stockfish, rodando no seu próprio computador, passa por todos os lances. Depois o **Pocotó**, um cavalo que faz as vezes de coach, mostra onde a partida virou, explica o que deu errado em cada erro e transforma esses erros em exercícios para você não repetir.

## O que ele faz

- **Revisão lance a lance.** Cada lance ganha uma classificação (brilhante, ótimo, melhor, imprecisão, erro, erro grave…), com a precisão de cada jogador, a barra de avaliação e o gráfico da partida.
- **Explica o porquê.** Em vez de só mostrar a seta do motor, o coach diz qual tática você deixou passar (garfo, cravada, espeto, ataque descoberto, mate do corredor…) e toca a linha no tabuleiro.
- **Momentos-chave.** Um resumo de quem jogou melhor, do lance que decidiu a partida e do lance mais bonito, com atalho para cada um.
- **Teste suas ideias.** Mexa as peças em qualquer ponto da partida para ver o que o motor acha da sua linha, e aperte Esc para voltar.
- **Treino do dia.** Os erros das suas partidas viram exercícios que voltam em 1, 3, 7 e 30 dias, até você acertar de primeira.
- **Problemas por tema.** São 1.163 problemas do Lichess em 13 temas, num nível que acompanha o seu. Os temas dos seus erros mais comuns aparecem primeiro.
- **Seu perfil.** Precisão partida a partida e por fase do jogo, os erros que mais se repetem, aberturas e ritmos, com um hábito sugerido pelo coach.
- **Três coaches.** A Vovó Torre explica tudo com calma (iniciante), o Pocotó fica no meio-termo e o Mestre Bispo vai direto aos números do motor (avançado).
- **Análise em lote.** Analisa as suas últimas 5, 10, 20 ou 50 partidas de uma vez.
- **Do seu jeito.** Três temas de tabuleiro, peças clássicas ou do IziChess, um modo 3D opcional e sons de madeira, que dá para desligar.

| Treino do dia | Problemas por tema |
| --- | --- |
| ![Treino do dia: um erro da sua partida para achar o lance melhor](docs/imagens/treino.webp) | ![Problema de garfo resolvido, com a explicação do Pocotó](docs/imagens/problemas.webp) |

| Tela inicial | Seu perfil |
| --- | --- |
| ![Tela inicial: última partida, rating e treino do dia](docs/imagens/inicio.webp) | ![Seu perfil: precisão, placar e os erros que mais se repetem](docs/imagens/perfil.webp) |

## Jogo limpo

O IziChess **só analisa partidas que já acabaram**. Usar ajuda de motor numa partida em andamento viola as regras do chess.com e dá banimento, então a extensão foi feita para não permitir isso:

- As partidas vêm do arquivo público do chess.com, que só tem partidas terminadas. Uma partida que não está lá não é analisada, nem colando o link.
- O botão nas páginas do chess.com não lê o tabuleiro: só pega o número da partida no endereço e abre o IziChess numa aba separada.
- Nenhuma avaliação, seta ou dica aparece dentro do chess.com.

## Como instalar

O IziChess não está nas lojas de extensões, então a instalação é manual, com o código daqui do GitHub. Leva uns 10 minutos na primeira vez.

Você precisa do **Google Chrome** ou do **Microsoft Edge** e de um computador razoável: o Stockfish roda na sua máquina e usa quase todos os núcleos do processador enquanto analisa. O Firefox ainda não é suportado.

**1. Instale o Node.js.** Baixe a versão **LTS** em [nodejs.org](https://nodejs.org) e instale com as opções padrão. Ele só é usado para montar a extensão.

**2. Baixe o IziChess.** Aqui no GitHub, clique no botão verde **Code** e depois em **Download ZIP**. Extraia o arquivo numa pasta que você não vai mexer depois, por exemplo `Documentos\IziChess-main`. A pasta certa é a que tem o arquivo `package.json` dentro (o Windows às vezes cria uma pasta dentro da outra com o mesmo nome).

**3. Monte a extensão.** Abra um terminal dentro dessa pasta:

- **Windows 11:** no Explorador de Arquivos, entre na pasta, clique com o botão direito num espaço vazio e escolha **Abrir no Terminal**. No Windows 10, segure <kbd>Shift</kbd> antes de clicar e escolha **Abrir janela do PowerShell aqui**.
- **Mac:** clique com o botão direito na pasta e escolha **Novo Terminal na Pasta** (em algumas versões, fica dentro de **Serviços**).

No terminal, rode os dois comandos abaixo, um de cada vez. O primeiro baixa o que a extensão precisa (inclusive o Stockfish), e o segundo monta a extensão:

```bash
npm install
npm run build
```

Se o Windows responder que "a execução de scripts foi desabilitada neste sistema", use `npm.cmd` no lugar de `npm`: `npm.cmd install` e depois `npm.cmd run build`.

**4. Coloque no navegador.** A pasta de que você vai precisar é `.output\chrome-mv3`, dentro da pasta do IziChess, e serve para os dois navegadores. No Mac, a pasta `.output` fica escondida: aperte <kbd>Cmd</kbd> + <kbd>Shift</kbd> + <kbd>.</kbd> na janela de escolher pasta para ela aparecer.

<details open>
<summary><b>Chrome</b></summary>

1. Abra `chrome://extensions` na barra de endereço.
2. Ligue o **Modo do desenvolvedor**, no canto superior direito.
3. Clique em **Carregar sem compactação** e escolha a pasta `.output\chrome-mv3`.
4. Clique no ícone de quebra-cabeça da barra do Chrome e fixe o IziChess (o alfinete), para o Pocotó ficar sempre à mão.

</details>

<details open>
<summary><b>Edge</b></summary>

1. Abra `edge://extensions` na barra de endereço.
2. Ligue o **Modo de desenvolvedor**, na coluna da esquerda.
3. Clique em **Carregar sem pacote** e escolha a pasta `.output\chrome-mv3` (a mesma do Chrome).
4. Clique no ícone de extensões (a peça de quebra-cabeça) e no olho ao lado do IziChess, para ele aparecer na barra.

</details>

### Primeiro uso

1. Clique no ícone do IziChess na barra do navegador, digite seu usuário do chess.com e clique em **Buscar**.
2. Escolha uma partida, ou use **Analisar em lote** para analisar várias de uma vez.
3. A análise leva um tempinho, porque o motor está rodando no seu PC. Ela fica salva, e a partida abre na hora da próxima vez.

Também dá para começar pelo chess.com: na página de uma partida que já terminou aparece o botão **Analisar no IziChess**, no canto inferior direito.

O coach, o tabuleiro, os sons e a força da análise se ajustam na engrenagem da tela inicial.

### Atalhos na revisão

| Tecla | O que faz |
| --- | --- |
| <kbd>←</kbd> <kbd>→</kbd> | Volta e avança os lances |
| <kbd>M</kbd> | Pula para o próximo momento-chave |
| <kbd>F</kbd> | Vira o tabuleiro |
| <kbd>Esc</kbd> | Sai da sua linha e volta para a partida |

### Atualizar para uma versão nova

1. **Antes, faça um backup:** Configurações → Seus dados → **Exportar backup**.
2. Baixe o ZIP de novo e extraia **na mesma pasta**, substituindo os arquivos.
3. Rode `npm install` e `npm run build` de novo, como no passo 3.
4. Na página de extensões (`chrome://extensions` ou `edge://extensions`), clique em recarregar (↻) no card do IziChess.

Suas análises e seu progresso ficam presos à pasta de onde a extensão foi carregada. Atualizando na mesma pasta, nada se perde. Se você **remover** a extensão ou carregar de outra pasta, ela começa do zero; nesse caso, importe o backup em Configurações → Seus dados → **Importar backup**.

## Privacidade

- Tudo fica no seu navegador: análises, exercícios, progresso e configurações.
- O IziChess só conversa com o chess.com, para buscar as suas partidas terminadas no arquivo público. Mais nada sai do seu computador.
- Não tem conta, login, anúncio nem rastreamento.

## Perguntas frequentes

**Funciona no Brave, no Opera ou no Firefox?** Foi testado no Chrome e no Edge. O Brave e o Opera são baseados no Chrome e costumam aceitar a mesma pasta `chrome-mv3`, mas ninguém testou. O Firefox precisa de uma versão própria, que ainda está sendo feita.

**E no Lichess?** Não. O IziChess é feito para o chess.com. O Lichess já tem análise gratuita no próprio site.

**A análise é confiável?** O motor é o Stockfish 19 completo. Cada partida passa duas vezes por ele: uma passada rápida em todos os lances e outra mais funda nos que importam (erros, sacrifícios e lances no limite entre duas classificações). Se quiser ainda mais precisão, a força **Profunda** nas configurações dobra o tempo, e o botão **Analisar mais fundo** refaz só aquela partida.

**Por que meu PC esquenta durante a análise?** O Stockfish usa todos os núcleos do processador menos um, para ir rápido sem travar a tela. Quando a análise termina, ele para.

**Tem como exportar a análise?** Sim: na revisão, **Copiar PGN anotado** ou **Baixar .pgn** geram a partida com a avaliação de cada lance, os símbolos (!!, ?, ??…), os comentários do coach e a melhor linha nos erros. O Lichess lê esse arquivo e desenha o gráfico.

---

## Para quem programa

Feito com [WXT](https://wxt.dev) (Manifest V3), TypeScript, React 19, Tailwind v4, chess.js, react-chessboard, Stockfish 19 (WebAssembly, multi-thread) e IndexedDB. Os testes são em Vitest.

```bash
npm install
npm run build      # gera a extensão em .output/chrome-mv3
npm test           # testes, incluindo testes com o Stockfish de verdade no Node
```

Depois de mudar o código, rode `npm run build` de novo e recarregue (↻) a extensão em `chrome://extensions` ou `edge://extensions`.

### Scripts

| Comando | O que faz |
| --- | --- |
| `npm run build` | Gera a extensão em `.output/chrome-mv3` |
| `npm run zip` | Build + compacta em `.output/izichess-<versão>-chrome.zip` (uns 77 MB, quase tudo o Stockfish) |
| `npm test` | Roda os testes (Vitest) |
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

### Como a análise funciona

- **Duas passadas no motor completo, com limite de nós:** uma rápida em todas as posições (500 mil nós, 2 linhas) e uma profunda (4 milhões de nós, 3 linhas) nos erros, sacrifícios, lances únicos e casos na fronteira entre duas classificações. Brilhante e lance único só valem depois da passada profunda. Limite de nós dá tempos previsíveis; limite de profundidade com muitas threads não dá.
- **Precisão** pela fórmula do Lichess (média ponderada por volatilidade + média harmônica), também por fase.
- **Detector de táticas próprio** (`src/lib/tactics`), medido em 60 mil puzzles do Lichess: garfo com 80% de precisão, mates com 99,5% ou mais. Uma tática só conta quando a continuação confirma que o material cai de verdade.
- **Treino** com repetição espaçada (1, 3, 7 e 30 dias; com dica ou erro, volta no dia seguinte), até 10 erros novos por dia. Os problemas por tema têm um nível que sobe e desce a cada problema.

### Estrutura

```text
src/
  entrypoints/
    background.ts          abre/reaproveita a aba do IziChess (ícone e botão do chess.com)
    chesscom.content.ts    botão "Analisar no IziChess" nas páginas de partida
    analysis/              página principal: início, revisão, importação, laboratório
  features/
    app/                   tela de erro (quando alguma tela quebra)
    home/                  tela inicial: resumo, partidas do chess.com, PGN, exemplos
    settings/              configurações (usuário, coach, tabuleiro, sons, força, ícone, backup) e Sobre
    review/                tela de revisão (tabuleiro, gráfico, lances, coach, momentos-chave, exportar PGN)
    training/              treino do dia e "Refaça seus erros"
    batch/                 análise em lote
    profile/               "Seu perfil": padrões entre as partidas
    puzzles/               problemas por tema
    coach/                 o coach na tela (poses e animações) e a escolha do coach
    ui/                    botões, cards, ícones (Phosphor), tabuleiro, temas, sons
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
docs/imagens/              capturas de tela deste README
```

Os arquivos do motor não ficam no repositório: o build copia de `node_modules/stockfish/bin` (ver o hook em `wxt.config.ts`).

### Por que o manifesto tem `cross_origin_*`

O Stockfish multi-thread usa `SharedArrayBuffer`, que o Chrome e o Edge só liberam em páginas com isolamento de origem cruzada. As chaves `cross_origin_embedder_policy` e `cross_origin_opener_policy` dão esse isolamento às páginas da extensão. Sem elas, o motor multi-thread nem carrega.

### Permissões

| Permissão | Para quê |
| --- | --- |
| `https://api.chess.com/*` | Arquivo público de partidas terminadas |
| `https://www.chess.com/*` | O botão nas páginas de partida, e saber quem jogou uma partida aberta por ele |
| `alarms`, `storage` | O número do treino do dia no ícone, recalculado pelo service worker |
| `unlimitedStorage` | O navegador não apaga o histórico de análises quando o disco aperta |

Nenhuma delas gera aviso na instalação além do acesso ao chess.com.

O botão no chess.com carrega dois arquivos da extensão, os únicos expostos ao site (`web_accessible_resources`): o ícone do logo e a fonte Libre Franklin. O botão não lê nada da página além da URL.

## Créditos e licenças

O IziChess não tem nenhuma ligação com o chess.com nem com o Lichess.

- **Motor:** [Stockfish](https://stockfishchess.org), GPLv3 (texto em `engine/COPYING-stockfish.txt` dentro do build). Ele roda como um programa separado, conversando por UCI, e é baixado pelo `npm install`, não fica neste repositório. Quem distribuir a extensão já montada (o `.zip`) precisa distribuir junto o código-fonte do Stockfish.
- **Aberturas:** [lichess-org/chess-openings](https://github.com/lichess-org/chess-openings) (CC0).
- **Problemas:** [banco de puzzles do Lichess](https://database.lichess.org/#puzzles) (CC0). A amostra usada para medir o detector de táticas fica só em `data-dev/` (fora do git); os 1.163 problemas por tema vão na extensão em `src/data/puzzles.json`.
- **Fontes:** Limelight, Libre Franklin e Fraunces, SIL Open Font License 1.1, com os textos em `public/fonts/`.
- **Ícones:** [Phosphor](https://phosphoricons.com) (MIT).
- O Pocotó, o elenco, as peças do IziChess e o logo são do próprio IziChess.

Os créditos e as licenças também aparecem na página **Sobre**, dentro da extensão.
