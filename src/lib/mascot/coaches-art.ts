import type { CoachId } from '../coach/coaches';
import { pocotoSvg, type PocotoMood } from './pocoto';

const INK = '#1c1917';
const BLUSH = '#f28b82';

/** Onde fica o rosto de um personagem visto de frente. */
interface FaceLayout {
  eyes: [number, number];
  eyeY: number;
  eyeR: number;
  browY: number;
  mouthY: number;
  brow: string;
  glasses?: string;
  mustache?: string;
}

const sparkle = (x: number, y: number, r: number) =>
  `<path d="M${x} ${y - r}L${x + r * 0.3} ${y - r * 0.3}L${x + r} ${y}L${x + r * 0.3} ${y + r * 0.3}L${x} ${y + r}L${x - r * 0.3} ${y + r * 0.3}L${x - r} ${y}L${x - r * 0.3} ${y - r * 0.3}Z" fill="#fde047" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>`;

/** Olhos, sobrancelhas, boca e enfeites de uma expressão, num rosto de frente. */
function frontFace(face: FaceLayout, mood: PocotoMood): string {
  const [left, right] = face.eyes;
  const { eyeY: y, eyeR: r, browY, mouthY } = face;
  const mid = (left + right) / 2;
  const line = (d: string, color = INK, width = 3.5) =>
    `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round"/>`;
  const openEye = (x: number, dx = 0, dy = 0, pupil = r * 0.55) =>
    `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" stroke="${INK}" stroke-width="3"/><circle cx="${x + dx}" cy="${y + 1 + dy}" r="${pupil}" fill="${INK}"/><circle cx="${x + dx - pupil * 0.35}" cy="${y + dy - pupil * 0.2}" r="${Math.max(1.2, pupil / 3)}" fill="#fff"/>`;
  const eyes = (dx = 0, dy = 0, pupil?: number) => openEye(left, dx, dy, pupil) + openEye(right, dx, dy, pupil);
  const brows = (tilt: number, lift = 0) =>
    line(`M${left - r} ${browY - lift + tilt}L${left + r} ${browY - lift - tilt}`, face.brow, 3.5) +
    line(`M${right - r} ${browY - lift - tilt}L${right + r} ${browY - lift + tilt}`, face.brow, 3.5);
  const blush = `<ellipse cx="${left - r * 0.6}" cy="${y + r + 7}" rx="5" ry="3" fill="${BLUSH}" opacity="0.7"/><ellipse cx="${right + r * 0.6}" cy="${y + r + 7}" rx="5" ry="3" fill="${BLUSH}" opacity="0.7"/>`;
  const w = 8;

  let parts: string;
  let extra = '';
  switch (mood) {
    case 'happy':
      parts = eyes() + brows(0, 2) + blush + line(`M${mid - w} ${mouthY}Q${mid} ${mouthY + 8} ${mid + w} ${mouthY}`);
      break;
    case 'celebrate':
      parts =
        line(`M${left - r} ${y + 2}Q${left} ${y - r - 2} ${left + r} ${y + 2}`, INK, 4) +
        line(`M${right - r} ${y + 2}Q${right} ${y - r - 2} ${right + r} ${y + 2}`, INK, 4) +
        brows(0, 4) +
        blush +
        `<path d="M${mid - w - 2} ${mouthY - 2}Q${mid} ${mouthY + 16} ${mid + w + 2} ${mouthY - 2}Z" fill="${INK}"/><path d="M${mid - 5} ${mouthY + 5}Q${mid} ${mouthY + 10} ${mid + 5} ${mouthY + 5}Q${mid} ${mouthY + 2} ${mid - 5} ${mouthY + 5}Z" fill="#f47b8f"/>`;
      extra = sparkle(14, 34, 8) + sparkle(106, 30, 7) + sparkle(100, 10, 5);
      break;
    case 'neutral':
      parts = eyes(0, 0, r * 0.5) + brows(0) + line(`M${mid - w + 1} ${mouthY + 2}L${mid + w - 1} ${mouthY + 2}`);
      break;
    case 'thinking':
      parts =
        eyes(r * 0.3, -r * 0.35, r * 0.5) +
        line(`M${left - r} ${browY + 1}L${left + r} ${browY + 1}`, face.brow) +
        line(`M${right - r} ${browY - 3}Q${right} ${browY - 8} ${right + r} ${browY - 3}`, face.brow) +
        line(`M${mid - w} ${mouthY + 3}Q${mid - 3} ${mouthY} ${mid} ${mouthY + 2}T${mid + w} ${mouthY + 1}`);
      extra = `<circle cx="22" cy="34" r="3" fill="#fff" stroke="${INK}" stroke-width="2"/><circle cx="15" cy="24" r="4.5" fill="#fff" stroke="${INK}" stroke-width="2"/><text x="6" y="17" font-family="system-ui, sans-serif" font-size="18" font-weight="900" fill="#fde047" stroke="${INK}" stroke-width="1.2">?</text>`;
      break;
    case 'worried':
      // Pontas de dentro das sobrancelhas para cima: preocupação (para baixo seria raiva).
      parts = eyes(0, 1, r * 0.5) + brows(3) + line(`M${mid - w} ${mouthY + 5}Q${mid} ${mouthY - 3} ${mid + w} ${mouthY + 5}`);
      extra = `<path d="M100 30C100 30 94 38 94 42A6 6 0 0 0 106 42C106 38 100 30 100 30Z" fill="#7dd3fc" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/>`;
      break;
    case 'shocked':
      parts =
        openEye(left, 0, 0, r * 0.3) +
        openEye(right, 0, 0, r * 0.3) +
        brows(0, 6) +
        `<ellipse cx="${mid}" cy="${mouthY + 3}" rx="5" ry="6.5" fill="${INK}"/>`;
      extra = `<path d="M10 10L13 30" stroke="#ef4444" stroke-width="5" stroke-linecap="round"/><circle cx="14.5" cy="38" r="3" fill="#ef4444"/><path d="M106 10L104 28" stroke="#ef4444" stroke-width="5" stroke-linecap="round"/><circle cx="103.4" cy="36" r="3" fill="#ef4444"/>`;
      break;
    case 'analyzing':
      parts = eyes(-r * 0.3, 0, r * 0.5) + brows(-1.5) + line(`M${mid - w + 2} ${mouthY + 2}Q${mid} ${mouthY + 4} ${mid + w - 1} ${mouthY + 1}`);
      extra = `<path d="M${right + 9} ${y + 9}L${right + 20} ${y + 22}" stroke="${INK}" stroke-width="6" stroke-linecap="round"/><path d="M${right + 9} ${y + 9}L${right + 20} ${y + 22}" stroke="#8a4b1f" stroke-width="3" stroke-linecap="round"/><circle cx="${right}" cy="${y}" r="${r + 6}" fill="#bae6fd" fill-opacity="0.35" stroke="${INK}" stroke-width="3.5"/>`;
      break;
    case 'sleeping':
      parts =
        line(`M${left - r} ${y}Q${left} ${y + r} ${left + r} ${y}`, INK, 4) +
        line(`M${right - r} ${y}Q${right} ${y + r} ${right + r} ${y}`, INK, 4) +
        brows(0, -2) +
        line(`M${mid - 5} ${mouthY + 2}Q${mid} ${mouthY + 5} ${mid + 5} ${mouthY + 2}`);
      extra = `<text x="92" y="30" font-family="system-ui, sans-serif" font-size="13" font-weight="800" fill="#93c5fd" stroke="${INK}" stroke-width="0.8">z</text><text x="100" y="16" font-family="system-ui, sans-serif" font-size="18" font-weight="800" fill="#93c5fd" stroke="${INK}" stroke-width="0.8">Z</text>`;
      break;
  }
  return `${parts}${face.mustache ?? ''}${face.glasses ?? ''}${extra}`;
}

