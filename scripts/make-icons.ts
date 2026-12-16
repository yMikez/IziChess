/**
 * Gera os ícones da extensão (public/icon/*.png) a partir do SVG do
 * Pocotó, desenhando cada tamanho no Chrome. Rode de novo se o desenho mudar:
 *   npm run icons
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import puppeteer from 'puppeteer';
import { pocotoIconSvg } from '../src/lib/mascot/pocoto';

const SIZES = [16, 32, 48, 128];
const outDir = resolve(import.meta.dirname, '../public/icon');
mkdirSync(outDir, { recursive: true });

const browser = await puppeteer.launch({ headless: true });
try {
  const page = await browser.newPage();
  for (const size of SIZES) {
    await page.setViewport({ width: size, height: size, deviceScaleFactor: 1 });
    await page.setContent(
      `<!doctype html><body style="margin:0;background:transparent">${pocotoIconSvg(size)}</body>`,
    );
    const png = await page.screenshot({ omitBackground: true, clip: { x: 0, y: 0, width: size, height: size } });
    writeFileSync(resolve(outDir, `${size}.png`), png);
    console.log(`icon/${size}.png`);
  }
} finally {
  await browser.close();
}
