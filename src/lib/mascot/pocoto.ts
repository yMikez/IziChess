
/** As caras do Pocotó: as do coach e mais duas de estado. */
// O SVG antigo só serve ao botão no chess.com e aos ícones até a etapa 8 do guia de design.
export type PocotoMood = 'celebrate' | 'happy' | 'neutral' | 'thinking' | 'worried' | 'shocked' | 'analyzing' | 'sleeping';

export const POCOTO_MOODS: PocotoMood[] = [
  'happy',
  'celebrate',
  'neutral',
  'thinking',
  'worried',
  'shocked',
  'analyzing',
  'sleeping',
];

/** Descrição de cada cara, para leitores de tela. */
export const MOOD_LABELS: Record<PocotoMood, string> = {
  happy: 'Pocotó sorrindo',
  celebrate: 'Pocotó comemorando',
  neutral: 'Pocotó atento',
  thinking: 'Pocotó pensativo',
  worried: 'Pocotó preocupado',
  shocked: 'Pocotó assustado',
  analyzing: 'Pocotó analisando',
  sleeping: 'Pocotó dormindo',
};

const INK = '#1c1917';
const COAT = '#f5b83d';
const COAT_SHADE = '#e09a22';
const MANE = '#8a4b1f';
const MUZZLE = '#fde7b0';
const BLUSH = '#f28b82';

/** Cabeça, crina e focinho: iguais em todas as caras. */
const HEAD = `
  <path d="M66 15C77 4 95 9 96 21C109 25 112 40 105 49C116 57 114 72 107 79C116 89 112 103 105 112H78V30Z" fill="${MANE}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
  <path d="M58 112C56 100 52 93 46 89H31C19 89 12 81 14 70C15 60 22 52 32 46C38 34 46 25 57 21L63 6L73 18C87 22 96 36 98 54C100 74 102 94 104 112Z" fill="${COAT}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
  <path d="M86 40C90 56 92 84 94 110" fill="none" stroke="${COAT_SHADE}" stroke-width="5" stroke-linecap="round"/>
  <path d="M65 12L70 19" stroke="${MANE}" stroke-width="4" stroke-linecap="round"/>
  <path d="M58 19C60 11 69 11 71 18C75 18 77 24 73 27C67 25 61 25 58 19Z" fill="${MANE}" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
  <path d="M14 70C15 60 22 52 34 50C44 52 49 64 47 76C45 86 37 89 31 89C19 89 12 81 14 70Z" fill="${MUZZLE}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
  <ellipse cx="23" cy="67" rx="3.2" ry="4.2" fill="${INK}" transform="rotate(-20 23 67)"/>`;

interface Face {
  eye: string;
  brow?: string;
  mouth: string;
  extra?: string;
  blush?: boolean;
}

const eyeOpen = (dx = 0, dy = 0, pupil = 5.5) => `
  <ellipse cx="58" cy="47" rx="9.5" ry="11.5" fill="#fff" stroke="${INK}" stroke-width="3.5"/>
  <circle cx="${56 + dx}" cy="${48 + dy}" r="${pupil}" fill="${INK}"/>
  <circle cx="${54 + dx}" cy="${45 + dy}" r="${Math.max(1.4, pupil / 3)}" fill="#fff"/>`;

