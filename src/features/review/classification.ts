import type { Classification } from '../../lib/analysis/types';
import { ArrowRightIcon, BookOpenIcon, CheckIcon, StarIcon, XIcon, type Icon } from '../ui/icons';

export interface ClassificationStyle {
  label: string;
  /** O símbolo em texto (dicas, leitores de tela, texto corrido). A cor nunca carrega o sentido sozinha. */
  glyph: string;
  /** Desenhado no selo no lugar do texto, quando o símbolo não é pontuação (★, ✓, ✕, livro). */
  icon?: Icon;
  /** Classes do fundo do selo e do marcador do gráfico (o texto por cima é sempre --ink). */
  bg: string;
  fill: string;
  /** A cor para o que não aceita classe (setas do tabuleiro). */
  color: string;
  /** Aparece no gráfico de avaliação: só os lances que mudam a partida. */
  marked?: boolean;
}

/**
 * Classificações do guia de design: cor e símbolo sempre juntos, longe da
 * paleta do chess.com. As cores moram em styles/tokens.css (--cls-*).
 */
export const CLASSIFICATIONS: Record<Classification, ClassificationStyle> = {
  brilliant: { label: 'Brilhante', glyph: '!!', bg: 'bg-cls-brilliant', fill: 'fill-cls-brilliant', color: 'var(--cls-brilliant)', marked: true },
  great: { label: 'Ótimo', glyph: '!', bg: 'bg-cls-great', fill: 'fill-cls-great', color: 'var(--cls-great)', marked: true },
  best: { label: 'Melhor', glyph: '★', icon: StarIcon, bg: 'bg-cls-best', fill: 'fill-cls-best', color: 'var(--cls-best)' },
  excellent: { label: 'Excelente', glyph: '✓', icon: CheckIcon, bg: 'bg-cls-excellent', fill: 'fill-cls-excellent', color: 'var(--cls-excellent)' },
  good: { label: 'Bom', glyph: '·', bg: 'bg-cls-good', fill: 'fill-cls-good', color: 'var(--cls-good)' },
  book: { label: 'Livro', glyph: '', icon: BookOpenIcon, bg: 'bg-cls-book', fill: 'fill-cls-book', color: 'var(--cls-book)' },
  forced: { label: 'Forçado', glyph: '→', icon: ArrowRightIcon, bg: 'bg-cls-forced', fill: 'fill-cls-forced', color: 'var(--cls-forced)' },
  inaccuracy: { label: 'Imprecisão', glyph: '?!', bg: 'bg-cls-inaccuracy', fill: 'fill-cls-inaccuracy', color: 'var(--cls-inaccuracy)' },
  mistake: { label: 'Erro', glyph: '?', bg: 'bg-cls-mistake', fill: 'fill-cls-mistake', color: 'var(--cls-mistake)', marked: true },
  miss: { label: 'Chance perdida', glyph: '✕', icon: XIcon, bg: 'bg-cls-miss', fill: 'fill-cls-miss', color: 'var(--cls-miss)', marked: true },
  blunder: { label: 'Erro grave', glyph: '??', bg: 'bg-cls-blunder', fill: 'fill-cls-blunder', color: 'var(--cls-blunder)', marked: true },
};

/** "!! Brilhante", "Livro": para dicas e texto corrido. */
export const classificationText = (classification: Classification) => {
  const style = CLASSIFICATIONS[classification];
  return style.glyph ? `${style.glyph} ${style.label}` : style.label;
};

/** Ordem de exibição no resumo da partida. */
export const SUMMARY_ORDER: Classification[] = [
  'brilliant',
  'great',
  'best',
  'excellent',
  'good',
  'book',
  'inaccuracy',
  'mistake',
  'miss',
  'blunder',
];

/** As que ganham marcador no gráfico, na ordem da legenda. */
export const MARKED: Classification[] = SUMMARY_ORDER.filter((classification) => CLASSIFICATIONS[classification].marked);
