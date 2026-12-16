import { describe, expect, it } from 'vitest';
import type { Classification } from '../analysis/types';
import { parsePgn } from '../chess/game';
import { OPERA_GAME_1858 } from '../chess/sample-games';
import { COACHES, coachById, fill } from './coaches';
import { explainMove, type MoveInput } from './explain';
import { describePieces, describeTrade, pieceAt } from './words';

function input(overrides: Partial<MoveInput> & { fenBefore: string; uci: string; san: string; classification: Classification }): MoveInput {
  const { uci, san, classification, ...rest } = overrides;
  return {
    move: { ply: 84, san, uci, classification, loss: 30, winBefore: 50, winAfter: 20 },
    fenAfter: '',
    ...rest,
  };
}

describe('words', () => {
  it('nomeia peças com artigo e gênero', () => {
    expect(pieceAt('n', 'f6')).toBe('o cavalo de f6');
    expect(pieceAt('r', 'a1', { own: true })).toBe('sua torre de a1');
    expect(pieceAt('q', 'd1', { own: true })).toBe('sua dama');
    expect(describePieces(['p', 'r'])).toBe('a torre e um peão');
    expect(describePieces(['n', 'n', 'p'])).toBe('dois cavalos e um peão');
    expect(describeTrade(['q'], [])).toBe('a dama');
    expect(describeTrade(['r'], ['b'])).toBe('a qualidade (torre por bispo)');
    expect(describeTrade(['q'], ['r'])).toBe('a dama por uma torre');
  });
});

describe('explainMove', () => {
  it('erro grave que permite um garfo (003S3: ...Tb8?? Ce6+)', () => {
    const explanation = explainMove(
      input({
        fenBefore: 'r4k1r/pNqnppb1/6pn/2p3Np/7P/2P2Q2/PP3PP1/R1B1K2R b KQ - 2 15',
        fenAfter: '1r3k1r/pNqnppb1/6pn/2p3Np/7P/2P2Q2/PP3PP1/R1B1K2R w KQ - 3 16',
        uci: 'a8b8',
        san: 'Rb8',
        classification: 'blunder',
        reply: ['g5e6', 'f8g8', 'e6c7'],
        bestLine: ['f8g8'],
      }),
    );
    expect(explanation.pose).toBe('erro-grave');
    expect(explanation.motifs).toContain('fork');
    expect(explanation.paragraphs[0]).toContain('Ce6+ é um garfo: o cavalo ataca seu rei e sua dama ao mesmo tempo.');
    expect(explanation.paragraphs[0]).toContain('No fim, você perde a dama.');
    expect(explanation.paragraphs[1]).toBe('Melhor era Rg8.');
    expect(explanation.lines.map((line) => line.label)).toEqual(['O que acontece agora', 'O que era melhor']);
  });

  it('peça que vai para uma casa sem defesa (002bK: ...Bb5+?)', () => {
    const explanation = explainMove(
      input({
        fenBefore: '8/7p/2b1k3/p2p1pPB/1n1P3P/N1p1P3/4K3/8 b - - 1 42',
        fenAfter: '8/7p/4k3/pb1p1pPB/1n1P3P/N1p1P3/4K3/8 w - - 2 43',
        uci: 'c6b5',
        san: 'Bb5+',
        classification: 'mistake',
        reply: ['a3b5', 'c3c2', 'e2d2'],
      }),
    );
    expect(explanation.motifs).toEqual(['hanging-piece']);
    expect(explanation.paragraphs[0]).toBe('Erro. Seu bispo de b5 foi para uma casa sem defesa, e o adversário toma com Cxb5.');
  });

  it('lance que permite mate no corredor (009L0: Td1??)', () => {
    const explanation = explainMove(
      input({
        fenBefore: '6k1/pb2r1pN/1n4Bp/3p4/1P2pR2/P7/3R1PPP/2r3K1 w - - 2 30',
        fenAfter: '6k1/pb2r1pN/1n4Bp/3p4/1P2pR2/P7/5PPP/2rR2K1 b - - 3 30',
        uci: 'd2d1',
        san: 'Rd1',
        classification: 'blunder',
        reply: ['c1d1'],
        replyMate: 1,
      }),
    );
    expect(explanation.paragraphs[0]).toContain('agora o adversário tem mate no próximo lance, começando com Txd1#.');
    expect(explanation.paragraphs[0]).toContain('mate do corredor');
  });

  it('lance bom que faz um garfo (003S3: Ce6+)', () => {
    const explanation = explainMove(
      input({
        fenBefore: '1r3k1r/pNqnppb1/6pn/2p3Np/7P/2P2Q2/PP3PP1/R1B1K2R w KQ - 3 16',
        fenAfter: '1r3k1r/pNqnppb1/4N1pn/2p4p/7P/2P2Q2/PP3PP1/R1B1K2R b KQ - 4 16',
        uci: 'g5e6',
        san: 'Ne6+',
        classification: 'best',
        reply: ['f8g8', 'e6c7'],
      }),
    );
    expect(explanation.pose).toBe('melhor');
    expect(explanation.paragraphs[1]).toBe(
      'Ce6+ é um garfo: o cavalo ataca o rei e a dama ao mesmo tempo. No fim, você ganha a dama.',
    );
  });

  it('o sacrifício brilhante da Ópera (16. Db8+ Cxb8 17. Td8#)', () => {
    const { positions } = parsePgn(OPERA_GAME_1858.pgn);
    const explanation = explainMove({
      move: { ply: 31, san: 'Qb8+', uci: 'b3b8', classification: 'brilliant', loss: 0, winBefore: 100, winAfter: 100 },
      fenBefore: positions[30]!.fen,
      fenAfter: positions[31]!.fen,
      reply: ['d7b8', 'd1d8'],
    });
    expect(explanation.pose).toBe('brilhante');
    expect(explanation.paragraphs).toEqual(['Que lance! Db8+ entrega a dama de propósito.', 'E força mate em 2 lances.']);
  });
});