/** Vovó Torre: uma torre lilás de óculos redondos e coque. */
function rook(mood: PocotoMood): string {
  const body = `
    <circle cx="60" cy="13" r="9" fill="#e7e5e4" stroke="${INK}" stroke-width="3.5"/>
    <path d="M53 14Q60 8 67 14" fill="none" stroke="#a8a29e" stroke-width="2.5" stroke-linecap="round"/>
    <path d="M18 113H102L96 99H24Z" fill="#8b5cf6" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
    <path d="M28 99L33 47H87L92 99Z" fill="#c4b5fd" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
    <path d="M80 52L84 95" stroke="#a78bfa" stroke-width="5" stroke-linecap="round"/>
    <path d="M23 47H97V21H85V31H72V21H48V31H35V21H23Z" fill="#ddd6fe" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>`;
  const face = frontFace(
    {
      eyes: [48, 72],
      eyeY: 64,
      eyeR: 6.5,
      browY: 52,
      mouthY: 82,
      brow: '#57534e',
      glasses: `<circle cx="48" cy="64" r="10.5" fill="none" stroke="#4c1d95" stroke-width="3"/><circle cx="72" cy="64" r="10.5" fill="none" stroke="#4c1d95" stroke-width="3"/><path d="M58.5 63Q60 60 61.5 63" fill="none" stroke="#4c1d95" stroke-width="3"/>`,
    },
    mood,
  );
  return body + face;
}

