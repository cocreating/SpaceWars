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
await page.screenshot({ path: 'output/menu.png', fullPage: true });
expect((await state()).mode === 'menu', 'El juego debe abrir en menú');

await page.click('#hangar-btn');
await page.waitForTimeout(650);
expect(await page.locator('#hangar-screen.visible').isVisible(), 'El hangar no se abre desde el centro de mando');
await page.screenshot({ path: 'output/hangar.png', fullPage: true });
await page.click('#hangar-screen [data-back-menu]');
await page.click('#start-btn');
await page.waitForTimeout(650);
expect(await page.locator('#new-run-screen.visible').isVisible(), 'Nueva incursión no abre la selección de modo y dificultad');
expect(await page.locator('input[name="run-mode"]').count() === 3 && await page.locator('input[name="difficulty"]').count() === 3, 'Faltan modos o dificultades');
await page.screenshot({ path: 'output/new-run.png', fullPage: true });
await page.click('#new-run-screen [data-back-menu]');

await page.keyboard.press('Space');
await page.waitForTimeout(650);
let current = await state();
expect(current.mode === 'playing' && current.player.health === 100, 'Inicio de partida incorrecto');
expect(current.playerBullets === 0, 'Space inicia disparando accidentalmente');
expect(current.waveTarget === 5, 'La primera oleada debe contener cinco enemigos');
expect(current.player.cannons === 2, 'La nave debe comenzar con doble cañón');
const hudLayout = await page.evaluate(() => {
  const pause = document.querySelector('#pause-btn').getBoundingClientRect();
  const score = document.querySelector('.score-stat').getBoundingClientRect();
  return { separated: pause.right + 12 <= score.left, pause: { left: pause.left, right: pause.right }, score: { left: score.left, right: score.right } };
});
expect(hudLayout.separated, `Pausa y puntuación se solapan: ${JSON.stringify(hudLayout)}`);
expect(current.settings.autoFire === false, 'El disparo automático debe comenzar desactivado');
await page.keyboard.press('r');
expect((await state()).settings.autoFire === true, 'R no activa el disparo automático');
await page.keyboard.press('r');
expect((await state()).settings.autoFire === false, 'R no desactiva el disparo automático');
const initialSalvo = await page.evaluate(() => {
  const g = window.__spacewars;
  g.spawnTimer = 999; g.enemies.length = 0; g.bullets.length = 0; g.waveBanner = 0;
  g.player.x = 640; g.player.y = 468; g.player.angle = -Math.PI / 2; g.player.bank = 0; g.player.damage = 18; g.player.fireTimer = 0;
  g.fire();
  return { fireRate: g.player.fireRate, bullets: g.bullets.map(bullet => ({ x: bullet.x, y: bullet.y, vx: bullet.vx, vy: bullet.vy, color: bullet.color, powerLevel: bullet.powerLevel, beamLength: bullet.beamLength })) };
});
expect(initialSalvo.bullets.length === 2, 'La salva inicial no genera dos proyectiles');
expect(initialSalvo.fireRate >= 0.23, 'La cadencia del láser sigue siendo demasiado alta');
expect(initialSalvo.bullets.every(bullet => bullet.beamLength >= 70), 'El haz del láser no tiene la longitud ampliada');
expect(Math.abs(initialSalvo.bullets[0].x - 619.5) < 0.2 && Math.abs(initialSalvo.bullets[1].x - 660.5) < 0.2, 'Los disparos no nacen en las bocas de los cañones laterales');
expect(initialSalvo.bullets.every(bullet => Math.abs(bullet.y - 450.2) < 0.2), 'La posición longitudinal del disparo no coincide con los cañones');
expect(initialSalvo.bullets.every(bullet => Math.abs(bullet.vx / bullet.vy) < 0.035), 'La doble salva sigue teniendo demasiada inclinación');
expect(initialSalvo.bullets[0].vx > 0 && initialSalvo.bullets[1].vx < 0, 'Los haces se abren en vez de converger suavemente');
expect(initialSalvo.bullets.every(bullet => bullet.color === '#ff3b56' && bullet.powerLevel === 1), 'El disparo inicial no usa el láser rojizo');
await page.waitForTimeout(45);
await page.screenshot({ path: 'output/player-laser-red.png', fullPage: true });
const upgradedLaser = await page.evaluate(() => {
  const g = window.__spacewars;
  g.bullets.length = 0; g.player.damage = 18 * 1.3; g.player.fireTimer = 0; g.fire();
  return { color: g.bullets[0].color, powerLevel: g.bullets[0].powerLevel };
});
expect(upgradedLaser.color !== '#ff3b56' && upgradedLaser.powerLevel === 2, 'Aumentar la fuerza no cambia el tono del láser');
await page.waitForTimeout(45);
await page.screenshot({ path: 'output/player-laser-level2.png', fullPage: true });
await page.evaluate(() => { const g = window.__spacewars; g.bullets.length = 0; g.player.damage = 18; });

