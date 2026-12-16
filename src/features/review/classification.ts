import type { Classification } from '../../lib/analysis/types';

export interface ClassificationStyle {
  label: string;
  /** Símbolo do selo. A cor nunca carrega o significado sozinha. */
  glyph: string;
  color: string;
  /** Grupo de marcador no gráfico de avaliação (só lances que importam). */
  chartGroup?: ChartGroup;
}

export type ChartGroup = 'highlight' | 'error' | 'blunder';

/**
 * Cores dos marcadores do gráfico, validadas no fundo escuro (stone-900) com o
 * validador de paleta: as três passam em separação para daltonismo e em visão normal.
 */
export const CHART_GROUPS: Record<ChartGroup, { label: string; color: string }> = {
  highlight: { label: 'Brilhante ou lance único', color: '#338ced' },
  error: { label: 'Erro ou chance perdida', color: '#d28e05' },
  blunder: { label: 'Erro grave', color: '#dc3c3d' },
};

export const CLASSIFICATIONS: Record<Classification, ClassificationStyle> = {
  brilliant: { label: 'Brilhante', glyph: '!!', color: CHART_GROUPS.highlight.color, chartGroup: 'highlight' },
  great: { label: 'Lance único', glyph: '!', color: CHART_GROUPS.highlight.color, chartGroup: 'highlight' },
  best: { label: 'Melhor', glyph: '★', color: '#0aac23' },
  excellent: { label: 'Excelente', glyph: '✓', color: '#0aac23' },
  good: { label: 'Bom', glyph: '•', color: '#6b8f71' },
  book: { label: 'Livro', glyph: '≡', color: '#a8814f' },
  forced: { label: 'Forçado', glyph: '→', color: '#78716c' },
  inaccuracy: { label: 'Imprecisão', glyph: '?!', color: '#c9a227' },
  mistake: { label: 'Erro', glyph: '?', color: CHART_GROUPS.error.color, chartGroup: 'error' },
  miss: { label: 'Chance perdida', glyph: '✗', color: CHART_GROUPS.error.color, chartGroup: 'error' },
  blunder: { label: 'Erro grave', glyph: '??', color: CHART_GROUPS.blunder.color, chartGroup: 'blunder' },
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