const FACES: Record<PocotoMood, Face> = {
  happy: {
    eye: eyeOpen(),
    brow: 'M49 33Q57 28 65 32',
    mouth: `<path d="M24 79Q32 88 41 79" fill="none" stroke="${INK}" stroke-width="3.5" stroke-linecap="round"/>`,
    blush: true,
  },
  celebrate: {
    // Olho fechado de alegria (um arco).
    eye: `<path d="M49 49Q58 38 67 49" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>`,
    brow: 'M49 32Q57 26 65 31',
    mouth: `
      <path d="M21 77Q32 97 43 77Z" fill="${INK}" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
      <path d="M27 85Q32 92 38 85Q33 82 27 85Z" fill="#f47b8f"/>`,
    blush: true,
    extra: `
      <path d="M12 26L14.5 32L21 34L14.5 36L12 42L9.5 36L3 34L9.5 32Z" fill="#fde047" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>
      <path d="M30 6L31.8 10.5L36 12L31.8 13.5L30 18L28.2 13.5L24 12L28.2 10.5Z" fill="#fde047" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>
      <path d="M110 8L111.5 11.5L115 13L111.5 14.5L110 18L108.5 14.5L105 13L108.5 11.5Z" fill="#fde047" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>`,
  },
  neutral: {
    eye: eyeOpen(-1, 0, 5),
    brow: 'M49 32L66 31',
    mouth: `<path d="M26 82L39 81" fill="none" stroke="${INK}" stroke-width="3.5" stroke-linecap="round"/>`,
  },
  thinking: {
    eye: eyeOpen(2, -4, 5),
    brow: 'M49 30Q57 24 66 31',
    mouth: `<path d="M26 83Q31 80 35 82T41 81" fill="none" stroke="${INK}" stroke-width="3.5" stroke-linecap="round"/>`,
    extra: `
      <circle cx="30" cy="34" r="3" fill="#fff" stroke="${INK}" stroke-width="2"/>
      <circle cx="22" cy="24" r="5" fill="#fff" stroke="${INK}" stroke-width="2"/>
      <text x="12" y="17" font-family="system-ui, sans-serif" font-size="19" font-weight="900" fill="#fde047" stroke="${INK}" stroke-width="1.2">?</text>`,
  },
  worried: {
    eye: eyeOpen(-2, 1, 5),
    brow: 'M48 31Q55 33 66 26',
    mouth: `<path d="M25 85Q32 78 40 85" fill="none" stroke="${INK}" stroke-width="3.5" stroke-linecap="round"/>`,
    extra: `<path d="M42 22C42 22 36 30 36 34A6 6 0 0 0 48 34C48 30 42 22 42 22Z" fill="#7dd3fc" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/>`,
  },
  shocked: {
    eye: `
      <ellipse cx="58" cy="46" rx="11" ry="13.5" fill="#fff" stroke="${INK}" stroke-width="3.5"/>
      <circle cx="57" cy="47" r="3.2" fill="${INK}"/>`,
    brow: 'M48 26Q57 19 67 25',
    mouth: `<ellipse cx="32" cy="81" rx="5.5" ry="6.5" fill="${INK}"/>`,
    extra: `
      <path d="M16 14L19 34" stroke="#ef4444" stroke-width="5" stroke-linecap="round"/>
      <circle cx="20.5" cy="42" r="3" fill="#ef4444"/>
      <path d="M30 8L31 24" stroke="#ef4444" stroke-width="4" stroke-linecap="round"/>
      <circle cx="31.4" cy="30.5" r="2.4" fill="#ef4444"/>`,
  },
  analyzing: {
    eye: eyeOpen(-3, 1, 5),
    brow: 'M49 31Q57 28 66 30',
    mouth: `<path d="M27 82Q32 84 38 81" fill="none" stroke="${INK}" stroke-width="3.5" stroke-linecap="round"/>`,
    // Lupa na frente do olho.
    extra: `
      <path d="M38 62L28 76" stroke="${INK}" stroke-width="6" stroke-linecap="round"/>
      <path d="M38 62L28 76" stroke="${MANE}" stroke-width="3" stroke-linecap="round"/>
      <circle cx="47" cy="49" r="15" fill="#bae6fd" fill-opacity="0.35" stroke="${INK}" stroke-width="4"/>
      <path d="M39 43Q42 38 48 37" fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round"/>`,
  },
  sleeping: {
    eye: `<path d="M50 49Q58 55 66 49" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>`,
    brow: 'M50 37Q57 35 65 37',
    mouth: `<path d="M27 82Q32 85 37 82" fill="none" stroke="${INK}" stroke-width="3.5" stroke-linecap="round"/>`,
    extra: `
      <text x="16" y="38" font-family="system-ui, sans-serif" font-size="14" font-weight="800" fill="#93c5fd" stroke="${INK}" stroke-width="0.8">z</text>
      <text x="24" y="24" font-family="system-ui, sans-serif" font-size="19" font-weight="800" fill="#93c5fd" stroke="${INK}" stroke-width="0.8">Z</text>`,
  },
};

/**
 * O SVG do Pocotó numa expressão. Texto puro, para servir tanto ao React
 * quanto ao script de conteúdo e ao gerador de ícones.
 */
export function pocotoSvg(mood: PocotoMood, options: { size?: number; title?: string } = {}): string {
  const face = FACES[mood];
  const size = options.size ?? 120;
  const title = options.title ?? MOOD_LABELS[mood];
  const brow = face.brow
    ? `<path d="${face.brow}" fill="none" stroke="${MANE}" stroke-width="4" stroke-linecap="round"/>`
    : '';
  const blush = face.blush ? `<ellipse cx="46" cy="66" rx="6" ry="3.5" fill="${BLUSH}" opacity="0.7"/>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="${size}" height="${size}" role="img" aria-label="${title}"><title>${title}</title>${HEAD}${blush}${face.eye}${brow}${face.mouth}${face.extra ?? ''}</svg>`;
}

/**
 * Versão do ícone da extensão: só a cabeça, enquadrada justa e sem fundo, e
 * sem detalhes que somem em 16 px (lá o olho vira um ponto).
 */
export function pocotoIconSvg(size: number): string {
  const face = FACES.happy;
  const details =
    size >= 32
      ? `${face.eye}<path d="${face.brow}" fill="none" stroke="${MANE}" stroke-width="4" stroke-linecap="round"/>${size >= 48 ? face.mouth : ''}`
      : `<circle cx="57" cy="47" r="9" fill="${INK}"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="8 2 112 112" width="${size}" height="${size}">${HEAD}${details}</svg>`;
}