const startY = current.player.y;
await page.keyboard.down('w');
await page.waitForTimeout(500);
await page.screenshot({ path: 'output/thrust.png', fullPage: true });
await page.keyboard.up('w');
await page.waitForTimeout(30);
current = await state();
expect(current.player.y < startY - 8 && current.player.thrusting === false, 'W no acelera en la dirección del morro');
expect(Math.hypot(current.player.vx, current.player.vy) > 100, 'La aceleración inicial sigue siendo demasiado débil');

const startAngle = current.player.angle;
await page.keyboard.down('ArrowRight');
await page.waitForTimeout(220);
await page.keyboard.up('ArrowRight');
current = await state();
expect(current.player.angle > startAngle + 0.25, 'D/flecha derecha no gira la nave');

const speedBeforeBrake = Math.hypot(current.player.vx, current.player.vy);
await page.keyboard.down('x');
await page.waitForTimeout(130);
await page.keyboard.up('x');
await page.waitForTimeout(30);
current = await state();
expect(Math.hypot(current.player.vx, current.player.vy) < speedBeforeBrake * 0.55 && current.player.braking === false, 'X no frena la nave');

await page.evaluate(() => { const g = window.__spacewars; g.player.energy = 100; g.player.health = 100; g.spawnTimer = 999; g.enemies.length = 0; });
await page.keyboard.down('s');
await page.waitForTimeout(800);
current = await state();
expect(current.player.shieldActive && current.player.energy > 90 && current.player.energy < 100, 'El escudo inicial no tiene la duración ampliada esperada');
await page.evaluate(() => { const g = window.__spacewars; g.damagePlayer(20, g.player.x - 20, g.player.y); });
current = await state();
expect(current.player.health > 95, 'El escudo no reduce suficientemente el daño');
await page.screenshot({ path: 'output/shield.png', fullPage: true });
await page.keyboard.up('s');

await page.evaluate(() => {
  const g = window.__spacewars;
  g.spawned = g.waveTarget;
  g.enemies.length = 0;
  g.spawnEnemy();
  g.spawned = g.waveTarget;
  const e = g.enemies[0];
  e.x = g.player.x + 150; e.y = g.player.y; e.vx = 0; e.vy = 0; e.speed = 0; e.hp = 25;
});
current = await state();
expect(current.enemies[0]?.intent, 'El enemigo no expone ninguna intención táctica');
await page.mouse.move(current.player.x + 150, current.player.y);
await page.mouse.down();
await page.waitForTimeout(420);
await page.mouse.up();
current = await state();
expect(current.kills >= 1 && current.score > 0, 'Disparar y destruir no actualiza bajas/puntos');

await page.keyboard.press('q');
await page.waitForTimeout(50);
current = await state();
expect(current.player.dashCooldown > 0 && current.player.invulnerable > 0, 'El impulso no activa recarga/invulnerabilidad');

await page.evaluate(() => {
  const g = window.__spacewars;
  g.enemies.length = 0;
  for (let i = 0; i < 3; i++) {
    g.spawnEnemy();
    const e = g.enemies[g.enemies.length - 1];
    e.x = g.player.x + 55 + i * 22; e.y = g.player.y + i * 12; e.hp = 30; e.speed = 0;
  }
  g.enemyBullets.push({ x: 10, y: 10, px: 10, py: 10, vx: 0, vy: 0, radius: 5, damage: 5, life: 5 });
  g.player.energy = 100;
});
await page.keyboard.press('e');
await page.waitForTimeout(70);
current = await state();
expect(current.player.energy < 95 && current.enemyBullets === 0, 'Nova no consume energía o no limpia proyectiles');
expect(current.enemies.length === 0, 'Nova no destruye objetivos cercanos');