describe('coaches', () => {
  const forkBlunder = () =>
    input({
      fenBefore: 'r4k1r/pNqnppb1/6pn/2p3Np/7P/2P2Q2/PP3PP1/R1B1K2R b KQ - 2 15',
      fenAfter: '1r3k1r/pNqnppb1/6pn/2p3Np/7P/2P2Q2/PP3PP1/R1B1K2R w KQ - 3 16',
      uci: 'a8b8',
      san: 'Rb8',
      classification: 'blunder',
      reply: ['g5e6', 'f8g8', 'e6c7'],
      bestLine: ['f8g8'],
      evalBefore: '+0.35',
      evalAfter: '+6.10',
    });

  it('a Vovó Torre explica o garfo e ensina um hábito', () => {
    const { paragraphs, motifs } = explainMove(forkBlunder(), COACHES['vovo-torre']);
    expect(motifs).toContain('fork');
    expect(paragraphs[0]).toMatch(/^(Ai, ai, ai|Opa!)/);
    expect(paragraphs).toContain('Garfo é quando uma peça ataca duas ao mesmo tempo: só dá para salvar uma.');
    expect(paragraphs.at(-1)).toMatch(/^Hábito: antes de jogar, veja de que casas/);
    expect(paragraphs.some((paragraph) => paragraph.startsWith('Avaliação'))).toBe(false);
  });

  it('o Mestre Bispo dá os números e linhas mais longas', () => {
    const { paragraphs } = explainMove(forkBlunder(), COACHES['mestre-bispo']);
    expect(paragraphs[0]).toMatch(/^Erro grave \(−30%\)\. /);
    expect(paragraphs).toContain('Avaliação: +0,35 com o melhor lance, +6,10 depois de Tb8.');
    expect(paragraphs.some((paragraph) => paragraph.startsWith('Hábito'))).toBe(false);
  });

  it('o Mestre Bispo escreve o mate por extenso', () => {
    const { paragraphs } = explainMove({ ...forkBlunder(), evalBefore: '+0.35', evalAfter: 'M3' }, COACHES['mestre-bispo']);
    expect(paragraphs).toContain('Avaliação: +0,35 com o melhor lance, mate em 3 para as brancas depois de Tb8.');
  });

  it('o Pocotó segue igual: sem glossário, hábito nem números', () => {
    const { paragraphs } = explainMove(forkBlunder());
    expect(paragraphs).toHaveLength(2);
  });

  it('coach desconhecido cai no Pocotó', () => {
    expect(coachById('nada').id).toBe('pocoto');
    expect(coachById(null).id).toBe('pocoto');
    expect(fill('Único lance: {move}. {x}', { move: 'Cf3' })).toBe('Único lance: Cf3. {x}');
  });
});

