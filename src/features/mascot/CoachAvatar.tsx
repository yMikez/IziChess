import { useMemo } from 'react';
import type { CoachId } from '../../lib/coach/coaches';
import { coachSvg } from '../../lib/mascot/coaches-art';
import type { PocotoMood } from '../../lib/mascot/pocoto';

interface CoachAvatarProps {
  coach: CoachId;
  mood: PocotoMood;
  size?: number;
  className?: string;
  decorative?: boolean;
}

/** Um coach numa das suas caras. O SVG é fixo (gerado aqui), então pode ir direto no DOM. */
export function CoachAvatar({ coach, mood, size = 48, className = '', decorative = false }: CoachAvatarProps) {
  const markup = useMemo(() => coachSvg(coach, mood, { size }), [coach, mood, size]);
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
