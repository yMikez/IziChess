import type { Classification } from '../../lib/analysis/types';
import { CLASSIFICATIONS } from './classification';

/** O símbolo da classificação: pontuação em JetBrains Mono, ou o ícone (★, ✓, ✕, livro). */
export function ClassificationSymbol({ classification, size = 12 }: { classification: Classification; size?: number }) {
  const style = CLASSIFICATIONS[classification];
  if (style.icon) {
    const Glyph = style.icon;
    return <Glyph size={size} weight={classification === 'best' ? 'fill' : 'bold'} aria-hidden className="shrink-0" />;
  }
  return (
    <span aria-hidden className="font-num font-semibold">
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
  className?: string;
}

/**
 * O selo de uma classificação: fundo na cor dela, símbolo e texto em --ink.
 * Sem o nome visível, o nome vai para o leitor de tela e para a dica.
 */
export function ClassificationBadge({ classification, withLabel = false, decorative = false, className = '' }: BadgeProps) {
  const style = CLASSIFICATIONS[classification];
  if (withLabel) {
    return (
      <span className={`inline-flex items-center gap-1 rounded-chip px-2 py-0.5 text-xs font-semibold text-ink ${style.bg} ${className}`}>
        <ClassificationSymbol classification={classification} />
        {style.label}
      </span>
    );
  }
  return (
    <span
      className={`inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-chip px-1 text-xs text-ink ${style.bg} ${className}`}
      title={decorative ? undefined : style.label}
      aria-hidden={decorative || undefined}
    >
      <ClassificationSymbol classification={classification} />
      {!decorative && <span className="sr-only">{style.label}</span>}
    </span>
  );
}
