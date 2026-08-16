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
await page.evaluate(() => localStorage.removeItem('spacewars-save-slots-v1'));
await page.reload({ waitUntil: 'networkidle' });
expect(await page.locator('#continue-btn').evaluate(node => node.classList.contains('hidden')), 'Continuar no debe aparecer sin partidas');
expect(await page.locator('#saves-btn b').textContent() === '00', 'El contador inicial debe estar vacío');

await page.click('#saves-btn');
await page.waitForTimeout(650);
expect(await page.locator('#save-screen.visible').isVisible(), 'No se abre el acceso a partidas guardadas');
expect(await page.locator('.save-slot.empty').count() === 3, 'Deben existir tres ranuras vacías');
await page.screenshot({ path: 'output/saves-empty.png', fullPage: true });
await page.click('#close-saves-btn');

await page.click('#start-btn');
await page.click('#launch-run-btn');
await page.waitForTimeout(100);
await page.evaluate(() => {
  const g = window.__spacewars;
  g.wave = 4; g.waveTarget = g.getWaveTarget(); g.score = 4321; g.kills = 18;
  g.player.maxHealth = 130; g.player.health = 91; g.player.energy = 67;
  g.player.projectiles = 3; g.player.damage = 27; g.player.drone = true; g.player.upgrades = ['hull', 'twin', 'drone']; g.ensureDrone();
  g.updateHud();
});
await page.click('#save-btn');
await page.waitForTimeout(650);
expect((await state()).mode === 'paused', 'Abrir guardado debe pausar la acción');
expect(await page.locator('.save-slot').count() === 3, 'El selector de guardado debe mostrar tres ranuras');
await page.screenshot({ path: 'output/saves-write.png', fullPage: true });
await page.locator('.save-slot[data-slot="0"] .slot-action').click();
await page.waitForTimeout(80);
let current = await state();
expect(current.mode === 'playing' && current.activeSaveSlot === 0, 'Guardar no reanuda o no activa la ranura');

let stored = await page.evaluate(() => window.__spacewarsSaves.load(0));
expect(stored.data.wave === 4 && stored.data.score === 4321 && stored.data.player.projectiles === 3 && stored.data.player.drone, 'La ranura no conserva el progreso completo o el dron');

await page.keyboard.press('p');
await page.click('#pause-load-btn');
expect(await page.locator('#save-screen.visible').isVisible(), 'La pausa no ofrece cargar una partida');
await page.click('#close-saves-btn');
expect(await page.locator('#pause-screen.visible').isVisible(), 'Cancelar carga no regresa a la pausa');
await page.click('#pause-load-btn');
await page.locator('.save-slot[data-slot="0"] .slot-action').click();
await page.waitForTimeout(80);
expect((await state()).mode === 'playing', 'Cargar desde pausa no reanuda la partida elegida');

await page.evaluate(() => window.__spacewars.beginNextWave());
await page.waitForTimeout(50);
expect((await state()).mode === 'checkpoint', 'El final de misión no abre un checkpoint de guardado');
expect(await page.locator('#save-screen.visible').isVisible(), 'Las ranuras no aparecen al terminar la misión');
expect((await page.locator('#save-screen-title').textContent()).includes('MISIÓN COMPLETADA'), 'El checkpoint no comunica la misión completada');
await page.screenshot({ path: 'output/mission-save.png', fullPage: true });
await page.locator('.save-slot[data-slot="0"] .slot-action').click();
await page.waitForTimeout(50);
expect((await state()).mode === 'playing', 'Guardar en el checkpoint no inicia el sector siguiente');
stored = await page.evaluate(() => window.__spacewarsSaves.load(0));
expect(stored.data.wave === 5, 'El salto de sector no activa el autoguardado');

await page.reload({ waitUntil: 'networkidle' });
expect(!(await page.locator('#continue-btn').evaluate(node => node.classList.contains('hidden'))), 'Continuar debe aparecer tras recargar la página');
expect(await page.locator('#saves-btn b').textContent() === '01', 'El menú debe indicar una partida guardada');
await page.click('#start-btn');
await page.click('#new-run-load-btn');
expect(await page.locator('#save-screen.visible').isVisible(), 'La configuración inicial no ofrece cargar partida');
await page.click('#close-saves-btn');
expect(await page.locator('#new-run-screen.visible').isVisible(), 'Cancelar carga no regresa a la configuración inicial');
await page.click('#new-run-screen [data-back-menu]');
await page.click('#saves-btn');
await page.waitForTimeout(650);
expect((await page.locator('.save-slot[data-slot="0"] h3').textContent()).includes('05'), 'La lista no muestra el sector autoguardado');
await page.screenshot({ path: 'output/saves-access.png', fullPage: true });
await page.click('#close-saves-btn');
await page.click('#continue-btn');
await page.waitForTimeout(80);
current = await state();
expect(current.wave === 5 && current.score === 4321, 'Continuar no restaura sector y puntuación');
expect(current.player.maxHealth === 130 && current.player.health > 90 && current.player.cannons === 3, 'Continuar no restaura la nave mejorada');
expect(current.player.drone && current.drone, 'Continuar no restaura el dron centinela');

await page.reload({ waitUntil: 'networkidle' });
await page.click('#saves-btn');
await page.waitForTimeout(80);
await page.locator('.save-slot[data-slot="0"] .slot-delete').click();
await page.waitForTimeout(50);
expect(await page.locator('.save-slot.empty').count() === 3, 'Eliminar no vacía la ranura');
await page.click('#close-saves-btn');
expect(await page.locator('#continue-btn').evaluate(node => node.classList.contains('hidden')), 'Continuar debe desaparecer al borrar todas las partidas');

fs.writeFileSync('output/save-verification.json', JSON.stringify({ ok: true, restoredSector: 5, errors }, null, 2));
expect(errors.length === 0, `Errores de consola: ${errors.join(' | ')}`);
await browser.close();
console.log('Save verification passed: slots, load from setup/pause, mission checkpoint, autosave, reload, restore and delete.');
