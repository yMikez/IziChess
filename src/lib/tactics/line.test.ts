import { Chess } from 'chess.js';
import { describe, expect, it } from 'vitest';
import { analyzeLine, type LineAnalysis } from './line';
import type { Motif } from './motifs';

/**
 * Puzzles do banco do Lichess (CC0): FEN antes do lance do adversário, e os
 * lances (o primeiro é do adversário, o resto é a solução).
 */
function puzzle(fen: string, moves: string): LineAnalysis {
  const [setup, ...solution] = moves.split(' ');
  const board = new Chess(fen);
  const played = board.move({ from: setup!.slice(0, 2), to: setup!.slice(2, 4), promotion: setup![4] });
  return analyzeLine(board.fen(), solution, { maxPlies: 20, previous: { uci: setup!, captured: played.captured } });
}

const motifsOf = (line: LineAnalysis, type: Motif['type']) =>
  line.motifs.filter(({ motif }) => motif.type === type).map(({ motif, step }) => ({ ...motif, at: line.steps[step]!.san }));

describe('analyzeLine', () => {
  it('garfo de cavalo no rei e na dama (003S3: Ce6+)', () => {
    const line = puzzle('r4k1r/pNqnppb1/6pn/2p3Np/7P/2P2Q2/PP3PP1/R1B1K2R b KQ - 2 15', 'a8b8 g5e6 f8g8 e6c7');
    expect(motifsOf(line, 'fork')).toMatchObject([
      { at: 'Ne6+', by: { type: 'n', square: 'e6' }, targets: expect.arrayContaining([{ type: 'q', color: 'b', square: 'c7' }]) },
    ]);
    expect(line.materialGain).toBe(9);
  });

  it('lance que dá mate não é garfo (003YF: Dxf2#)', () => {
    const line = puzzle('r4rk1/1pp2ppp/p2p4/2bPp3/2P1Pn1q/P1N2B2/1P3P2/R1BQK1R1 w Q - 1 15', 'c1f4 h4f2');
    expect(motifsOf(line, 'fork')).toEqual([]);
    expect(line.mate).toEqual({ moves: 1, shape: null });
  });

  it('cravada no rei que ganha a peça (00NBR: Bc4)', () => {
    const line = puzzle('8/1p2np2/1Pp1k3/p1P3p1/P2K3p/7P/4BPP1/8 b - - 1 33', 'e7d5 e2c4 e6d7 c4d5');
    expect(motifsOf(line, 'pin')).toMatchObject([
      { at: 'Bc4', pinned: { type: 'n', square: 'd5' }, behind: { type: 'k' }, absolute: true },
    ]);
  });

  it('ataque a uma peça cravada, que não pode fugir (007eS: f5)', () => {
    const line = puzzle('6k1/p4p2/1p5p/4r3/P3B3/1P3P2/2PK2PP/8 w - - 0 29', 'd2e3 f7f5 g2g4 f5e4');
    expect(motifsOf(line, 'pin')).toMatchObject([{ at: 'f5', pinned: { type: 'b', square: 'e4' } }]);
    // Cravada no rei não é "peça presa".
    expect(motifsOf(line, 'trapped-piece')).toEqual([]);
  });

  it('espeto: xeque no rei e a torre de trás cai (00Bot: Txa6+)', () => {
    const line = puzzle('8/5p2/p3kP2/8/5r2/R1P5/4P3/4K3 b - - 2 52', 'f4f6 a3a6 e6e5 a6f6');
    expect(motifsOf(line, 'skewer')).toMatchObject([{ at: 'Rxa6+', front: { type: 'k' }, behind: { type: 'r', square: 'f6' } }]);
  });

  it('espeto que só troca torre por torre não conta (004d8)', () => {
    const line = puzzle('8/4kr2/R2p4/1p1Pp1p1/5p2/3K1P2/PPP5/8 b - - 0 39', 'g5g4 a6a7 e7f6 a7f7 f6f7 f3g4');
    expect(motifsOf(line, 'skewer')).toEqual([]);
  });

  it('ataque descoberto: a dama sai dando xeque e a torre ataca a dama (00AVR: Da4+)', () => {
    const line = puzzle('br1qkb1r/p1pp1ppp/4Pn2/6B1/3Qn3/5NP1/P3PPBP/RN1R2K1 b k - 0 15', 'd7e6 d4a4 d8d7 d1d7');
    expect(motifsOf(line, 'discovered-attack')).toMatchObject([
      { at: 'Qa4+', by: { type: 'r', square: 'd1' }, target: { type: 'q', square: 'd8' }, check: false },
    ]);
  });

  it('xeque descoberto (00Bul: Cc6+)', () => {
    const line = puzzle('rnbqk2r/pp3ppp/5n2/3pN3/2B5/2P5/P1PPQPPP/R1B1K2R b KQkq - 1 8', 'd5c4 e5c6 c8e6 c6d8');
    expect(motifsOf(line, 'discovered-attack')).toMatchObject([{ at: 'Nc6+', by: { type: 'q' }, check: true }]);
  });

  it('xeque duplo (00GiQ: Ce4+)', () => {
    const line = puzzle('5r2/1p3p1k/6pp/p1qp1P2/7Q/5N2/6PP/5N1K b - - 4 31', 'b7b5 f3g5 h7g7 f5f6 g7f6 g5e4');
    expect(motifsOf(line, 'double-check')).toMatchObject([{ at: 'Ne4+' }]);
  });

  it('peça pendurada: o bispo deu xeque numa casa sem defesa (002bK: Cxb5)', () => {
    const line = puzzle('8/7p/2b1k3/p2p1pPB/1n1P3P/N1p1P3/4K3/8 b - - 1 42', 'c6b5 a3b5 c3c2 e2d2');
    expect(motifsOf(line, 'hanging-piece')).toMatchObject([{ at: 'Nxb5', captured: { type: 'b', square: 'b5' } }]);
  });

  it('peça defendida trocada não é "pendurada" (0009B: Bxg4)', () => {
    const line = puzzle('r2qr1k1/b1p2ppp/pp4n1/P1P1p3/4P1n1/B2P2Pb/3NBP1P/RN1QR1K1 b - - 1 16', 'b6c5 e2g4 h3g4 d1g4');
    expect(motifsOf(line, 'hanging-piece')).toEqual([]);
  });

  it('retomar numa troca equilibrada não é peça pendurada (Dxd1+ Rxd1)', () => {
    const line = puzzle('rnbqkbnr/ppp2ppp/8/4P3/2p1P3/8/PP3PPP/RNBQKBNR b KQkq - 0 4', 'd8d1 e1d1');
    expect(motifsOf(line, 'hanging-piece')).toEqual([]);
  });

  it('tomar a torre que capturou um bispo defendido é peça pendurada (000lC: Rxd6)', () => {
    const line = puzzle('3r3r/pQNk1ppp/1qnb1n2/1B6/8/8/PPP3PP/3R1R1K w - - 5 19', 'd1d6 d7d6 b7b6 a7b6');
    expect(motifsOf(line, 'hanging-piece')).toMatchObject([{ at: 'Kxd6', captured: { type: 'r' } }]);
  });

  it('peça presa: a dama não tem para onde ir (008nF: Te8)', () => {
    const line = puzzle('2rq1rk1/7p/1n4pb/1R2p3/pPpP1P2/P1B5/3NQ1PP/2R3K1 w - - 0 31', 'e2e5 f8e8 e5e8 d8e8');
    expect(motifsOf(line, 'trapped-piece')).toMatchObject([{ at: 'Re8', piece: { type: 'q', square: 'e5' } }]);
  });

  it('promoção com mate (001w5: g8=D#)', () => {
    const line = puzzle('1rb2rk1/q5P1/4p2p/3p3p/3P1P2/2P5/2QK3P/3R2R1 b - - 0 29', 'f8f7 c2h7 g8h7 g7g8q');
    expect(motifsOf(line, 'promotion')).toMatchObject([{ at: 'g8=Q#', to: 'q' }]);
    expect(line.mate?.moves).toBe(2);
  });

  it('mate no corredor (009L0: Txd1#)', () => {
    const line = puzzle('6k1/pb2r1pN/1n4Bp/3p4/1P2pR2/P7/3R1PPP/2r3K1 w - - 2 30', 'd2d1 c1d1');
    expect(line.mate).toEqual({ moves: 1, shape: 'back-rank' });
  });

  it('mate de Philidor, abafado (001pC: Cf2#)', () => {
    const line = puzzle('r4rk1/pp3ppp/3b4/2p1pPB1/7N/2PP3n/PP4PP/R2Q1RqK w - - 5 18', 'f1g1 h3f2');
    expect(line.mate).toEqual({ moves: 1, shape: 'smothered' });
  });

  it('ameaça de mate (002Ua: Df4, ameaçando Dxh2#)', () => {
    const line = puzzle('r4rk1/pp3ppp/3p1q2/P1P1p3/2B5/2B2n2/2P2P1P/R2Q1RK1 w - - 0 16', 'g1h1 f6f4 d1f3 f4f3');
    expect(motifsOf(line, 'mate-threat')).toMatchObject([{ at: 'Qf4', move: 'f4h2' }]);
  });
});
