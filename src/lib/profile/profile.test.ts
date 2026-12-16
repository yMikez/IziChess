import { describe, expect, it } from 'vitest';
import type { Classification, EngineLine, GameReview, MoveReview, PositionEval } from '../analysis/types';
import { parsePgn } from '../chess/game';
import { colorOf } from './load';
import { buildProfile, gameDate, gameFacts, profileHighlights, resultFor, timeClassOf, type GameFacts } from './profile';

describe('timeClassOf', () => {
  it('usa os cortes do chess.com (base + 40 × incremento)', () => {
    expect(timeClassOf('60')).toBe('bullet');
    expect(timeClassOf('120+1')).toBe('bullet');
    expect(timeClassOf('180')).toBe('blitz');
    expect(timeClassOf('180+2')).toBe('blitz');
    expect(timeClassOf('300+5')).toBe('blitz');
    expect(timeClassOf('600')).toBe('rapid');
    expect(timeClassOf('1/86400')).toBe('daily');
    expect(timeClassOf(undefined)).toBe('other');
    expect(timeClassOf('-')).toBe('other');
  });
});

describe('resultFor / gameDate / colorOf', () => {
  it('vê o resultado pelo lado de quem treina', () => {
    expect(resultFor('1-0', 'w')).toBe('win');
    expect(resultFor('1-0', 'b')).toBe('loss');
    expect(resultFor('0-1', 'b')).toBe('win');
    expect(resultFor('1/2-1/2', 'w')).toBe('draw');
    expect(resultFor('*', 'w')).toBeUndefined();
  });

  it('lê a data do PGN e cai no fallback quando falta', () => {
    expect(gameDate({ UTCDate: '2026.12.15', UTCTime: '13:05:00' }, 0)).toBe(Date.UTC(2026, 11, 15, 13, 5));
    expect(gameDate({ Date: '2026.??.??' }, 42)).toBe(42);
  });

  it('acha a cor do usuário sem ligar para maiúsculas', () => {
    expect(colorOf({ White: 'Pocoto', Black: 'Rival' }, 'pocoto')).toBe('w');
    expect(colorOf({ White: 'Rival', Black: 'POCOTO' }, 'Pocoto')).toBe('b');
    expect(colorOf({ White: 'Ana', Black: 'Bia' }, 'pocoto')).toBeUndefined();
  });
});

const line = (moves: string[], score: EngineLine['score']): EngineLine => ({ score, whiteWin: 50, scoreText: '0.00', moves });

/**
 * O mate pastor: as pretas jogam 3...Cf6?? e levam 4.Dxf7#. Avaliações
 * sintéticas, só o que o professor precisa para nomear o erro.
 */
function scholarsMate(): GameReview {
  const game = parsePgn(
    '[White "Ana"]\n[Black "Bia"]\n[Result "1-0"]\n[TimeControl "180+2"]\n[UTCDate "2026.12.01"]\n\n1. e4 e5 2. Qh5 Nc6 3. Bc4 Nf6 4. Qxf7# 1-0',
  );
  const classifications: Classification[] = ['book', 'book', 'good', 'good', 'good', 'blunder', 'best'];
  const evals: PositionEval[] = game.positions.map((_position, ply) => ({
    ply,
    quality: 'deep',
    whiteWin: ply === 6 ? 100 : 55,
    scoreText: ply === 6 ? 'M1' : '+0.30',
    bestMove: null,
    lines:
      ply === 5
        ? [line(['g7g6', 'h5f3'], { kind: 'cp', value: -30 })]
        : ply === 6
          ? [line(['h5f7'], { kind: 'mate', value: 1 })]
          : [],
    nodes: 0,
    depth: 0,
  }));
  const moves: MoveReview[] = game.positions.slice(1).map((position, index) => ({
    ply: index + 1,
    color: index % 2 === 0 ? 'w' : 'b',
    san: position.lastMove!.san,
    uci: position.lastMove!.uci,
    classification: classifications[index]!,
    loss: classifications[index] === 'blunder' ? 45 : 0,
    accuracy: classifications[index] === 'blunder' ? 10 : 100,
    winBefore: 50,
    winAfter: classifications[index] === 'blunder' ? 0 : 50,
    bestMove: classifications[index] === 'blunder' ? 'g7g6' : undefined,
    isSacrifice: false,
    isObvious: false,
    deep: true,
  }));
  return {
    headers: game.headers,
    positions: game.positions,
    evals,
    moves,
    accuracy: { w: 95, b: 40 },
    opening: { eco: 'C20', name: "King's Pawn Game: Wayward Queen Attack" },
  };
}

describe('gameFacts', () => {
  it('resume a partida do ponto de vista das pretas, com o erro nomeado', () => {
    const facts = gameFacts(scholarsMate(), 'k', 'pgn', 'b', 0)!;
    expect(facts).toMatchObject({
      color: 'b',
      opponent: 'Ana',
      result: 'loss',
      accuracy: 40,
      timeClass: 'blitz',
      opening: "King's Pawn Game",
      date: Date.UTC(2026, 11, 1),
    });
    expect(facts.mistakes).toEqual([{ ply: 6, classification: 'blunder', kind: 'mate', phase: 'opening' }]);
  });

  it('as brancas não erraram', () => {
    const facts = gameFacts(scholarsMate(), 'k', 'pgn', 'w', 0)!;
    expect(facts.result).toBe('win');
    expect(facts.mistakes).toEqual([]);
  });

  it('partida sem resultado fica de fora', () => {
    const review = scholarsMate();
    review.headers = { ...review.headers, Result: '*' };
    expect(gameFacts(review, 'k', 'pgn', 'w', 0)).toBeUndefined();
  });
});

