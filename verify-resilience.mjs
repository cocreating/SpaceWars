import { chromium } from '/Users/jasubal/.codex/skills/develop-web-game/node_modules/playwright/index.mjs';

const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
const page = await context.newPage();
const errors = [];
page.on('pageerror', error => errors.push(String(error)));
page.on('console', message => {
  if (message.type() === 'error' && !message.text().includes('ERR_FAILED')) errors.push(message.text());
});
const expect = (condition, message) => { if (!condition) throw new Error(message); };
const state = () => page.evaluate(() => JSON.parse(window.render_game_to_text()));

await page.route('**/api/**', route => route.abort('failed'));
await page.goto('http://localhost:5173', { waitUntil: 'networkidle' });

await page.click('#start-btn');
await page.check('input[name="run-mode"][value="campaign"]');
await page.click('#launch-run-btn');
expect(await page.locator('#save-btn').isVisible(), 'Guardar desaparece cuando SQLite no está disponible');

await page.click('#save-btn');
expect(await page.locator('#save-screen.visible').isVisible(), 'No se abre el guardado local sin SQLite');
await page.locator('.save-slot[data-slot="0"] .slot-action').click();
await page.waitForFunction(() => JSON.parse(window.render_game_to_text()).mode === 'playing');
expect((await state()).mode === 'playing', 'El guardado local no reanuda la partida');
expect(Boolean(await page.evaluate(() => window.__spacewarsSaves.load(0))), 'El progreso no queda en la copia local');

await page.evaluate(() => window.__spacewars.finishMission());
expect((await state()).mode === 'report', 'No aparece el informe del primer sector');
await page.click('#continue-report-btn');
await page.waitForTimeout(80);
expect((await state()).mode === 'checkpoint', 'Continuar no llega al checkpoint sin SQLite');
expect(await page.locator('#save-screen.visible').isVisible(), 'El checkpoint no ofrece Guardar sin SQLite');
await page.waitForTimeout(650);
await page.screenshot({ path: 'output/offline-checkpoint-save.png', fullPage: true });
await page.locator('.save-slot[data-slot="0"] .slot-action').click();
await page.waitForFunction(() => JSON.parse(window.render_game_to_text()).mode === 'playing');
expect((await state()).mode === 'playing' && (await state()).wave === 2, 'Guardar localmente no inicia el sector 2');

const queuedResult = await page.evaluate(() => window.__spacewarsSaves.submitRun({
  clientRunId: crypto.randomUUID(), mode: 'campaign', difficulty: 'pilot', score: 9876,
  sector: 2, kills: 12, bestCombo: 3.5, durationMs: 45000,
}));
expect(queuedResult.pending, 'El resultado offline no queda pendiente para el ranking');

await page.unroute('**/api/**');
await page.reload({ waitUntil: 'networkidle' });
expect(!(await page.locator('#continue-btn').evaluate(node => node.classList.contains('hidden'))), 'La partida local no se sincroniza al recuperar SQLite');
await page.click('#continue-btn');
await page.waitForTimeout(80);
expect((await state()).wave === 2, 'La partida sincronizada no restaura el sector correcto');
const ranking = await page.evaluate(() => window.__spacewarsSaves.leaderboard('campaign', 'pilot'));
expect(ranking.some(row => row.score === 9876), 'El resultado pendiente no llega al ranking al recuperar SQLite');

expect(errors.length === 0, `Errores de consola: ${errors.join(' | ')}`);
await browser.close();
console.log('Resilience verification passed: save button, offline local save, first checkpoint, ranking queue and SQLite recovery sync.');
