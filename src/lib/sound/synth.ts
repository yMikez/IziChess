/**
 * Os sons do IziChess, sintetizados na hora com a Web Audio (nenhum arquivo de
 * áudio, nada de licença). Estalos de madeira para as peças e cliques para
 * acertos e erros: nada de nota musical.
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
  move: 0.12,
  capture: 0.15,
  castle: 0.25,
  check: 0.2,
  promote: 0.2,
  correct: 0.25,
  wrong: 0.3,
  hint: 0.15,
  brilliant: 0.4,
  blunder: 0.35,
};

const noiseBuffers = new WeakMap<BaseAudioContext, AudioBuffer>();

function noise(ctx: BaseAudioContext): AudioBuffer {
  let buffer = noiseBuffers.get(ctx);
  if (!buffer) {
    buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 0.06), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    // Ruído fixo, sem Math.random: a variação entre batidas vem de vary().
    let state = 7;
    for (let i = 0; i < data.length; i++) {
      state = (state * 16807) % 2147483647;
      data[i] = (state / 2147483647) * 2 - 1;
    }
    noiseBuffers.set(ctx, buffer);
  }
  return buffer;
}

/** Variação pequena (e repetível) entre batidas, para o tabuleiro não soar como metralhadora. */
let variation = 12345;
function vary(amount: number): number {
  variation = (variation * 16807) % 2147483647;
  return 1 + ((variation / 2147483647) * 2 - 1) * amount;
}

/** Envelope percussivo: sobe em `attack`, cai exponencialmente até `end`. */
function envelope(ctx: BaseAudioContext, t: number, peak: number, attack: number, end: number): GainNode {
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.linearRampToValueAtTime(peak, t + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + end);
  return gain;
}

/** Um trecho do ruído, começando num ponto diferente a cada batida. */
function noiseSource(ctx: BaseAudioContext, t: number, length: number): AudioBufferSourceNode {
  const source = ctx.createBufferSource();
  source.buffer = noise(ctx);
  source.start(t, Math.abs(vary(1) - 1) * 0.03);
  source.stop(t + length + 0.005);
  return source;
}

/** Ruído curtíssimo passando por um filtro: um estalo. */
function burst(ctx: BaseAudioContext, out: AudioNode, t: number, type: BiquadFilterType, frequency: number, q: number, level: number, length: number): void {
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = frequency;
  filter.Q.value = q;
  noiseSource(ctx, t, length).connect(filter).connect(envelope(ctx, t, level, 0.0005, length)).connect(out);
}

/**
 * Faixas onde um bloco de madeira ressoa: frequências que não formam acorde e
 * filtros largos (Q baixo), para soar como madeira batendo e não como nota.
 * Cada faixa se apaga em milissegundos, as agudas antes.
 * [razão da frequência, ganho, Q, duração em s]
 */
const WOOD_MODES: Array<[ratio: number, gain: number, q: number, length: number]> = [
  [1, 1, 7, 0.08],
  [1.73, 0.6, 6, 0.04],
  [2.91, 0.35, 5, 0.025],
];

/** A madeira ressoando: ruído que se apaga rápido, passando por um filtro largo por faixa. */
function resonate(ctx: BaseAudioContext, out: AudioNode, t: number, base: number, level: number): void {
  const nyquist = ctx.sampleRate / 2;
  for (const [ratio, gain, q, length] of WOOD_MODES) {
    const frequency = base * ratio;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = frequency;
    filter.Q.value = q;
    // Um filtro deixa passar só a fatia (f/Q) do ruído: compensa para cada faixa ter o mesmo peso.
    const makeup = Math.sqrt(nyquist / (frequency / q)) * 0.35;
    noiseSource(ctx, t, length).connect(filter).connect(envelope(ctx, t, level * gain * makeup, 0.0007, length)).connect(out);
  }
}

/** O tabuleiro: um toque grave e curto, que dá peso à batida. */
function thump(ctx: BaseAudioContext, out: AudioNode, t: number, frequency: number, level: number, length = 0.07): void {
  const osc = ctx.createOscillator();
  osc.frequency.setValueAtTime(frequency, t);
  osc.frequency.exponentialRampToValueAtTime(frequency * 0.6, t + length * 0.5);
  osc.connect(envelope(ctx, t, level, 0.001, length)).connect(out);
  osc.start(t);
  osc.stop(t + length + 0.01);
}

/** Peça de madeira no tabuleiro: o estalo do contato, a madeira ressoando um instante e o peso do tabuleiro. */
function clack(ctx: BaseAudioContext, out: AudioNode, t: number, pitch = 1, level = 1): void {
  const p = pitch * vary(0.035);
  const l = level * vary(0.08);
  burst(ctx, out, t, 'bandpass', 3400 * p, 0.8, 0.3 * l, 0.004);
  resonate(ctx, out, t, 820 * p, 0.7 * l);
  thump(ctx, out, t, 210 * p, 0.09 * l, 0.04);
}

