import { useMemo } from 'react';
import { pocotoSvg, type PocotoMood } from '../../lib/mascot/pocoto';

interface PocotoProps {
  mood: PocotoMood;
  /** Lado em pixels. */
  size?: number;
  className?: string;
  /** Esconde dos leitores de tela quando o texto ao lado já diz tudo. */
  decorative?: boolean;
}

/** O Pocotó numa das suas caras. O SVG é fixo (não vem de fora), então pode ir direto no DOM. */
export function Pocoto({ mood, size = 48, className = '', decorative = false }: PocotoProps) {
  const markup = useMemo(() => pocotoSvg(mood, { size }), [mood, size]);
  const motion = mood === 'analyzing' ? 'pocoto-bob' : mood === 'celebrate' ? 'pocoto-hop' : '';
  return (
    <span
      className={`inline-block shrink-0 ${motion} ${className}`}
      style={{ width: size, height: size }}
      aria-hidden={decorative || undefined}
      dangerouslySetInnerHTML={{ __html: markup }}
    />
  );
}
