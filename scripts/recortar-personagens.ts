/**
 * Recorta os personagens das artes originais (JPG com fundo branco) e grava
 * os .webp com fundo transparente em src/assets/personagens/.
 *
 *   npx jiti scripts/recortar-personagens.ts <pasta-dos-originais>
 *
 * Cada original é achado pelo código de 8 letras que o gerador de imagens põe
 * no fim do nome do arquivo (ex.: "..._f49bae83.jpg"). Para trocar uma pose,
 * mude o código no mapa abaixo e rode de novo.
 *
 * O recorte: tudo que é branco e encosta na borda vira transparente; buracos
 * fechados de branco puro (o vão entre o braço e o corpo) também. As luvas e
 * os olhos ficam, porque são cercados pelo contorno e não são branco puro.
 * Uma faixa de 3 px em volta do recorte ganha transparência gradual, para o
 * contorno não ficar serrilhado nem com halo branco.
 */
import { existsSync, mkdirSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import sharp, { type Sharp } from 'sharp';

const ROOT = resolve(import.meta.dirname, '..');
const OUT = join(ROOT, 'src/assets/personagens');

/** Personagens: lado maior de 720 px, recortados justos. */
const PERSONAGENS: Record<string, string> = {
  'pocoto/pocoto-neutro': 'f49bae83',
  'pocoto/pocoto-ola': '9df8197d',
  'pocoto/pocoto-brilhante': '6f0cf056',
  'pocoto/pocoto-melhor': '59ade23c',
  'pocoto/pocoto-livro': '9eef6ee1',
  'pocoto/pocoto-lance-unico': '86bb0022',
  'pocoto/pocoto-imprecisao': 'a5237304',
  'pocoto/pocoto-erro': '67e2ba70',
  'pocoto/pocoto-chance-perdida': '280fd18f',
  'pocoto/pocoto-erro-grave': 'a1a8c062',
  'pocoto/pocoto-analisando': '719b6bb7',
  'pocoto/pocoto-vitoria': '265de6f5',
  'pocoto/pocoto-derrota': '11a14cd1',
  'pocoto/pocoto-empate': '662a906e',
  'pocoto/pocoto-dica': 'd9f53f64',
  'pocoto/pocoto-acerto': '0b8b2509',
  'pocoto/pocoto-vazio': '44cdb9bf',
  'pocoto/pocoto-dormindo': '632d3453',
  'elenco/peao-ola': 'a3fd778a',
  'elenco/peao-pulando': 'c3729c33',
  'elenco/peao-confuso': 'c974f05b',
  'elenco/bispo-ola': 'cb7ca76b',
  'elenco/bispo-pulando': 'e45eb5a3',
  'elenco/bispo-confuso': '5927c509',
  'elenco/dama-ola': '0d3ceb55',
  'elenco/dama-pulando': 'd133431d',
  'elenco/dama-pensando': '5b7a1883',
  'elenco/rei-ola': '1b94d466',
  'elenco/rei-pulando': 'a538bce2',
  'elenco/rei-confuso': '33e2174b',
  // A torre ainda está cinza (a arte vai ser refeita); a confusa fica de fora.
  'elenco/torre-ola': '23823efc',
};

/**
 * Peças do tabuleiro: quadrado de 360 px, apoiadas na mesma linha de base.
 * As artes vieram cada uma numa escala; a altura aqui (fração da casa) põe
 * o rei mais alto e o peão mais baixo, como num jogo de verdade.
 */
const PECAS: Record<string, { code: string; height: number }> = {
  wK: { code: 'c477921e', height: 0.9 },
  wQ: { code: '360976a0', height: 0.86 },
  wB: { code: '839ace30', height: 0.8 },
  wN: { code: '5c5e126c', height: 0.78 },
  wR: { code: '5973d967', height: 0.72 },
  wP: { code: 'b203d4da', height: 0.64 },
  bK: { code: 'c52c24cb', height: 0.9 },
  bQ: { code: '3c73f660', height: 0.86 },
  bB: { code: '4b6ab5a4', height: 0.8 },
  bN: { code: 'd48c43a6', height: 0.78 },
  bR: { code: '92fcdfe8', height: 0.72 },
  bP: { code: 'd9bc6bb7', height: 0.64 },
};

/** O ícone (cabeça no círculo âmbar): mestre em 512 px; os tamanhos do manifest saem dele. */
const LOGO = '26fe1098';
const ICON_SIZES = [16, 32, 48, 128];

const MASTER = 720;
const PIECE = 360;
const BAND = 3;

function findOriginal(dir: string, code: string): string {
  const match = readdirSync(dir).find((name) => new RegExp(`_${code}\\.(jpe?g|png)$`, 'i').test(name));
  if (!match) throw new Error(`Original ${code} não encontrado em ${dir}`);
  return join(dir, match);
}

/**
 * O buraco branco tem algo preso dentro dele? O branco do olho tem a pupila;
 * o vão entre o braço e o corpo não tem nada. Inunda, dentro da caixa do
 * buraco, tudo que não é buraco a partir da borda da caixa: o que sobrar é ilha.
 */
function hasIsland(label: Int32Array, id: number, width: number, x0: number, y0: number, x1: number, y1: number): boolean {
  const w = x1 - x0 + 1;
  const h = y1 - y0 + 1;
  const seen = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  let head = 0;
  let tail = 0;
  const outside = (lx: number, ly: number) => label[(y0 + ly) * width + x0 + lx] !== id;
  const visit = (lx: number, ly: number) => {
    const q = ly * w + lx;
    if (!seen[q] && outside(lx, ly)) {
      seen[q] = 1;
      queue[tail++] = q;
    }
  };
  for (let lx = 0; lx < w; lx++) {
    visit(lx, 0);
    visit(lx, h - 1);
  }
  for (let ly = 0; ly < h; ly++) {
    visit(0, ly);
    visit(w - 1, ly);
  }
  while (head < tail) {
    const q = queue[head++]!;
    const lx = q % w;
    const ly = (q - lx) / w;
    if (lx > 0) visit(lx - 1, ly);
    if (lx < w - 1) visit(lx + 1, ly);
    if (ly > 0) visit(lx, ly - 1);
    if (ly < h - 1) visit(lx, ly + 1);
  }
  let island = 0;
  for (let ly = 0; ly < h; ly++) {
    for (let lx = 0; lx < w; lx++) {
      if (!seen[ly * w + lx] && outside(lx, ly)) island++;
    }
  }
  return island > 40;
}

/** RGBA com o fundo branco transparente. */
async function cutOut(file: string): Promise<{ data: Buffer; width: number; height: number }> {
  const { data: rgb, info } = await sharp(file).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width, height } = info;
  const total = width * height;
  const min = new Uint8Array(total);
  const spread = new Uint8Array(total);
  for (let p = 0, i = 0; p < total; p++, i += 3) {
    const r = rgb[i]!, g = rgb[i + 1]!, b = rgb[i + 2]!;
    const lo = Math.min(r, g, b);
    min[p] = lo;
    spread[p] = Math.max(r, g, b) - lo;
  }
  const whiteish = (p: number) => min[p]! >= 238 && spread[p]! <= 14;

  // 1. Fundo que encosta na borda.
  const bg = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;
  const push = (p: number) => {
    if (!bg[p] && whiteish(p)) {
      bg[p] = 1;
      queue[tail++] = p;
    }
  };
  for (let x = 0; x < width; x++) {
    push(x);
    push((height - 1) * width + x);
  }
  for (let y = 0; y < height; y++) {
    push(y * width);
    push(y * width + width - 1);
  }
  const flood = (visit: (p: number) => void) => {
    while (head < tail) {
      const p = queue[head++]!;
      const x = p % width;
      if (x > 0) visit(p - 1);
      if (x < width - 1) visit(p + 1);
      if (p >= width) visit(p - width);
      if (p < total - width) visit(p + width);
    }
  };
  flood(push);

  // 2. Buracos fechados: só os grandes e de branco puro.
  const label = new Int32Array(total);
  let holes = 0;
  for (let start = 0; start < total; start++) {
    if (bg[start] || label[start] || !whiteish(start)) continue;
    const id = ++holes + 1;
    head = tail = 0;
    label[start] = id;
    queue[tail++] = start;
    let area = 0;
    let pure = 0;
    flood((p) => {
      if (!bg[p] && !label[p] && whiteish(p)) {
        label[p] = id;
        queue[tail++] = p;
      }
    });
    let x0 = width, y0 = height, x1 = 0, y1 = 0;
    for (let k = 0; k < tail; k++) {
      const p = queue[k]!;
      area++;
      if (min[p]! >= 253) pure++;
      const x = p % width;
      const y = (p - x) / width;
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
      y0 = Math.min(y0, y);
      y1 = Math.max(y1, y);
    }
    if (area >= total * 0.0006 && pure / area >= 0.9 && !hasIsland(label, id, width, x0, y0, x1, y1)) {
      for (let k = 0; k < tail; k++) bg[queue[k]!] = 1;
    }
  }

  // 3. Distância (em px, até BAND) até o fundo, para a faixa de borda.
  const near = new Uint8Array(total);
  for (let p = 0; p < total; p++) {
    if (bg[p]) continue;
    const x = p % width;
    const y = (p - x) / width;
    search: for (let d = 1; d <= BAND; d++) {
      for (let dy = -d; dy <= d; dy++) {
        for (let dx = -d; dx <= d; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== d) continue;
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
          if (bg[ny * width + nx]) {
            near[p] = d;
            break search;
          }
        }
      }
    }
  }

  // 4. Cor para alfa em relação ao branco, só na faixa de borda.
  const out = Buffer.alloc(total * 4);
  for (let p = 0, i = 0, o = 0; p < total; p++, i += 3, o += 4) {
    if (bg[p]) continue;
    let r = rgb[i]!, g = rgb[i + 1]!, b = rgb[i + 2]!;
    let alpha = 255;
    if (near[p]) {
      const a = (255 - Math.min(r, g, b)) / 255;
      if (a <= 0.02) continue;
      r = Math.round((r - 255 * (1 - a)) / a);
      g = Math.round((g - 255 * (1 - a)) / a);
      b = Math.round((b - 255 * (1 - a)) / a);
      alpha = Math.round(a * 255);
    }
    out[o] = r;
    out[o + 1] = g;
    out[o + 2] = b;
    out[o + 3] = alpha;
  }
  return { data: out, width, height };
}

