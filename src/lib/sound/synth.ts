/**
 * Os sons do IziChess, sintetizados na hora com a Web Audio (nenhum arquivo de
 * áudio, nada de licença). Madeira para as peças e xilofone de desenho
 * animado para acertos e erros, no clima do cartum dos anos 30.
 *
 * Sem imports: funciona com qualquer BaseAudioContext, inclusive o offline
 * (para gerar amostras fora da extensão).
 */
export type SoundKind =
  | 'move'
  | 'capture'
  | 'castle'
  | 'check'
  | 'promote'
  | 'correct'
  | 'wrong'
  | 'hint'
  | 'brilliant'
  | 'blunder';

export type MoveSoundKind = Extract<SoundKind, 'move' | 'capture' | 'castle' | 'check' | 'promote'>;

/** O som de um lance pelo SAN (inglês ou português): xeque ganha de captura, que ganha de roque e promoção. */
export function moveSoundKind(san: string): MoveSoundKind {
  if (/[+#]/.test(san)) return 'check';
  if (san.includes('x')) return 'capture';
  if (san.startsWith('O-O')) return 'castle';
  if (san.includes('=')) return 'promote';
  return 'move';
}

/** Quanto tempo cada som dura (segundos), para quem precisa esperar ou gravar. */
export const SOUND_LENGTH: Record<SoundKind, number> = {
  move: 0.15,
  capture: 0.18,
  castle: 0.25,
  check: 0.45,
  promote: 0.6,
  correct: 1.2,
  wrong: 0.7,
  hint: 0.6,
  brilliant: 1.1,
  blunder: 0.8,
};

// Notas (Hz).
const C4 = 261.63;
const E4 = 329.63;
const C5 = 523.25;
const E5 = 659.25;
const G5 = 783.99;
const A5 = 880;
const B5 = 987.77;
const C6 = 1046.5;
const D6 = 1174.66;
const E6 = 1318.51;
const G6 = 1567.98;
const A6 = 1760;
const C7 = 2093;

const noiseBuffers = new WeakMap<BaseAudioContext, AudioBuffer>();

function noise(ctx: BaseAudioContext): AudioBuffer {
  let buffer = noiseBuffers.get(ctx);
  if (!buffer) {
    buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 0.06), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    // Ruído fixo (sempre o mesmo estalo), sem Math.random.
    let seed = 7;
    for (let i = 0; i < data.length; i++) {
      seed = (seed * 16807) % 2147483647;
      data[i] = (seed / 2147483647) * 2 - 1;
    }
    noiseBuffers.set(ctx, buffer);
  }
  return buffer;
}

/** Envelope percussivo: sobe em `attack`, cai exponencialmente até `end`. */
function envelope(ctx: BaseAudioContext, t: number, peak: number, attack: number, end: number): GainNode {
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.linearRampToValueAtTime(peak, t + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + end);
  return gain;
}

/** Batida de madeira: estalo de ruído filtrado e um corpo curto que cai de tom. */
function knock(ctx: BaseAudioContext, out: AudioNode, t: number, pitch = 1, level = 0.6): void {
  const click = ctx.createBufferSource();
  click.buffer = noise(ctx);
  const band = ctx.createBiquadFilter();
  band.type = 'bandpass';
  band.frequency.value = 2400 * pitch;
  band.Q.value = 1.4;
  click.connect(band).connect(envelope(ctx, t, level * 0.8, 0.001, 0.03)).connect(out);
  click.start(t);
  click.stop(t + 0.06);

  const body = ctx.createOscillator();
  body.type = 'triangle';
  body.frequency.setValueAtTime(330 * pitch * 1.6, t);
  body.frequency.exponentialRampToValueAtTime(330 * pitch, t + 0.02);
  body.connect(envelope(ctx, t, level, 0.002, 0.09)).connect(out);
  body.start(t);
  body.stop(t + 0.12);
}

/** Nota de xilofone/marimba: a fundamental e dois parciais agudos que somem rápido. */
function mallet(ctx: BaseAudioContext, out: AudioNode, t: number, frequency: number, level = 0.3, decay = 0.6): void {
  const partials: Array<[ratio: number, gain: number, length: number]> = [
    [1, 1, decay],
    [3.99, 0.3, decay * 0.22],
    [9.1, 0.08, decay * 0.08],
  ];
  for (const [ratio, gain, length] of partials) {
    const osc = ctx.createOscillator();
    osc.frequency.value = frequency * ratio;
    osc.connect(envelope(ctx, t, level * gain, 0.003, length)).connect(out);
    osc.start(t);
    osc.stop(t + length + 0.02);
  }
}

/** Apito de êmbolo de desenho animado: um tom que desliza, com vibrato. */
function whistle(ctx: BaseAudioContext, out: AudioNode, t: number, from: number, to: number, length: number, level = 0.11): void {
  const osc = ctx.createOscillator();
  osc.frequency.setValueAtTime(from, t);
  osc.frequency.exponentialRampToValueAtTime(to, t + length);
  const vibrato = ctx.createOscillator();
  vibrato.frequency.value = 7;
  const depth = ctx.createGain();
  depth.gain.value = from * 0.025;
  vibrato.connect(depth).connect(osc.frequency);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.linearRampToValueAtTime(level, t + 0.03);
  gain.gain.setValueAtTime(level, t + length * 0.7);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
  osc.connect(gain).connect(out);
  for (const node of [osc, vibrato]) {
    node.start(t);
    node.stop(t + length + 0.02);
  }
}

/** Toca um som em `out`, começando em `t` (tempo do contexto). */
export function playKind(ctx: BaseAudioContext, out: AudioNode, kind: SoundKind, t: number): void {
  switch (kind) {
    case 'move':
      knock(ctx, out, t);
      break;
    case 'capture':
      knock(ctx, out, t, 0.8, 0.75);
      knock(ctx, out, t + 0.014, 1.35, 0.35);
      break;
    case 'castle':
      knock(ctx, out, t);
      knock(ctx, out, t + 0.1, 1.12, 0.55);
      break;
    case 'check':
      knock(ctx, out, t);
      mallet(ctx, out, t + 0.02, A5, 0.2, 0.4);
      break;
    case 'promote':
      knock(ctx, out, t);
      [G5, B5, D6].forEach((note, index) => mallet(ctx, out, t + 0.05 + index * 0.07, note, 0.18, 0.4));
      break;
    case 'correct':
      [C5, E5, G5].forEach((note, index) => mallet(ctx, out, t + index * 0.085, note, 0.26, 0.45));
      mallet(ctx, out, t + 0.255, C6, 0.3, 0.9);
      break;
    case 'wrong':
      mallet(ctx, out, t, E4, 0.3, 0.35);
      mallet(ctx, out, t + 0.16, C4, 0.32, 0.5);
      break;
    case 'hint':
      mallet(ctx, out, t, A5, 0.16, 0.4);
      mallet(ctx, out, t + 0.07, E6, 0.12, 0.45);
      break;
    case 'brilliant':
      [C6, D6, E6, G6, A6, C7].forEach((note, index) => mallet(ctx, out, t + index * 0.05, note, 0.22 - index * 0.018, 0.5));
      break;
    case 'blunder':
      whistle(ctx, out, t, 1100, 240, 0.65);
      break;
  }
}

/**
 * A saída: só o volume (de 0 a 1). Sem compressor: o do Chrome põe ganho
 * automático e deixa a primeira nota de cada som mais baixa que as outras.
 * Os sons já ficam abaixo de 0,7 de pico no volume máximo.
 */
export function createOutput(ctx: BaseAudioContext, volume: number): GainNode {
  const master = ctx.createGain();
  master.gain.value = volume;
  master.connect(ctx.destination);
  return master;
}
