import { chromium } from '/Users/jasubal/.codex/skills/develop-web-game/node_modules/playwright/index.mjs';
import fs from 'node:fs';

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', error => errors.push(String(error)));
page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
const expect = (condition, message) => { if (!condition) throw new Error(message); };
const state = () => page.evaluate(() => JSON.parse(window.render_game_to_text()));

await page.goto('http://localhost:5173', { waitUntil: 'networkidle' });
await page.evaluate(() => localStorage.removeItem('spacewars-settings-v1'));
await page.reload({ waitUntil: 'networkidle' });

await page.click('#options-btn');
await page.waitForTimeout(650);
expect(await page.locator('#options-screen.visible').isVisible(), 'Opciones no abre desde el menú');
await page.screenshot({ path: 'output/options.png', fullPage: true });
await page.fill('#setting-volume', '0.35');
await page.fill('#setting-shake', '0.2');
await page.check('#setting-autofire');
await page.selectOption('#setting-hud', 'minimal');
await page.click('#close-options-btn');
await page.reload({ waitUntil: 'networkidle' });
await page.click('#options-btn');
expect(await page.inputValue('#setting-volume') === '0.35', 'Volumen no persiste');
expect(await page.inputValue('#setting-shake') === '0.2', 'Vibración no persiste');
expect(await page.isChecked('#setting-autofire'), 'Disparo automático no persiste');
expect(await page.inputValue('#setting-hud') === 'minimal', 'HUD no persiste');
await page.selectOption('#setting-hud', 'full');
await page.uncheck('#setting-autofire');
await page.click('#close-options-btn');

await page.click('#leaderboard-btn');
expect(await page.locator('#leaderboard-screen.visible').isVisible(), 'Ranking no abre desde el centro de mando');
expect(await page.locator('.leaderboard-table').isVisible(), 'Ranking no muestra su tabla');
await page.fill('#pilot-name', 'NOVA QA');
await page.click('#save-pilot-name');
await page.waitForTimeout(100);
expect(await page.inputValue('#pilot-name') === 'NOVA QA', 'El identificador del piloto no se actualiza');
await page.screenshot({ path: 'output/ranking.png', fullPage: true });
await page.click('#leaderboard-screen [data-back-menu]');

await page.click('#start-btn');
await page.check('input[name="run-mode"][value="bossrush"]');
await page.check('input[name="difficulty"][value="ace"]');
await page.screenshot({ path: 'output/run-config-bossrush.png', fullPage: true });
await page.click('#launch-run-btn');
let current = await state();
expect(current.runMode === 'bossrush' && current.difficulty === 'ace', 'Modo y dificultad no llegan al juego');
expect(current.waveTarget === 0, 'Boss Rush sigue generando una formación normal');
await page.waitForTimeout(1000);
current = await state();
expect(current.bossSpawned && current.boss, 'Boss Rush no abre con un comandante');

await page.keyboard.press('p');
expect((await state()).mode === 'paused' && await page.locator('#pause-screen.visible').isVisible(), 'Pausa completa no funciona');
await page.waitForTimeout(650);
await page.screenshot({ path: 'output/pause-menu.png', fullPage: true });
await page.click('#abandon-btn');
expect(await page.locator('#confirm-screen.visible').isVisible(), 'Abandonar no solicita confirmación');
await page.click('#cancel-abandon-btn');
expect(await page.locator('#pause-screen.visible').isVisible(), 'Cancelar abandono no vuelve a pausa');
await page.click('#abandon-btn');
await page.click('#confirm-abandon-btn');
expect((await state()).mode === 'menu' && await page.locator('#start-screen.visible').isVisible(), 'Confirmar abandono no vuelve al menú');

// Si SQLite/API falla justo después del primer informe, Continuar debe avanzar igualmente.
await page.click('#start-btn');
await page.check('input[name="run-mode"][value="campaign"]');
await page.check('input[name="difficulty"][value="pilot"]');
await page.click('#launch-run-btn');
await page.evaluate(() => {
  const game = window.__spacewars;
  game.wave = 1;
  game.finishMission();
  const saves = window.__spacewarsSaves;
  saves.__readyBeforeFailureTest = saves.ready;
  saves.ready = Promise.reject(new Error('Fallo SQLite simulado'));
});
expect((await state()).mode === 'report', 'No se abrió el primer informe de misión');
await page.click('#continue-report-btn');
await page.waitForTimeout(100);
current = await state();
expect(current.mode === 'playing' && current.wave === 2, 'Continuar queda bloqueado si SQLite no está disponible');
expect(await page.locator('#report-screen.visible').count() === 0, 'El primer informe permanece visible tras Continuar');
await page.evaluate(() => {
  const saves = window.__spacewarsSaves;
  saves.ready = saves.__readyBeforeFailureTest;
  delete saves.__readyBeforeFailureTest;
});

const unexpectedErrors = errors.filter(error => !error.includes('Fallo SQLite simulado'));
fs.writeFileSync('output/menu-verification.json', JSON.stringify({ ok: true, errors: unexpectedErrors }, null, 2));
expect(unexpectedErrors.length === 0, `Errores de consola: ${unexpectedErrors.join(' | ')}`);
await browser.close();
console.log('Menu verification passed: persistent options, ranking, HUD, run setup, Ace Boss Rush, pause, abandon confirmation and first-report fallback.');