async function trimmed(file: string) {
  const { data, width, height } = await cutOut(file);
  return sharp(data, { raw: { width, height, channels: 4 } })
    .trim({ threshold: 1 })
    .png()
    .toBuffer({ resolveWithObject: true });
}

const save = async (image: Sharp, path: string) => {
  mkdirSync(dirname(path), { recursive: true });
  await image.webp({ quality: 88, alphaQuality: 100, effort: 6 }).toFile(path);
};

async function main() {
  const dir = process.argv[2];
  if (!dir || !existsSync(dir)) throw new Error('Uso: npx jiti scripts/recortar-personagens.ts <pasta-dos-originais>');
  const only = process.argv[3];

  for (const [name, code] of Object.entries(PERSONAGENS)) {
    if (only && !name.includes(only)) continue;
    const { data } = await trimmed(findOriginal(dir, code));
    await save(sharp(data).resize(MASTER, MASTER, { fit: 'inside', withoutEnlargement: true }), join(OUT, `${name}.webp`));
    console.log('ok', name);
  }

  for (const [name, { code, height }] of Object.entries(PECAS)) {
    if (only && !`pecas/${name}`.includes(only)) continue;
    const { data, info } = await trimmed(findOriginal(dir, code));
    const scale = Math.min((PIECE * height) / info.height, (PIECE * 0.92) / info.width);
    const w = Math.round(info.width * scale);
    const h = Math.round(info.height * scale);
    const piece = await sharp(data).resize(w, h).png().toBuffer();
    const canvas = sharp({ create: { width: PIECE, height: PIECE, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } });
    const bottom = Math.round(PIECE * 0.05);
    await save(
      canvas.composite([{ input: piece, left: Math.round((PIECE - w) / 2), top: PIECE - bottom - h }]),
      join(OUT, `pecas/${name}.webp`),
    );
    console.log('ok', `pecas/${name}`);
  }

  if (!only || 'logo'.includes(only)) {
    const { data } = await trimmed(findOriginal(dir, LOGO));
    const square = await sharp(data)
      .resize(512, 512, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .png()
      .toBuffer();
    mkdirSync(join(OUT, 'logo'), { recursive: true });
    await sharp(square).toFile(join(OUT, 'logo/logo-icone-512.png'));
    await save(sharp(square).resize(360, 360), join(OUT, 'logo/logo-icone.webp'));
    for (const size of ICON_SIZES) {
      await sharp(square).resize(size, size, { kernel: 'lanczos3' }).png().toFile(join(ROOT, `public/icon/${size}.png`));
    }
    console.log('ok', 'logo');
  }
}

await main();
