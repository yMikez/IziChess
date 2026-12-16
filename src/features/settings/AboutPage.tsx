import type { ReactNode } from 'react';
import { browser } from 'wxt/browser';
import { ArrowLeftIcon, ArrowRightIcon, ArrowSquareOutIcon } from '../ui/icons';
import { PageHeader } from '../ui/Layout';

interface AboutPageProps {
  onBack: () => void;
}

interface Credit {
  name: string;
  href: string;
  what: string;
  license: string;
}

const CREDITS: Credit[] = [
  {
    name: 'Stockfish 19',
    href: 'https://github.com/official-stockfish/Stockfish',
    what: 'O motor que analisa as partidas, compilado para WebAssembly pelo projeto stockfish.js (github.com/nmrugg/stockfish.js). Roda como um programa separado, conversando por UCI.',
    license: 'GPLv3 (texto em engine/COPYING-stockfish.txt dentro da extensão)',
  },
  {
    name: 'Banco de problemas do Lichess',
    href: 'https://database.lichess.org/#puzzles',
    what: 'Os 1.163 problemas por tema e a amostra que mediu o detector de táticas.',
    license: 'CC0 (domínio público)',
  },
  {
    name: 'lichess-org/chess-openings',
    href: 'https://github.com/lichess-org/chess-openings',
    what: 'Os nomes e códigos ECO das aberturas.',
    license: 'CC0 (domínio público)',
  },
  {
    name: 'chess.js',
    href: 'https://github.com/jhlywa/chess.js',
    what: 'Regras do xadrez e leitura de PGN.',
    license: 'BSD-2-Clause',
  },
  {
    name: 'react-chessboard',
    href: 'https://github.com/Clariity/react-chessboard',
    what: 'O tabuleiro.',
    license: 'MIT',
  },
  {
    name: 'Phosphor Icons',
    href: 'https://phosphoricons.com',
    what: 'Os ícones da interface.',
    license: 'MIT',
  },
  {
    name: 'Limelight, Fraunces e Libre Franklin',
    href: 'https://fonts.google.com',
    what: 'As fontes: o logo, os títulos e números, e o texto. Vêm dentro da extensão, sem baixar nada da internet.',
    license: 'SIL Open Font License 1.1 (textos em fonts/ dentro da extensão)',
  },
  {
    name: 'React, Tailwind CSS e WXT',
    href: 'https://wxt.dev',
    what: 'A interface e a estrutura da extensão.',
    license: 'MIT',
  },
];

const SHORTCUTS: Array<[ReactNode, string, string]> = [
  [
    <>
      <ArrowLeftIcon size={14} aria-label="Seta para a esquerda" />
      <ArrowRightIcon size={14} aria-label="Seta para a direita" />
    </>,
    'setas',
    'lance anterior / próximo',
  ],
  ['Home / End', 'home-end', 'começo / fim da partida'],
  ['M', 'm', 'próximo momento-chave'],
  ['F', 'f', 'virar o tabuleiro'],
  ['Esc', 'esc', 'sair da variante do coach'],
];

function version(): string | undefined {
  try {
    return browser?.runtime?.getManifest().version;
  } catch {
    return undefined;
  }
}

export function AboutPage({ onBack }: AboutPageProps) {
  const current = version();
  return (
    <div className="mx-auto max-w-3xl px-6 py-10">
      <PageHeader
        title={
          <>
            IziChess{current && <span className="ml-2 font-num text-md text-subtle">{current}</span>}
          </>
        }
        subtitle="Revise suas partidas do chess.com com o Stockfish e aprenda com cada lance."
        onBack={onBack}
      />

      <div className="rounded-card border border-line bg-surface px-6 text-md leading-relaxed text-muted">
        <Section title="Privacidade">
          <ul className="list-disc space-y-1.5 pl-5">
            <li>Tudo fica neste computador: análises, exercícios, progresso e preferências. Não existe servidor do IziChess.</li>
            <li>O Stockfish roda aqui mesmo, no seu processador.</li>
            <li>
              A extensão só fala com o chess.com: o arquivo público de partidas terminadas (api.chess.com) e o botão na página
              de uma partida (www.chess.com).
            </li>
            <li>O backup é um arquivo que fica com você; ele só sai do computador se você levar.</li>
          </ul>
        </Section>

        <Section title="Jogo limpo">
          <p>
            O IziChess só analisa partidas terminadas. O botão no chess.com não lê nada da página: só pega o número da partida no
            endereço. A análise só abre partidas que já estão no arquivo público do chess.com, que só tem partidas terminadas.
            Durante uma partida em andamento, o IziChess não mostra nada.
          </p>
        </Section>

        <Section title="Atalhos na revisão">
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5">
            {SHORTCUTS.map(([keys, id, action]) => (
              <div key={id} className="contents">
                <dt>
                  <kbd className="inline-flex items-center gap-1 rounded-chip border border-line bg-surface-2 px-1.5 py-0.5 font-num text-sm text-fg">
                    {keys}
                  </kbd>
                </dt>
                <dd>{action}</dd>
              </div>
            ))}
          </dl>
        </Section>

        <Section title="Créditos e licenças">
          <ul className="space-y-3">
            {CREDITS.map((credit) => (
              <li key={credit.name}>
                <a
                  href={credit.href}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-fg underline decoration-subtle underline-offset-2 hover:decoration-fg"
                >
                  {credit.name}
                  <ArrowSquareOutIcon size={14} aria-hidden />
                </a>
                <span className="text-subtle"> · {credit.license}</span>
                <span className="block text-subtle">{credit.what}</span>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-subtle">O Pocotó, o elenco de peças, os coaches e o resto do código são do IziChess.</p>
        </Section>
      </div>
    </div>
  );
}

/** Seções separadas por linha, dentro de um cartão só. */
function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="border-t border-line py-6 first:border-t-0">
      <h2 className="mb-3 font-title text-lg font-extrabold text-fg">{title}</h2>
      {children}
    </section>
  );
}
