#!/usr/bin/env node
/**
 * Abre a revisão de uma partida de exemplo num Chrome de testes, com a
 * extensão carregada, espera a análise terminar e imprime as classificações.
 * Também salva capturas de tela em .output/.
 *
 *   npm run validate                               Kasparov x Topalov
 *   npm run validate -- morphy-opera-1858          outra partida de exemplo
 *   npm run validate -- kasparov-topalov-1999 47   captura no meio-lance 47
 *
 * Pré-requisito: `npm run build`.
 */
import { existsSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import puppeteer from 'puppeteer';

const sample = process.argv[2] ?? 'kasparov-topalov-1999';
const screenshotPly = process.argv[3] ? Number(process.argv[3]) : undefined;
const root = resolve(import.meta.dirname, '..');
const extensionPath = resolve(root, '.output/chrome-mv3');

if (!existsSync(resolve(extensionPath, 'manifest.json'))) {
  console.error('Build não encontrado. Rode `npm run build` antes.');
  process.exit(1);
}

const browser = await puppeteer.launch({
  headless: true,
  pipe: true,
  enableExtensions: [extensionPath],
  defaultViewport: { width: 1440, height: 1000 },
});

try {
  const worker = await browser.waitForTarget(
    (target) => target.type() === 'service_worker' && target.url().endsWith('/background.js'),
    { timeout: 30_000 },
  );
  const extensionId = new URL(worker.url()).host;
  const page = await browser.newPage();
  page.on('pageerror', (error) => console.error('[erro na página]', error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') console.error('[console]', message.text());
  });

  const started = Date.now();
  await page.goto(`chrome-extension://${extensionId}/analysis.html?sample=${sample}#/review`);
  console.log(`IziChess · validação "${sample}"\n`);

  let report;
  let lastPhase = '';
  let quickDoneAt;
  for (;;) {
    report = await page.evaluate(() => window.__izichessReview);
    if (report && report.phase !== lastPhase) {
      const seconds = ((Date.now() - started) / 1000).toFixed(1);
      if (lastPhase === 'quick') quickDoneAt = seconds;
      console.log(`[${seconds}s] fase: ${report.phase}`);
      lastPhase = report.phase;
    }
    if (report?.phase === 'done' || report?.phase === 'error') break;
    await new Promise((resolveSleep) => setTimeout(resolveSleep, 500));
  }
  const totalSeconds = ((Date.now() - started) / 1000).toFixed(1);

  if (report.phase === 'error') {
    console.error(`Falhou: ${report.error}`);
    process.exitCode = 1;
  } else {
    console.log(`\nPassada rápida terminou em ${quickDoneAt}s; análise completa em ${totalSeconds}s.`);
    console.log(`Abertura: ${report.opening ?? '(fora do livro)'}`);
    console.log(`Precisão: brancas ${report.accuracy.w?.toFixed(1)} · pretas ${report.accuracy.b?.toFixed(1)}\n`);

    const counts = {};
    for (const move of report.moves) counts[move.classification] = (counts[move.classification] ?? 0) + 1;
    console.log('Contagem:', counts);
    console.log(
      `Lances aprofundados: ${report.moves.filter((move) => move.deep).length} de ${report.moves.length}\n`,
    );

    const notable = new Set(['brilliant', 'great', 'inaccuracy', 'mistake', 'blunder', 'miss']);
    for (const move of report.moves) {
      if (!notable.has(move.classification)) continue;
      const number = `${Math.ceil(move.ply / 2)}${move.ply % 2 ? '.' : '...'}`;
      console.log(
        `${number.padStart(5)} ${move.san.padEnd(7)} ${move.classification.padEnd(11)} perda ${move.loss.toFixed(1).padStart(5)} p.p.${move.deep ? '' : '  (só rápida)'}`,
      );
    }
  }

  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  writeFileSync(resolve(root, `.output/validate-${sample}-${stamp}.json`), JSON.stringify(report, null, 2));

  // Captura: posição inicial e, se pedido, um meio-lance específico.
  await page.screenshot({ path: resolve(root, `.output/review-${sample}.png`) });
  if (screenshotPly !== undefined) {
    for (let i = 0; i < screenshotPly; i++) await page.keyboard.press('ArrowRight');
    await new Promise((resolveSleep) => setTimeout(resolveSleep, 400));
    await page.screenshot({ path: resolve(root, `.output/review-${sample}-ply${screenshotPly}.png`) });
  }
  console.log('\nCapturas salvas em .output/');
} finally {
  await browser.close();
}