function facts(partial: Partial<GameFacts>): GameFacts {
  return {
    key: Math.random().toString(16),
    pgn: '',
    date: 0,
    color: 'w',
    opponent: 'Rival',
    result: 'win',
    phases: {},
    timeClass: 'blitz',
    mistakes: [],
    ...partial,
  };
}

describe('buildProfile', () => {
  const games = [
    facts({
      date: 3,
      result: 'loss',
      accuracy: 60,
      opening: 'Sicilian Defense',
      color: 'b',
      phases: { opening: 80, middlegame: 50 },
      mistakes: [
        { ply: 20, classification: 'blunder', kind: 'hanging-piece', phase: 'middlegame' },
        { ply: 24, classification: 'mistake', kind: 'fork', phase: 'middlegame' },
      ],
    }),
    facts({
      date: 1,
      result: 'win',
      accuracy: 90,
      opening: 'Italian Game',
      phases: { opening: 95, middlegame: 88, endgame: 92 },
      mistakes: [{ ply: 41, classification: 'mistake', kind: 'hanging-piece', phase: 'endgame' }],
    }),
    facts({ date: 2, result: 'draw', accuracy: 75, opening: 'Italian Game', timeClass: 'rapid', phases: { opening: 70 } }),
  ];
  const profile = buildProfile(games);

  it('ordena por data e soma o placar', () => {
    expect(profile.games.map((game) => game.date)).toEqual([1, 2, 3]);
    expect(profile.overall.record).toEqual({ win: 1, draw: 1, loss: 1 });
    expect(profile.overall.score).toBe(50);
    expect(profile.overall.accuracy).toBe(75);
  });

  it('fases: média só das partidas que chegaram lá', () => {
    expect(profile.phases.opening).toEqual({ accuracy: 245 / 3, games: 3, mistakes: 0 });
    expect(profile.phases.middlegame).toEqual({ accuracy: 69, games: 2, mistakes: 2 });
    expect(profile.phases.endgame).toEqual({ accuracy: 92, games: 1, mistakes: 1 });
  });

  it('erros do mais comum ao menos comum', () => {
    expect(profile.mistakes).toEqual([
      { kind: 'hanging-piece', count: 2, share: 2 / 3 },
      { kind: 'fork', count: 1, share: 1 / 3 },
    ]);
  });

  it('aberturas por cor, as mais jogadas primeiro', () => {
    expect(profile.openings.map((opening) => [opening.name, opening.color, opening.games, opening.score])).toEqual([
      ['Italian Game', 'w', 2, 75],
      ['Sicilian Defense', 'b', 1, 0],
    ]);
  });

  it('ritmos só com partidas', () => {
    expect(profile.timeClasses.map((group) => [group.timeClass, group.games])).toEqual([
      ['blitz', 2],
      ['rapid', 1],
    ]);
  });

  it('perfil vazio não quebra', () => {
    const empty = buildProfile([]);
    expect(empty.overall).toEqual({ games: 0, record: { win: 0, draw: 0, loss: 0 }, score: 0, accuracy: undefined });
    expect(empty.mistakes).toEqual([]);
  });
});

describe('profileHighlights', () => {
  const hanging = { ply: 20, classification: 'blunder' as const, kind: 'hanging-piece' as const, phase: 'endgame' as const };
  const games = [
    ...Array.from({ length: 3 }, (_, i) =>
      facts({ date: i, result: 'win', opening: 'Italian Game', phases: { opening: 90, endgame: 70 }, mistakes: [hanging] }),
    ),
    ...Array.from({ length: 3 }, (_, i) =>
      facts({ date: 10 + i, color: 'b', result: i === 0 ? 'draw' : 'loss', opening: 'Sicilian Defense', phases: { opening: 86, endgame: 74 } }),
    ),
  ];

  it('erro mais comum, fase mais fraca e as aberturas boas e ruins', () => {
    expect(profileHighlights(buildProfile(games)).map((item) => item.text)).toEqual([
      'O erro que mais se repete: peça solta (3 de 3 erros).',
      'Sua fase mais fraca é o final: 72% de precisão, contra 88% na abertura.',
      'Italian Game, de brancas: você faz 100% dos pontos em 3 partidas. É uma arma sua.',
      'Sicilian Defense, de pretas: só 17% dos pontos em 3 partidas. Vale rever essas partidas.',
    ]);
  });

  it('com poucas partidas não tira conclusões', () => {
    expect(profileHighlights(buildProfile(games.slice(0, 2)))).toEqual([
      { kind: 'mistake', mistake: 'hanging-piece', text: 'O erro que mais se repete: peça solta (2 de 2 erros).' },
    ]);
  });
});