/** Mestre Bispo: um bispo azul de bigode, com a fenda da mitra. */
function bishop(mood: PocotoMood): string {
  const body = `
    <circle cx="60" cy="11" r="6.5" fill="#bae6fd" stroke="${INK}" stroke-width="3.5"/>
    <path d="M22 113H98L92 101H28Z" fill="#0369a1" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
    <path d="M60 18C85 31 91 64 80 92H40C29 64 35 31 60 18Z" fill="#7dd3fc" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
    <path d="M71 28L80 44" stroke="#0369a1" stroke-width="4.5" stroke-linecap="round"/>
    <rect x="34" y="90" width="52" height="11" rx="5" fill="#38bdf8" stroke="${INK}" stroke-width="4"/>`;
  const face = frontFace(
    {
      eyes: [50, 70],
      eyeY: 58,
      eyeR: 6,
      browY: 47,
      mouthY: 79,
      brow: '#0c4a6e',
      mustache: `<path d="M60 71C55 66 46 67 44 74C49 72 54 74 60 74C66 74 71 72 76 74C74 67 65 66 60 71Z" fill="#57534e" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/>`,
    },
    mood,
  );
  return body + face;
}

const LABELS: Record<CoachId, string> = { pocoto: 'Pocotó', 'vovo-torre': 'Vovó Torre', 'mestre-bispo': 'Mestre Bispo' };

const MOOD_WORDS: Record<PocotoMood, string> = {
  happy: 'sorrindo',
  celebrate: 'comemorando',
  neutral: 'atento',
  thinking: 'pensativo',
  worried: 'preocupado',
  shocked: 'assustado',
  analyzing: 'analisando',
  sleeping: 'dormindo',
};

/** O SVG de um coach numa expressão. */
export function coachSvg(coach: CoachId, mood: PocotoMood, options: { size?: number } = {}): string {
  if (coach === 'pocoto') return pocotoSvg(mood, options);
  const size = options.size ?? 120;
  const feminine = coach === 'vovo-torre';
  // Gerúndio não muda; os adjetivos vão para o feminino.
  const word = feminine && !MOOD_WORDS[mood].endsWith('ndo') ? MOOD_WORDS[mood].replace(/o$/, 'a') : MOOD_WORDS[mood];
  const title = `${LABELS[coach]} ${word}`;
  const art = coach === 'vovo-torre' ? rook(mood) : bishop(mood);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="${size}" height="${size}" role="img" aria-label="${title}"><title>${title}</title>${art}</svg>`;
}