const coverSystems = await page.evaluate(() => {
  const g = window.__spacewars;
  g.wave = 3; g.createAsteroidField();
  const asteroid = g.asteroids[0];
  g.player.x = 110; g.player.y = 610; g.player.vx = 0; g.player.vy = 0; g.player.health = 100; g.player.invulnerable = 0;
  g.enemyBullets = [{ x: asteroid.x - asteroid.radius - 45, y: asteroid.y, px: 0, py: 0, vx: 620, vy: 0, radius: 5, damage: 20, life: 2 }];
  g.updateProjectiles(0.2);
  const blockedLaser = g.enemyBullets.length === 0;

  g.enemies.length = 0; g.spawnEnemy();
  const enemy = g.enemies[0]; enemy.x = asteroid.x - asteroid.radius - enemy.radius + 2; enemy.y = asteroid.y; enemy.vx = 180; enemy.vy = 0;
  g.updateAsteroids(0);
  const enemyBounced = enemy.vx < 0 && Math.hypot(enemy.x - asteroid.x, enemy.y - asteroid.y) >= enemy.radius + asteroid.radius;

  g.player.x = asteroid.x; g.player.y = asteroid.y + asteroid.radius + g.player.radius - 2; g.player.vx = 0; g.player.vy = -180; g.player.invulnerable = 0;
  g.updateAsteroids(0);
  const playerCollided = g.player.health < 100 && g.player.vy > 0;

  g.player.drone = true; g.player.upgrades.push('drone'); g.ensureDrone();
  g.drone.x = g.player.x + 45; g.drone.y = g.player.y; g.drone.cooldown = 0;
  const threat = { x: g.player.x + 80, y: g.player.y, px: 0, py: 0, vx: -100, vy: 0, radius: 5, damage: 10, life: 2 };
  g.enemyBullets = [threat]; g.updateDrone(0.016);
  const intercepted = threat.life === 0 && Boolean(g.drone.beam);
  g.enemyBullets.length = 0; g.bullets.length = 0; g.drone.cooldown = 0;
  enemy.x = g.player.x - 230; enemy.y = g.player.y - 100; enemy.hp = enemy.maxHp; g.updateDrone(0.016);
  const droneFired = g.bullets.some(bullet => bullet.source === 'drone');
  g.render();
  return { asteroidCount: g.asteroids.length, blockedLaser, enemyBounced, playerCollided, intercepted, droneFired };
});
expect(coverSystems.asteroidCount === 1, 'El sector especial no genera su asteroide grande');
expect(coverSystems.blockedLaser, 'El asteroide no bloquea el láser enemigo');
expect(coverSystems.enemyBounced && coverSystems.playerCollided, 'Naves y enemigos no colisionan correctamente con el asteroide');
expect(coverSystems.intercepted && coverSystems.droneFired, 'El dron no intercepta ataques o no dispara de forma autónoma');
await page.screenshot({ path: 'output/asteroid-drone.png', fullPage: true });
await page.evaluate(() => { const g = window.__spacewars; g.asteroids.length = 0; g.player.drone = false; g.drone = null; g.enemies.length = 0; g.enemyBullets.length = 0; g.bullets.length = 0; });

await page.keyboard.press('p');
await page.waitForTimeout(30);
expect((await state()).mode === 'paused', 'P no pausa el juego');
expect(await page.locator('#pause-screen.visible').isVisible(), 'La pausa no muestra sus acciones');
await page.click('#pause-options-btn');
await page.waitForTimeout(50);
expect(await page.locator('#options-screen.visible').isVisible(), 'No se abren opciones desde pausa');
await page.selectOption('#setting-hud', 'compact');
expect(await page.evaluate(() => document.body.dataset.hud) === 'compact', 'El modo de HUD no se aplica en tiempo real');
await page.selectOption('#setting-hud', 'full');
await page.click('#close-options-btn');
expect(await page.locator('#pause-screen.visible').isVisible(), 'Cerrar opciones no regresa a la pausa');
await page.click('#resume-btn');
expect((await state()).mode === 'playing', 'P no reanuda el juego');

await page.evaluate(() => {
  const g = window.__spacewars;
  g.wave = 1; g.waveTarget = g.getWaveTarget(); g.spawned = g.waveTarget;
  g.enemies.length = 0; g.enemyBullets.length = 0;
  g.bossSpawned = false; g.bossDefeated = false; g.bossTimer = 0.01; g.waveTransition = 0;
  g.player.invulnerable = 8; g.player.health = 100;
});
await page.waitForTimeout(180);
current = await state();
expect(current.bossSpawned && current.boss?.name === 'MANTIS VOID', 'No aparece el comandante al terminar el sector');
expect(current.boss.intent && current.boss.maxHp > 300, 'El comandante no expone IA o resistencia especial');
await page.evaluate(() => {
  const boss = window.__spacewars.enemies.find(enemy => enemy.boss);
  boss.x = window.__spacewars.width / 2; boss.y = 190; boss.shootTimer = 0; boss.specialTimer = 0;
});
await page.waitForTimeout(120);
expect((await state()).enemyBullets >= 10, 'El comandante no usa sus patrones de disparo especiales');
await page.screenshot({ path: 'output/boss.png', fullPage: true });
await page.evaluate(() => {
  const g = window.__spacewars;
  const boss = g.enemies.find(enemy => enemy.boss);
  boss.hp = 1;
  g.destroyEnemy(boss);
});
expect((await state()).bossDefeated, 'Derrotar al comandante no completa el objetivo final');

