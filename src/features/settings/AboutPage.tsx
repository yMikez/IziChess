import type { ReactNode } from 'react';
import { browser } from 'wxt/browser';
import { Pocoto } from '../mascot/Pocoto';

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
    name: 'React, Tailwind CSS e WXT',
    href: 'https://wxt.dev',
    what: 'A interface e a estrutura da extensão.',
    license: 'MIT',
  },
];

const SHORTCUTS: Array<[string, string]> = [
  ['← →', 'lance anterior / próximo'],
  ['Home / End', 'começo / fim da partida'],
  ['M', 'próximo momento-chave'],
  ['F', 'virar o tabuleiro'],
  ['Esc', 'sair da variante do coach'],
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
      <header className="mb-8 flex items-center gap-4">
        <button
          type="button"
          onClick={onBack}
          className="rounded-lg border border-stone-700 px-3 py-1.5 text-sm text-stone-300 hover:border-stone-500"
        >
          ← Voltar
        </button>
        <Pocoto mood="happy" size={56} decorative />
        <div>
          <h1 className="text-2xl font-bold text-stone-50">IziChess{current && <span className="ml-2 text-base font-normal text-stone-400">{current}</span>}</h1>
          <p className="text-sm text-stone-400">Revise suas partidas do chess.com com o Stockfish e aprenda com cada lance.</p>
        </div>
      </header>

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
          {SHORTCUTS.map(([keys, action]) => (
            <div key={keys} className="contents">
              <dt>
                <kbd className="rounded border border-stone-700 bg-stone-800 px-1.5 py-0.5 font-mono text-xs text-stone-200">{keys}</kbd>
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
              <a href={credit.href} target="_blank" rel="noreferrer" className="font-medium text-amber-300 hover:underline">
                {credit.name}
              </a>
              <span className="text-stone-400"> · {credit.license}</span>
              <span className="block text-stone-400">{credit.what}</span>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-stone-400">O Pocotó, os coaches e o resto do código são do IziChess.</p>
      </Section>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mb-6 rounded-2xl border border-stone-800 bg-stone-900 p-6 text-sm leading-relaxed text-stone-300">
      <h2 className="mb-3 text-lg font-semibold text-stone-50">{title}</h2>
      {children}
    </section>
  );
}
