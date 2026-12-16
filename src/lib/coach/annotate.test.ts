import { Chess } from 'chess.js';
import { describe, expect, it } from 'vitest';
import { scholarsMate } from '../analysis/fixtures';
import { annotatedPgn, evalTag, pgnFileName } from './annotate';
import { COACHES } from './coaches';

describe('annotatedPgn', () => {
  const pgn = annotatedPgn(scholarsMate(), { coach: COACHES.pocoto });

  it('guarda os cabeçalhos e assina a análise', () => {
    expect(pgn).toContain('[White "Ana"]\n[Black "Bia"]\n[Result "1-0"]');
    expect(pgn).toContain('[Annotator "IziChess"]\n\n{ Precisão');
  });

  it('marca o erro, comenta e mostra o que era melhor', () => {
    const flat = pgn.replace(/\s+/g, ' ');
    expect(flat).toContain('3. Bc4 { [%eval 0.30] } 3... Nf6 $4 { [%eval #1]');
    expect(flat).toMatch(/3\.\.\. Nf6 \$4 \{ \[%eval #1\] [^}]*mate[^}]*\} \( 3\.\.\. g6 4\. Qf3 \) 4\. Qxf7# 1-0/);
    // O nome da abertura no último lance de teoria.
    expect(flat).toContain("1. e4 e5 { C20 King's Pawn Game: Wayward Queen Attack. } 2. Qh5");
    // Resumo com a precisão no começo.
    expect(flat).toContain('{ Precisão: brancas 95,0%, pretas 40,0%.');
  });

  it('é um PGN que outro programa consegue ler', () => {
    const board = new Chess();
    board.loadPgn(pgn);
    expect(board.history()).toEqual(['e4', 'e5', 'Qh5', 'Nc6', 'Bc4', 'Nf6', 'Qxf7#']);
    expect(pgn.split('\n').every((line) => line.length <= 80 || line.startsWith('['))).toBe(true);
    // O número nunca fica numa linha e o lance na outra.
    expect(pgn).not.toMatch(/\d\.\n/);
  });

  it('não deixa chaves do texto quebrarem o comentário', () => {
    const review = scholarsMate();
    review.opening = { eco: 'C20', name: 'Abertura {estranha}' };
    expect(annotatedPgn(review)).toContain('Abertura (estranha).');
  });
});

describe('evalTag', () => {
  const at = (score: { kind: 'cp' | 'mate'; value: number }) => ({
    ply: 1,
    quality: 'deep' as const,
    whiteWin: 50,
    scoreText: '',
    bestMove: null,
    lines: [{ score, whiteWin: 50, scoreText: '', moves: [] }],
    nodes: 0,
    depth: 0,
  });

  it('converte para o ponto de vista das brancas', () => {
    expect(evalTag(at({ kind: 'cp', value: 125 }), 'w')).toBe('1.25');
    expect(evalTag(at({ kind: 'cp', value: 125 }), 'b')).toBe('-1.25');
    expect(evalTag(at({ kind: 'mate', value: 2 }), 'b')).toBe('#-2');
    expect(evalTag(at({ kind: 'mate', value: 0 }), 'w')).toBeUndefined();
    expect(evalTag(undefined, 'w')).toBeUndefined();
  });
});

describe('pgnFileName', () => {
  it('usa os jogadores e a data', () => {
    expect(pgnFileName({ White: 'Ana Lu', Black: 'bia/99', Date: '2026.12.16' })).toBe('Ana_Lu-x-bia_99-2026.12.16.pgn');
    expect(pgnFileName({ Date: '????.??.??' })).toBe('Brancas-x-Pretas.pgn');
  });
});