/** Clique pequeno e seco, de interruptor. */
function tick(ctx: BaseAudioContext, out: AudioNode, t: number, frequency: number, level: number): void {
  burst(ctx, out, t, 'bandpass', frequency, 2.5, level, 0.006);
  const osc = ctx.createOscillator();
  osc.frequency.value = frequency;
  osc.connect(envelope(ctx, t, level * 0.3, 0.0005, 0.025)).connect(out);
  osc.start(t);
  osc.stop(t + 0.03);
}

/** "Plop" de bolha: um tom que sobe muito rápido e some. */
function pop(ctx: BaseAudioContext, out: AudioNode, t: number, from: number, to: number, level: number): void {
  const osc = ctx.createOscillator();
  osc.frequency.setValueAtTime(from, t);
  osc.frequency.exponentialRampToValueAtTime(to, t + 0.022);
  osc.connect(envelope(ctx, t, level, 0.001, 0.06)).connect(out);
  osc.start(t);
  osc.stop(t + 0.07);
}

/** Toca um som em `out`, começando em `t` (tempo do contexto). Tudo estalo e clique, nada de nota. */
export function playKind(ctx: BaseAudioContext, out: AudioNode, kind: SoundKind, t: number): void {
  switch (kind) {
    case 'move':
      clack(ctx, out, t);
      break;
    case 'capture':
      // A peça batendo na outra: dois estalos colados, o segundo mais agudo, e um "tec" de contato.
      clack(ctx, out, t, 0.9, 1.15);
      clack(ctx, out, t + 0.016, 1.3, 0.55);
      burst(ctx, out, t + 0.016, 'highpass', 4200, 0.7, 0.25, 0.01);
      break;
    case 'castle':
      clack(ctx, out, t);
      clack(ctx, out, t + 0.12, 1.07, 0.85);
      break;
    case 'check':
      clack(ctx, out, t);
      tick(ctx, out, t + 0.055, 3600, 0.35);
      tick(ctx, out, t + 0.09, 4300, 0.25);
      break;
    case 'promote':
      clack(ctx, out, t);
      pop(ctx, out, t + 0.06, 600, 1500, 0.3);
      break;
    case 'correct':
      pop(ctx, out, t, 500, 1150, 0.35);
      pop(ctx, out, t + 0.085, 800, 1800, 0.35);
      tick(ctx, out, t + 0.085, 4000, 0.12);
      break;
    case 'wrong':
      // Dois "toc" graves, descendo: madeira oca.
      clack(ctx, out, t, 0.55, 0.9);
      clack(ctx, out, t + 0.13, 0.47, 0.9);
      break;
    case 'hint':
      tick(ctx, out, t, 3000, 0.6);
      tick(ctx, out, t + 0.05, 3900, 0.45);
      break;
    case 'brilliant': {
      // Faíscas: cliques cada vez mais agudos e mais juntos, fechando com um "plop".
      const sparks: Array<[at: number, frequency: number, level: number]> = [
        [0, 2600, 0.42],
        [0.055, 3100, 0.4],
        [0.1, 3600, 0.37],
        [0.14, 4100, 0.34],
        [0.175, 4600, 0.3],
        [0.205, 5200, 0.26],
      ];
      for (const [at, frequency, level] of sparks) tick(ctx, out, t + at, frequency, level);
      pop(ctx, out, t + 0.25, 900, 2100, 0.35);
      break;
    }
    case 'blunder':
      // Madeira rachando: uma pancada grave, o estalo da rachadura e os estalidos que sobram.
      clack(ctx, out, t, 0.6, 1.1);
      burst(ctx, out, t + 0.004, 'highpass', 2200, 0.7, 0.3, 0.012);
      thump(ctx, out, t, 120, 0.12, 0.09);
      for (const [at, frequency, level] of [
        [0.035, 1900, 0.3],
        [0.06, 1400, 0.24],
        [0.095, 2300, 0.2],
        [0.125, 1100, 0.16],
      ] satisfies Array<[number, number, number]>) {
        burst(ctx, out, t + at, 'bandpass', frequency, 1.5, level, 0.006);
      }
      break;
  }
}

/**
 * A saída: só o volume (de 0 a 1). Sem compressor: o do Chrome põe ganho
 * automático e deixa o primeiro estalo de cada som mais baixo que os outros.
 * Os sons ficam abaixo de 0,5 de pico no volume máximo.
 */
export function createOutput(ctx: BaseAudioContext, volume: number): GainNode {
  const master = ctx.createGain();
  master.gain.value = volume;
  master.connect(ctx.destination);
  return master;
}
