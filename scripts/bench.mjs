#!/usr/bin/env node
/**
 * Roda o laboratório do motor num Chrome de testes, com a extensão carregada,
 * e imprime os resultados. Mede a velocidade deste computador de verdade.
 *
 *   npm run bench            bateria completa (6 configurações, alguns minutos)
 *   npm run bench -- quick   só confere que os dois motores carregam e analisam
 *
 * Pré-requisito: `npm run build` (o script usa .output/chrome-mv3).
 */
import { existsSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import puppeteer from 'puppeteer';

const mode = process.argv[2] === 'quick' ? 'quick' : 'matrix';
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

  await page.goto(`chrome-extension://${extensionId}/analysis.html?bench=${mode}#/lab`);
  console.log(`IziChess · benchmark "${mode}" · extensão ${extensionId}\n`);

  let sawRunning = false;
  let lastLine = '';
  let report;

  for (;;) {
    report = await page.evaluate(() => window.__izichessBench);
    if (report?.status === 'running') sawRunning = true;
    if (report?.status === 'error') break;
    if (sawRunning && report?.status === 'done') break;

    if (report?.job) {
      const { index, count, label, done, total } = report.job;
      const line = `[${index + 1}/${count}] ${label} · posição ${done}/${total}`;
      if (line !== lastLine && done % 10 === 0) {
        console.log(line);
        lastLine = line;
      }
    }
    await new Promise((resolveSleep) => setTimeout(resolveSleep, 1000));
  }

  console.log('');
  console.log(
    `Sistema: ${report.system.cores} núcleos lógicos · crossOriginIsolated=${report.system.crossOriginIsolated}`,
  );
  if (report.error) {
    console.error(`\nFalhou: ${report.error}`);
    process.exitCode = 1;
  }

  console.table(
    report.results.map((result) => ({
      configuração: result.label + (result.isReference ? ' (ref.)' : ''),
      'carregar (s)': +(result.loadMs / 1000).toFixed(2),
      'partida (s)': +(result.totalMs / 1000).toFixed(1),
      'média/lance (ms)': Math.round(result.avgMs),
      'pior lance (ms)': Math.round(result.maxMs),
      'M nós/s': +(result.knps / 1000).toFixed(2),
      'mesmo lance': result.bestMoveAgreement === undefined ? '-' : `${Math.round(result.bestMoveAgreement * 100)}%`,
      'dif. média (p.p.)': result.meanWinDiff === undefined ? '-' : +result.meanWinDiff.toFixed(1),
    })),
  );

  const output = resolve(root, `.output/bench-${mode}-${new Date().toISOString().replace(/[:.]/g, '-')}.json`);
  writeFileSync(output, JSON.stringify(report, null, 2));
  console.log(`\nRelatório salvo em ${output}`);
} finally {
  await browser.close();
}