await page.evaluate(() => {
  const g = window.__spacewars;
  g.wave = 2; g.enemies.length = 0; g.bossSpawned = false; g.bossDefeated = false; g.spawnBoss();
  const boss = g.enemies.find(enemy => enemy.boss); boss.x = g.width / 2; boss.y = 190;
});
expect((await state()).boss?.variant === 'crown', 'El segundo sector no alterna a Corona Hex');
await page.screenshot({ path: 'output/boss-crown.png', fullPage: true });
await page.evaluate(() => {
  const g = window.__spacewars;
  g.wave = 3; g.enemies.length = 0; g.bossSpawned = false; g.bossDefeated = false; g.spawnBoss();
  const boss = g.enemies.find(enemy => enemy.boss); boss.x = g.width / 2; boss.y = 190;
});
expect((await state()).boss?.variant === 'prism', 'El tercer sector no alterna a Prisma Nulo');
await page.screenshot({ path: 'output/boss-prism.png', fullPage: true });

await page.evaluate(() => {
  const g = window.__spacewars;
  g.wave = 2; g.waveTarget = g.getWaveTarget(); g.spawned = g.waveTarget; g.enemies.length = 0;
  g.bossSpawned = true; g.bossDefeated = true; g.waveTransition = 1.24; g.waveBanner = 0;
});
await page.waitForTimeout(80);
expect((await state()).mode === 'report', 'No aparece el informe al completar sector 2');
expect(await page.locator('#report-screen.visible').isVisible(), 'El informe de misión no es visible');
expect((await state()).missionReport?.boss, 'El informe no expone telemetría del comandante');
await page.waitForTimeout(650);
await page.screenshot({ path: 'output/mission-report.png', fullPage: true });
await page.click('#continue-report-btn');
await page.waitForTimeout(50);
expect((await state()).mode === 'upgrade', 'El informe no conduce a la selección de mejora');
expect(await page.locator('.upgrade-card').count() === 3, 'Deben ofrecerse tres mejoras');
await page.waitForTimeout(650);
await page.screenshot({ path: 'output/upgrades.png', fullPage: true });
await page.locator('.upgrade-card').first().click();
await page.waitForTimeout(50);
expect((await state()).wave === 3 && (await state()).mode === 'checkpoint', 'Elegir mejora no abre el checkpoint del sector siguiente');
expect(await page.locator('#save-screen.visible').isVisible(), 'No aparece la opción de guardado al completar la misión');
expect((await page.locator('#save-screen-title').textContent()).includes('MISIÓN COMPLETADA'), 'El checkpoint no identifica el final de misión');
await page.waitForTimeout(600);
await page.screenshot({ path: 'output/mission-checkpoint.png', fullPage: true });
await page.click('#close-saves-btn');
await page.waitForTimeout(30);
expect((await state()).mode === 'playing', 'Continuar sin guardar no inicia el siguiente sector');

await page.evaluate(() => {
  const g = window.__spacewars;
  g.spawnTimer = 0; g.spawned = 0;
});
await page.waitForTimeout(700);
await page.screenshot({ path: 'output/gameplay.png', fullPage: true });

await page.evaluate(() => { const g = window.__spacewars; g.player.health = 1; g.damagePlayer(10, g.player.x - 20, g.player.y); });
await page.waitForTimeout(600);
expect((await state()).mode === 'gameover', 'El daño fatal no termina la partida');
expect(await page.locator('#gameover-screen.visible').isVisible(), 'La pantalla final no es visible');
await page.click('#restart-btn');
await page.waitForTimeout(50);
current = await state();
expect(current.mode === 'playing' && current.wave === 1 && current.player.health === 100, 'Reiniciar no restablece la partida');

fs.writeFileSync('output/verification.json', JSON.stringify({ ok: true, finalState: current, errors }, null, 2));
expect(errors.length === 0, `Errores de consola: ${errors.join(' | ')}`);
await browser.close();
console.log('Verification passed: laser redesign, auto-fire shortcut, asteroid cover, guardian drone, tactical combat, bosses, upgrades and restart.');
