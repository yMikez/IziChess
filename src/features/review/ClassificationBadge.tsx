import type { Classification } from '../../lib/analysis/types';
import { CLASSIFICATIONS } from './classification';

/**
 * O símbolo da classificação: a pontuação do xadrez (!!, !, ?!, ?, ??) na
 * Fraunces mais pesada, ou o ícone (★ e livro cheios, ✓ e ✕ no traço grosso).
 */
export function ClassificationSymbol({ classification, size = 13 }: { classification: Classification; size?: number }) {
  const style = CLASSIFICATIONS[classification];
  if (style.icon) {
    const Glyph = style.icon;
    const solid = classification === 'best' || classification === 'book';
    return <Glyph size={size} weight={solid ? 'fill' : 'bold'} aria-hidden className="shrink-0" />;
  }
  // A pontuação da Fraunces é estreita: um pouco maior que o ícone para pesar igual.
  return (
    <span aria-hidden className="font-num leading-none font-black tracking-[-0.04em]" style={{ fontSize: Math.max(13, Math.round(size * 1.25)) }}>
      {style.glyph}
    </span>
  );
}

interface BadgeProps {
  classification: Classification;
  /** Com o nome ao lado do símbolo (card do coach). Sem ele, só o selo, e o nome vai na dica. */
  withLabel?: boolean;
  /** O nome já está escrito ao lado: o selo some para o leitor de tela. */
  decorative?: boolean;
  /** md (24 px) na lista de lances; sm (20 px) no gráfico, na legenda e nos resumos. */
  size?: 'sm' | 'md';
  className?: string;
}

/**
 * O selo de uma classificação, como uma figurinha: redondo, na cor dela, com
 * contorno de tinta e o símbolo em --ink. Sem o nome visível, o nome vai para
 * o leitor de tela e para a dica.
 */
export function ClassificationBadge({ classification, withLabel = false, decorative = false, size = 'md', className = '' }: BadgeProps) {
  const style = CLASSIFICATIONS[classification];
  if (withLabel) {
    return (
      <span
        className={`inline-flex items-center gap-1.5 rounded-full border-2 border-ink py-0.5 pr-2.5 pl-2 text-xs font-bold text-ink ${style.bg} ${className}`}
      >
        <ClassificationSymbol classification={classification} />
        {style.label}
      </span>
    );
  }
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-full border-2 border-ink text-xs text-ink ${
        size === 'sm' ? 'size-5' : 'size-6'
      } ${style.bg} ${className}`}
      title={decorative ? undefined : style.label}
      aria-hidden={decorative || undefined}
    >
      <ClassificationSymbol classification={classification} size={size === 'sm' ? 11 : 13} />
      {!decorative && <span className="sr-only">{style.label}</span>}
    </span>
  );
}
