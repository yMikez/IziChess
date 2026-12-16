import { useState, type CSSProperties } from 'react';
import { COACHES, type CoachId } from '../../lib/coach/coaches';
import { artUrl, poseAlt, POSE_FILES, type Pose } from '../../lib/coach/poses';
import { REDUCED_MOTION_QUERY, useMediaQuery } from '../ui/useMediaQuery';
import { StarIcon } from '../ui/icons';

interface ArtProps {
  /** Arquivo em src/assets/personagens, sem extensão: "elenco/dama-pensando". */
  art: string;
  /** Lado da caixa quadrada, em pixels. A arte fica dentro, apoiada embaixo. */
  size: number;
  /** Texto alternativo; vazio quando o texto ao lado já diz tudo. */
  alt: string;
  className?: string;
}

/**
 * Um personagem do elenco, parado: para telas vazias, dicas e treinos temáticos.
 * Carrega a arte do tamanho mais próximo do que aparece na tela.
 */
export function Figure({ art, size, alt, className = '' }: ArtProps) {
  return (
    <span className={`relative inline-block shrink-0 ${className}`} style={{ width: size, height: size }}>
      <ArtImage art={art} size={size} alt={alt} />
    </span>
  );
}

function ArtImage({
  art,
  size,
  alt,
  className = '',
  style,
  onAnimationEnd,
}: ArtProps & { style?: CSSProperties; onAnimationEnd?: () => void }) {
  // Até 80 px a menor serve até em tela 2x; acima de 160 px só a maior.
  const small = artUrl(art, 160);
  const large = artUrl(art, 360);
  const srcSet = size <= 80 ? undefined : size <= 160 ? `${small} 1x, ${large} 2x` : undefined;
  return (
    <img
      src={size <= 160 ? small : large}
      srcSet={srcSet}
      alt={alt}
      draggable={false}
      decoding="async"
      className={`sticker absolute inset-0 h-full w-full object-contain object-bottom select-none ${className}`}
      style={style}
      onAnimationEnd={onAnimationEnd}
    />
  );
}

/** As poses que pedem uma reação chamativa. Só uma por vez, e nunca com movimento reduzido. */
const REACTIONS: Partial<Record<Pose, 'shake' | 'burst'>> = {
  'erro-grave': 'shake',
  brilhante: 'burst',
};

/** Enquanto espera, o coach balança sem parar; nas outras poses, balança uma vez e para. */
const WAITING: Pose[] = ['analisando', 'dormindo'];

interface CoachFigureProps {
  coach: CoachId;
  pose: Pose;
  size: number;
  /**
   * O que o coach está comentando (o lance, a tentativa). Quando muda, ele
   * reage de novo, mesmo que a pose seja a mesma.
   */
  moment?: string | number;
  /** Esconde dos leitores de tela quando o texto ao lado já diz tudo. */
  decorative?: boolean;
  className?: string;
}

/**
 * Um coach numa pose, com as animações do guia (seção 6): a pose nova entra
 * crescendo um pouco enquanto a antiga encolhe e some; erro grave faz o coach
 * tremer; brilhante solta estrelas. Tudo só em transform e opacity.
 */
export function CoachFigure({ coach, pose, size, moment, decorative = false, className = '' }: CoachFigureProps) {
  const reduced = useMediaQuery(REDUCED_MOTION_QUERY);
  const art = POSE_FILES[coach][pose];
  const key = `${art}|${moment ?? ''}`;
  const [state, setState] = useState({ key, art, leaving: null as string | null, seq: 0 });
  if (state.key !== key) {
    // Ajuste durante o render (padrão do React para estado derivado): guarda a arte que sai.
    setState({ key, art, leaving: state.art !== art ? state.art : state.leaving, seq: state.seq + 1 });
  }

  const changed = state.seq > 0 && !reduced;
  const reaction = changed ? REACTIONS[pose] : undefined;
  const loop = WAITING.includes(pose);
  const animations = [
    changed && 'pose-in var(--dur-base) var(--ease-out) both',
    !reduced && `bob var(--dur-idle) ease-in-out var(--dur-base) ${loop ? 'infinite' : 2} alternate`,
    reaction === 'shake' && 'shake var(--dur-shake) ease-in-out var(--dur-fast)',
  ].filter(Boolean);
  const alt = decorative ? '' : poseAlt(coach, COACHES[coach].name, pose);

  return (
    <span className={`relative inline-block shrink-0 ${className}`} style={{ width: size, height: size }}>
      {state.leaving && !reduced && (
        <ArtImage
          key={`saindo-${state.seq}`}
          art={state.leaving}
          size={size}
          alt=""
          className="anim-pose-out"
          onAnimationEnd={() => setState((current) => ({ ...current, leaving: null }))}
        />
      )}
      <ArtImage
        key={state.seq}
        art={art}
        size={size}
        alt={alt}
        // A tremida gira em volta dos pés.
        style={{ animation: animations.join(', ') || undefined, transformOrigin: '50% 90%' }}
      />
      {reaction === 'burst' && <StarBurst key={state.seq} size={size} />}
    </span>
  );
}

/** 7 estrelas âmbar saindo do coach (lance brilhante). */
function StarBurst({ size }: { size: number }) {
  const count = 7;
  const reach = size * 0.62;
  const star = Math.max(14, Math.round(size * 0.17));
  return (
    <span aria-hidden className="pointer-events-none absolute inset-0">
      {Array.from({ length: count }, (_, index) => {
        // Espalhadas num leque para cima, com alcances alternados.
        const angle = (-180 + (index + 0.5) * (180 / count)) * (Math.PI / 180);
        const distance = reach * (index % 2 ? 0.8 : 1);
        return (
          <StarIcon
            key={index}
            weight="fill"
            size={star}
            className="anim-star absolute text-brand"
            style={
              {
                left: `calc(50% - ${star / 2}px)`,
                top: `calc(45% - ${star / 2}px)`,
                '--dx': `${Math.round(Math.cos(angle) * distance)}px`,
                '--dy': `${Math.round(Math.sin(angle) * distance)}px`,
              } as CSSProperties
            }
          />
        );
      })}
    </span>
  );
}
