import { CONFIG, ENEMY_TYPES, TAU, UPGRADES } from './config.js';
import { AudioSystem } from './audio.js';
import { clamp, distanceSq, makeAsteroid, makeBoss, makeEnemy, makeParticle, makePlayer } from './entities.js';
import { DEFAULT_SETTINGS, DIFFICULTIES } from './preferences.js';

const rand = (min, max) => min + Math.random() * (max - min);
const normalize = (x, y) => {
  const length = Math.hypot(x, y) || 1;
  return { x: x / length, y: y / length };
};

const segmentHitsCircle = (x1, y1, x2, y2, circle) => {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lengthSq = dx * dx + dy * dy || 1;
  const t = clamp(((circle.x - x1) * dx + (circle.y - y1) * dy) / lengthSq, 0, 1);
  const nearestX = x1 + dx * t;
  const nearestY = y1 + dy * t;
  return (nearestX - circle.x) ** 2 + (nearestY - circle.y) ** 2 < circle.radius ** 2;
};

const playerLaserPalette = damage => {
  const power = damage / CONFIG.player.damage;
  if (power < 1.18) return { color: '#ff3b56', core: '#ffd7dc', level: 1 };
  if (power < 1.5) return { color: '#ff713d', core: '#ffe0c7', level: 2 };
  if (power < 1.95) return { color: '#ffc34a', core: '#fff2bd', level: 3 };
  if (power < 2.55) return { color: '#55eaff', core: '#e0ffff', level: 4 };
  return { color: '#bd77ff', core: '#f2e5ff', level: 5 };
};

export class SpaceWarsGame {
  constructor(canvas, ui) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.ui = ui;
    this.audio = new AudioSystem();
    this.keys = new Set();
    this.pointer = { x: 0, y: 0, down: false, active: false };
    this.mode = 'menu';
    this.paused = false;
    this.lastTime = performance.now();
    this.elapsed = 0;
    this.shake = 0;
    this.flash = 0;
    this.waveBanner = 0;
    this.waveTransition = 0;
    this.activeSaveSlot = null;
    this.onCheckpoint = null;
    this.onMissionComplete = null;
    this.onStartRequest = null;
    this.onGameOver = null;
    this.onAutoFireToggle = null;
    this.modalOpen = false;
    this.settings = { ...DEFAULT_SETTINGS };
    this.difficulty = DIFFICULTIES.pilot;
    this.runMode = 'campaign';
    this.onMissionReport = null;
    this.pendingMissionReport = null;
    this.runStartedAt = this.elapsed;
    this.stars = [];
    this.nebulae = [];
    this.asteroids = [];
    this.drone = null;
    this.resize();
    this.createBackdrop();
    this.bindInputs();
    this.loop = this.loop.bind(this);
    requestAnimationFrame(this.loop);
  }

  createBackdrop() {
    this.stars = Array.from({ length: Math.floor((this.width * this.height) / 5800) }, () => ({
      x: Math.random() * this.width,
      y: Math.random() * this.height,
      size: Math.random() < 0.08 ? rand(1.3, 2.4) : rand(0.35, 1.15),
      depth: rand(0.15, 1),
      phase: Math.random() * TAU,
    }));
    this.nebulae = Array.from({ length: 5 }, (_, i) => ({
      x: rand(0, this.width), y: rand(0, this.height), radius: rand(180, 420),
      color: i % 2 ? '70, 52, 160' : '0, 132, 170', alpha: rand(0.025, 0.065),
    }));
  }

  bindInputs() {
    window.addEventListener('resize', () => this.resize());
    window.addEventListener('keydown', (event) => {
      const key = event.key.toLowerCase();
      if (['w', 'a', 's', 'd', ' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) event.preventDefault();
      if ((key === ' ' || key === 'enter') && this.mode === 'menu' && !event.repeat) {
        event.preventDefault();
        this.keys.delete(key);
        if (this.onStartRequest) this.onStartRequest();
        else this.start();
        return;
      }
      this.keys.add(key);
      if ((key === 'a' || key === 'd' || key === 'arrowleft' || key === 'arrowright') && !event.repeat) this.pointer.active = false;
      if (key === 'q' && !event.repeat) this.dash();
      if (key === 'e' && !event.repeat) this.nova();
      if (key === 'r' && !event.repeat && !this.modalOpen && (this.mode === 'playing' || this.mode === 'paused')) {
        const enabled = !this.settings.autoFire;
        if (this.onAutoFireToggle) this.onAutoFireToggle(enabled);
        else this.settings.autoFire = enabled;
      }
      if (key === 'p' && !event.repeat && !this.modalOpen && (this.mode === 'playing' || this.mode === 'paused')) this.togglePause();
      if (key === 'f' && !event.repeat) this.toggleFullscreen();
    });
    window.addEventListener('keyup', event => this.keys.delete(event.key.toLowerCase()));
    window.addEventListener('blur', () => {
      this.keys.clear();
      this.pointer.down = false;
      if (this.mode === 'playing') this.togglePause(true);
    });
    this.canvas.addEventListener('pointermove', event => {
      const rect = this.canvas.getBoundingClientRect();
      this.pointer.x = (event.clientX - rect.left) * this.width / rect.width;
      this.pointer.y = (event.clientY - rect.top) * this.height / rect.height;
      this.pointer.active = true;
    });
    this.canvas.addEventListener('pointerdown', event => {
      if (event.button === 0) { this.pointer.down = true; this.audio.init(); }
    });
    window.addEventListener('pointerup', () => { this.pointer.down = false; });
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.canvas.width = Math.floor(this.width * dpr);
    this.canvas.height = Math.floor(this.height * dpr);
    this.canvas.style.width = `${this.width}px`;
    this.canvas.style.height = `${this.height}px`;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (this.player) {
      this.player.x = clamp(this.player.x, 35, this.width - 35);
      this.player.y = clamp(this.player.y, 35, this.height - 35);
    }
    if (this.stars.length) this.createBackdrop();
  }

  applySettings(settings) {
    this.settings = { ...DEFAULT_SETTINGS, ...settings };
    this.audio.volume = this.settings.masterVolume;
  }

  start(options = {}) {
    this.audio.init();
    this.difficulty = DIFFICULTIES[options.difficulty] || this.difficulty || DIFFICULTIES.pilot;
    this.runMode = ['campaign', 'survival', 'bossrush'].includes(options.runMode) ? options.runMode : (this.runMode || 'campaign');
    this.mode = 'playing';
    this.paused = false;
    this.score = 0;
    this.kills = 0;
    this.wave = 1;
    this.combo = 1;
    this.comboTimer = 0;
    this.maxCombo = 1;
    this.runMaxCombo = 1;
    this.missionStartedAt = this.elapsed;
    this.missionShots = 0;
    this.missionHits = 0;
    this.missionDamageTaken = 0;
    this.missionStartKills = 0;
    this.lastBossName = '';
    this.pendingMissionReport = null;
    this.runStartedAt = this.elapsed;
    this.player = makePlayer(this.width / 2, this.height * 0.65, CONFIG.player);
    this.enemies = [];
    this.bullets = [];
    this.enemyBullets = [];
    this.particles = [];
    this.pickups = [];
    this.rings = [];
    this.drone = null;
    this.spawned = 0;
    this.waveTarget = this.getWaveTarget();
    this.spawnTimer = 0.45;
    this.bossSpawned = false;
    this.bossDefeated = false;
    this.bossTimer = 0.8;
    this.waveTransition = 0;
    this.waveBanner = 2.2;
    this.createAsteroidField();
    this.ui.showGame();
    this.updateHud();
  }

  getSaveData() {
    if (!this.player) return null;
    const p = this.player;
    return {
      version: 2,
      difficulty: this.difficulty.id,
      runMode: this.runMode,
      wave: this.wave,
      score: Math.round(this.score),
      kills: this.kills,
      combo: this.combo,
      runMaxCombo: this.runMaxCombo,
      player: {
        health: p.health, maxHealth: p.maxHealth,
        energy: p.energy, maxEnergy: p.maxEnergy, energyRegen: p.energyRegen,
        fireRate: p.fireRate, damage: p.damage, bulletSpeed: p.bulletSpeed,
        projectiles: p.projectiles, pierce: p.pierce, magnet: p.magnet,
        dashCooldown: p.dashCooldown, drone: p.drone, upgrades: [...p.upgrades],
      },
    };
  }

  loadSave(data) {
    if (!data || typeof data !== 'object') return false;
    this.start({ difficulty: data.difficulty, runMode: data.runMode });
    const number = (value, fallback, min = -Infinity, max = Infinity) => Number.isFinite(Number(value)) ? clamp(Number(value), min, max) : fallback;
    this.wave = Math.round(number(data.wave, 1, 1, 999));
    this.score = Math.round(number(data.score, 0, 0));
    this.kills = Math.round(number(data.kills, 0, 0));
    this.combo = number(data.combo, 1, 1, 8);
    this.runMaxCombo = number(data.runMaxCombo, this.combo, 1, 8);
    const saved = data.player || {};
    const p = this.player;
    const formatVersion = Math.round(number(data.version, 1, 1, 99));
    p.upgrades = Array.isArray(saved.upgrades) ? saved.upgrades.filter(value => typeof value === 'string').slice(0, 100) : [];
    p.maxHealth = number(saved.maxHealth, p.maxHealth, 1, 9999);
    p.health = number(saved.health, p.maxHealth, 1, p.maxHealth);
    p.maxEnergy = number(saved.maxEnergy, p.maxEnergy, 1, 9999);
    p.energy = number(saved.energy, p.maxEnergy, 0, p.maxEnergy);
    p.energyRegen = number(saved.energyRegen, p.energyRegen, 0.1, 999);
    const storedFireRate = number(saved.fireRate, p.fireRate, 0.025, 2);
    p.fireRate = formatVersion >= 2 ? storedFireRate : clamp(storedFireRate * (CONFIG.player.fireRate / 0.14), 0.04, 2);
    p.damage = number(saved.damage, p.damage, 1, 9999);
    p.bulletSpeed = number(saved.bulletSpeed, p.bulletSpeed, 100, 3000);
    p.projectiles = Math.round(number(saved.projectiles, p.projectiles, 1, 3));
    p.pierce = Math.round(number(saved.pierce, p.pierce, 0, 20));
    p.magnet = number(saved.magnet, p.magnet, 20, 1000);
    p.dashCooldown = number(saved.dashCooldown, p.dashCooldown, 0.15, 10);
    p.drone = Boolean(saved.drone || p.upgrades.includes('drone'));
    this.waveTarget = this.getWaveTarget();
    this.spawned = 0;
    this.spawnTimer = 0.65;
    this.bossSpawned = false;
    this.bossDefeated = false;
    this.bossTimer = 0.8;
    this.waveTransition = 0;
    this.waveBanner = 2.2;
    this.createAsteroidField();
    this.ensureDrone();
    this.updateHud();
    return true;
  }

  getWaveTarget() {
    if (this.runMode === 'bossrush') return 0;
    const base = 3 + Math.ceil(this.wave * 1.2) + Math.floor(this.wave / 5);
    return this.runMode === 'survival' ? Math.ceil(base * 1.25) : base;
  }

  chooseUpgrades() {
    const pool = UPGRADES.filter(upgrade => !upgrade.unique || !this.player.upgrades.includes(upgrade.id));
    const choices = [];
    while (choices.length < 3 && pool.length) choices.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
    this.mode = 'upgrade';
    this.ui.showUpgrades(choices, upgrade => {
      upgrade.apply(this.player);
      this.player.upgrades.push(upgrade.id);
      this.ensureDrone();
      this.audio.pickup();
      this.beginNextWave();
    });
  }

  beginNextWave() {
    this.wave += 1;
    this.waveTarget = this.getWaveTarget();
    this.spawned = 0;
    this.spawnTimer = 0.65;
    this.bossSpawned = false;
    this.bossDefeated = false;
    this.bossTimer = 0.8;
    this.waveTransition = 0;
    this.waveBanner = 2.2;
    this.createAsteroidField();
    const recovery = this.difficulty.recovery * (this.runMode === 'bossrush' ? 0.55 : 1);
    this.player.health = Math.min(this.player.maxHealth, this.player.health + 12 * recovery);
    this.player.energy = Math.min(this.player.maxEnergy, this.player.energy + 24 * recovery);
    this.missionStartedAt = this.elapsed;
    this.missionShots = 0;
    this.missionHits = 0;
    this.missionDamageTaken = 0;
    this.missionStartKills = this.kills;
    this.maxCombo = this.combo;
    this.mode = 'checkpoint';
    this.updateHud();
    if (this.activeSaveSlot !== null) this.onCheckpoint?.(this.getSaveData());
    if (this.onMissionComplete) this.onMissionComplete(this.getSaveData());
    else this.resumeFromCheckpoint();
  }

  resumeFromCheckpoint() {
    if (this.mode !== 'checkpoint') return;
    this.mode = 'playing';
    this.paused = false;
    this.modalOpen = false;
    this.ui.showGame();
    this.updateHud();
  }

  togglePause(forcePause = false) {
    if (this.mode !== 'playing' && this.mode !== 'paused') return;
    this.paused = forcePause || !this.paused;
    this.mode = this.paused ? 'paused' : 'playing';
    this.ui.setPaused(this.paused);
  }

  async toggleFullscreen() {
    try {
      if (!document.fullscreenElement) await document.documentElement.requestFullscreen();
      else await document.exitFullscreen();
    } catch { /* Fullscreen may be disallowed by the browser. */ }
  }

  dash() {
    if (this.mode !== 'playing' || !this.player || this.player.dashReady > 0) return;
    const dx = Math.cos(this.player.angle);
    const dy = Math.sin(this.player.angle);
    const dir = normalize(dx, dy);
    this.player.vx = dir.x * CONFIG.player.dashSpeed;
    this.player.vy = dir.y * CONFIG.player.dashSpeed;
    this.player.dashTimer = CONFIG.player.dashDuration;
    this.player.dashReady = this.player.dashCooldown;
    this.player.invulnerable = CONFIG.player.dashDuration + 0.12;
    this.audio.dash();
    this.shake = Math.max(this.shake, 5);
    for (let i = 0; i < 18; i++) this.particles.push(makeParticle(this.player.x, this.player.y, '#6ff8ff', { angle: Math.atan2(-dir.y, -dir.x) + rand(-0.55, 0.55), speed: rand(130, 420), life: rand(0.18, 0.5) }));
  }

  nova() {
    if (this.mode !== 'playing' || !this.player || this.player.energy < CONFIG.player.novaCost) return;
    this.player.energy -= CONFIG.player.novaCost;
    this.player.invulnerable = 0.7;
    this.rings.push({ x: this.player.x, y: this.player.y, radius: 8, maxRadius: 350, life: 0.75, maxLife: 0.75, color: '#7cfbff' });
    this.enemyBullets.length = 0;
    let destroyed = 0;
    for (const enemy of [...this.enemies]) {
      const dist = Math.hypot(enemy.x - this.player.x, enemy.y - this.player.y);
      if (dist < 350) {
        enemy.hp -= 78 * (1 - dist / 600);
        enemy.hit = 0.2;
        if (enemy.hp <= 0) { this.destroyEnemy(enemy); destroyed++; }
      }
    }
    this.audio.nova();
    this.flash = 0.45;
    this.shake = 16;
    this.ui.toast(destroyed > 2 ? `NOVA // ${destroyed} OBJETIVOS` : 'DESCARGA NOVA');
  }

  spawnEnemy() {
    let type = 'scout';
    const roll = Math.random();
    if (this.wave >= 5 && roll > 0.88) type = 'brute';
    else if (this.wave >= 3 && roll > 0.68) type = 'sniper';
    else if (this.wave >= 2 && roll > 0.4) type = 'striker';
    const side = Math.floor(Math.random() * 4);
    const margin = 45;
    let x, y;
    if (side === 0) { x = rand(60, this.width - 60); y = -margin; }
    if (side === 1) { x = this.width + margin; y = rand(60, this.height - 60); }
    if (side === 2) { x = rand(60, this.width - 60); y = this.height + margin; }
    if (side === 3) { x = -margin; y = rand(60, this.height - 60); }
    const scalingWave = this.runMode === 'survival' ? this.wave + Math.floor(this.wave * 0.4) : this.wave;
    const enemy = makeEnemy(type, x, y, scalingWave);
    enemy.speed *= this.difficulty.enemySpeed;
    enemy.damage *= this.difficulty.enemyDamage;
    enemy.score *= this.difficulty.score;
    this.enemies.push(enemy);
    this.spawned++;
  }

  spawnBoss() {
    const boss = makeBoss(this.wave, this.width / 2, -65);
    boss.speed *= this.difficulty.enemySpeed;
    boss.damage *= this.difficulty.enemyDamage;
    boss.score *= this.difficulty.score;
    this.enemies.push(boss);
    this.bossSpawned = true;
    this.bossTimer = 0;
    this.waveBanner = 0;
    this.ui.toast(`COMANDANTE // ${boss.bossName}`);
    this.rings.push({ x: this.width / 2, y: 45, radius: 8, maxRadius: 190, life: 1.1, maxLife: 1.1, color: boss.color });
    this.shake = 8;
  }

  createAsteroidField() {
    this.asteroids = [];
    if (this.wave < 3 || this.wave % 3 !== 0) return;
    const count = this.wave >= 9 ? 2 : 1;
    const layouts = [
      { x: 0.48, y: 0.4, radius: 78 },
      { x: 0.72, y: 0.63, radius: 64 },
    ];
    for (let index = 0; index < count; index++) {
      const layout = layouts[index];
      this.asteroids.push(makeAsteroid(this.width * layout.x, this.height * layout.y, layout.radius + Math.min(14, this.wave), this.wave * 10 + index));
    }
  }

  ensureDrone() {
    if (!this.player?.drone) { this.drone = null; return; }
    if (this.drone) return;
    this.drone = {
      x: this.player.x + 48, y: this.player.y + 20, vx: 0, vy: 0,
      angle: this.player.angle, radius: 9, cooldown: 0.2, pulse: 0, beam: null,
    };
  }

  fire() {
    const p = this.player;
    if (p.fireTimer > 0) return;
    p.fireTimer = p.fireRate;
    const count = p.projectiles;
    const laser = playerLaserPalette(p.damage);
    const forwardX = Math.cos(p.angle);
    const forwardY = Math.sin(p.angle);
    const rightX = -forwardY;
    const rightY = forwardX;
    for (let i = 0; i < count; i++) {
      const cannon = count === 1
        ? { localX: 0, forward: 46 }
        : count === 2
          ? { localX: (i ? 1 : -1) * 20.5, forward: 17.8 }
          : i === 1
            ? { localX: 0, forward: 46 }
            : { localX: (i === 0 ? -1 : 1) * 20.5, forward: 17.8 };
      // Los haces convergen muy suavemente a larga distancia; nunca se abren.
      const angle = p.angle - Math.atan2(cannon.localX, 650);
      // El alabeo es visual y desplaza ligeramente la boca dibujada del cañón.
      const muzzleSide = cannon.localX - p.bank * 0.075 * cannon.forward;
      const muzzleX = p.x + forwardX * cannon.forward + rightX * muzzleSide;
      const muzzleY = p.y + forwardY * cannon.forward + rightY * muzzleSide;
      this.bullets.push({
        x: muzzleX, y: muzzleY, px: muzzleX, py: muzzleY,
        vx: Math.cos(angle) * p.bulletSpeed, vy: Math.sin(angle) * p.bulletSpeed,
        radius: 5, damage: p.damage, life: 1.15, pierce: p.pierce, hit: new Set(),
        color: laser.color, coreColor: laser.core, powerLevel: laser.level,
        beamLength: 68 + laser.level * 6, source: 'player',
      });
      this.missionShots++;
    }
    this.audio.shot();
    p.vx -= Math.cos(p.angle) * 7;
    p.vy -= Math.sin(p.angle) * 7;
  }

  update(dt) {
    if (this.mode !== 'playing') return;
    dt = Math.min(dt, 1 / 30);
    this.elapsed += dt;
    this.updatePlayer(dt);
    this.updateSpawning(dt);
    this.updateEnemies(dt);
    this.updateAsteroids(dt);
    this.updateDrone(dt);
    this.updateProjectiles(dt);
    this.updateEffects(dt);
    this.updateWave(dt);
    this.updateHud();
  }

  updatePlayer(dt) {
    const p = this.player;
    const turn = (this.keys.has('d') || this.keys.has('arrowright') ? 1 : 0) - (this.keys.has('a') || this.keys.has('arrowleft') ? 1 : 0);
    const thrust = this.keys.has('w') || this.keys.has('arrowup');
    const brake = this.keys.has('x') || this.keys.has('arrowdown');
    p.bank += (turn * 0.85 - p.bank) * Math.min(1, dt * 7);
    if (turn) p.angle += turn * CONFIG.player.turnSpeed * dt;
    else if (this.pointer.active) {
      const pointerAngle = Math.atan2(this.pointer.y - p.y, this.pointer.x - p.x);
      let assistedAngle = pointerAngle;
      if (this.settings.aimAssist > 0 && this.enemies.length) {
        let closestDifference = Infinity;
        for (const enemy of this.enemies) {
          const targetAngle = Math.atan2(enemy.y - p.y, enemy.x - p.x);
          const difference = Math.atan2(Math.sin(targetAngle - pointerAngle), Math.cos(targetAngle - pointerAngle));
          if (Math.abs(difference) < Math.abs(closestDifference)) closestDifference = difference;
        }
        if (Math.abs(closestDifference) < 0.32) assistedAngle += closestDifference * this.settings.aimAssist;
      }
      p.angle = assistedAngle;
    }
    if (thrust) {
      if (!p.thrusting) {
        p.vx += Math.cos(p.angle) * CONFIG.player.launchBoost;
        p.vy += Math.sin(p.angle) * CONFIG.player.launchBoost;
      }
      p.thrustCharge = Math.min(1, p.thrustCharge + dt * 2.8);
      const thrustForce = CONFIG.player.acceleration * (0.86 + p.thrustCharge * 0.28);
      p.vx += Math.cos(p.angle) * thrustForce * dt;
      p.vy += Math.sin(p.angle) * thrustForce * dt;
    } else {
      p.thrustCharge = Math.max(0, p.thrustCharge - dt * 4.5);
    }
    p.thrusting = thrust;
    p.braking = brake;
    if (p.dashTimer <= 0) {
      const damping = Math.pow(brake ? CONFIG.player.brakeStrength : CONFIG.player.friction, dt * 60);
      p.vx *= damping; p.vy *= damping;
      const speed = Math.hypot(p.vx, p.vy);
      if (speed > CONFIG.player.maxSpeed) { p.vx *= CONFIG.player.maxSpeed / speed; p.vy *= CONFIG.player.maxSpeed / speed; }
    }
    p.x += p.vx * dt; p.y += p.vy * dt;
    const pad = CONFIG.arena.padding;
    if (p.x < pad || p.x > this.width - pad) { p.x = clamp(p.x, pad, this.width - pad); p.vx *= -0.25; }
    if (p.y < pad || p.y > this.height - pad) { p.y = clamp(p.y, pad, this.height - pad); p.vy *= -0.25; }
    p.fireTimer -= dt;
    p.dashTimer -= dt;
    p.dashReady = Math.max(0, p.dashReady - dt);
    p.invulnerable = Math.max(0, p.invulnerable - dt);
    p.energy = Math.min(p.maxEnergy, p.energy + p.energyRegen * dt);
    p.shieldActive = this.keys.has('s') && p.energy > 0.5;
    if (p.shieldActive) {
      p.energy = Math.max(0, p.energy - CONFIG.player.shieldDrain * dt);
      if (p.energy <= 0.5) p.shieldActive = false;
    }
    if (this.pointer.down || this.keys.has(' ') || (this.settings.autoFire && this.enemies.length > 0)) this.fire();
    p.trail.unshift({ x: p.x, y: p.y, angle: p.angle, life: p.dashTimer > 0 ? 0.62 : thrust ? 0.66 : 0.14 });
    if (p.trail.length > 45) p.trail.pop();
    for (const ghost of p.trail) ghost.life -= dt;
    if (thrust) {
      for (const offset of [-7.5, 7.5]) {
        const backX = p.x - Math.cos(p.angle) * 25 + Math.cos(p.angle + Math.PI / 2) * offset;
        const backY = p.y - Math.sin(p.angle) * 25 + Math.sin(p.angle + Math.PI / 2) * offset;
        this.particles.push(makeParticle(backX, backY, Math.random() > 0.35 ? '#68f4ff' : '#7388ff', {
          angle: p.angle + Math.PI + rand(-0.14, 0.14), speed: rand(50, 115), life: rand(0.5, 0.9), size: rand(1, 2.6), drag: 0.97,
        }));
      }
    }
  }

  updateSpawning(dt) {
    if (this.spawned >= this.waveTarget) return;
    this.spawnTimer -= dt;
    const maxActive = Math.min(8, 3 + Math.ceil(this.wave * 0.45));
    if (this.spawnTimer <= 0 && this.enemies.length < maxActive) {
      this.spawnEnemy();
      this.spawnTimer = Math.max(0.34, 1.08 - this.wave * 0.04) * rand(0.78, 1.22);
    }
  }

  updateEnemies(dt) {
    const p = this.player;
    for (const enemy of this.enemies) {
      const dx = p.x - enemy.x, dy = p.y - enemy.y;
      const dist = Math.hypot(dx, dy) || 1;
      const nx = dx / dist, ny = dy / dist;

      const predictionTime = clamp(dist / 500, 0.12, 0.85);
      const predictedX = p.x + p.vx * predictionTime;
      const predictedY = p.y + p.vy * predictionTime;
      const leadDx = predictedX - enemy.x;
      const leadDy = predictedY - enemy.y;
      const lead = normalize(leadDx, leadDy);
      enemy.angle = Math.atan2(leadDy, leadDx);
      enemy.phase += dt;
      enemy.hit = Math.max(0, enemy.hit - dt);
      enemy.shootTimer -= dt;

      if (enemy.boss) {
        this.updateBoss(enemy, dt, p, dist, nx, ny, lead);
        continue;
      }

      let separationX = 0;
      let separationY = 0;
      for (const other of this.enemies) {
        if (other === enemy) continue;
        const apartX = enemy.x - other.x;
        const apartY = enemy.y - other.y;
        const apart = Math.hypot(apartX, apartY);
        const comfort = enemy.radius + other.radius + 34;
        if (apart > 0 && apart < comfort) {
          const pressure = 1 - apart / comfort;
          separationX += apartX / apart * pressure;
          separationY += apartY / apart * pressure;
        }
      }

      const tangentX = -ny * enemy.orbit;
      const tangentY = nx * enemy.orbit;
      let steerX = lead.x;
      let steerY = lead.y;
      let speed = enemy.speed;

      if (enemy.type === 'striker') {
        const chargePhase = (enemy.phase + enemy.tacticOffset) % 4.6;
        if (chargePhase < 0.9 && dist < 460) {
          enemy.intent = 'carga predictiva';
          steerX = lead.x;
          steerY = lead.y;
          speed *= 1.45;
        } else {
          enemy.intent = 'órbita de ataque';
          const radial = clamp((dist - 225) / 120, -1, 1);
          steerX = nx * radial + tangentX * 0.92;
          steerY = ny * radial + tangentY * 0.92;
        }
      } else if (enemy.type === 'sniper') {
        enemy.intent = dist < 340 ? 'reposicionarse' : 'tiro calculado';
        const direction = dist < 350 ? -1 : dist > 470 ? 1 : 0;
        steerX = nx * direction + tangentX * 0.38;
        steerY = ny * direction + tangentY * 0.38;
        if (enemy.shootTimer <= 0 && dist < 650) {
          const shotTime = dist / 320;
          const shotDir = normalize(p.x + p.vx * shotTime - enemy.x, p.y + p.vy * shotTime - enemy.y);
          const projectileSpeed = 320 * this.difficulty.projectileSpeed;
          this.enemyBullets.push({ x: enemy.x, y: enemy.y, px: enemy.x, py: enemy.y, vx: shotDir.x * projectileSpeed, vy: shotDir.y * projectileSpeed, radius: 5, damage: enemy.damage, life: 3.2 });
          enemy.shootTimer = rand(1.5, 2.15);
        }
      } else if (enemy.type === 'scout') {
        if (dist < 145) {
          enemy.intent = 'evasión lateral';
          steerX = -nx * 0.8 + tangentX * 0.9;
          steerY = -ny * 0.8 + tangentY * 0.9;
        } else {
          enemy.intent = 'flanqueo';
          const weave = Math.sin(enemy.phase * 3.6 + enemy.tacticOffset) * 0.28;
          steerX = lead.x * 0.82 + tangentX * (0.42 + weave);
          steerY = lead.y * 0.82 + tangentY * (0.42 + weave);
        }
      } else {
        enemy.intent = 'intercepción pesada';
        steerX = lead.x;
        steerY = lead.y;
      }

      steerX += separationX * 1.65;
      steerY += separationY * 1.65;
      const steering = normalize(steerX, steerY);
      enemy.vx += steering.x * speed * dt * 3.1;
      enemy.vy += steering.y * speed * dt * 3.1;
      enemy.vx *= Math.pow(0.994, dt * 60);
      enemy.vy *= Math.pow(0.994, dt * 60);
      const enemySpeed = Math.hypot(enemy.vx, enemy.vy);
      if (enemySpeed > speed) { enemy.vx *= speed / enemySpeed; enemy.vy *= speed / enemySpeed; }
      enemy.x += enemy.vx * dt; enemy.y += enemy.vy * dt;

      if (dist < p.radius + enemy.radius && p.invulnerable <= 0) {
        this.damagePlayer(enemy.damage, enemy.x, enemy.y);
        enemy.hp -= 18;
        enemy.vx -= nx * 300; enemy.vy -= ny * 300;
        if (enemy.hp <= 0) this.destroyEnemy(enemy);
      }
    }
  }

  updateBoss(boss, dt, player, dist, nx, ny, lead) {
    const healthRatio = Math.max(0, boss.hp / boss.maxHp);
    const stage = healthRatio > 0.66 ? 1 : healthRatio > 0.32 ? 2 : 3;
    const desiredDistance = stage === 1 ? 330 : stage === 2 ? 275 : 220;
    const tangentX = -ny * boss.orbit;
    const tangentY = nx * boss.orbit;
    const radial = clamp((dist - desiredDistance) / 135, -1, 1);
    let steerX = nx * radial + tangentX * (0.58 + stage * 0.12);
    let steerY = ny * radial + tangentY * (0.58 + stage * 0.12);
    let speed = boss.speed * (1 + (stage - 1) * 0.16);

    boss.specialTimer -= dt;
    boss.dashTimer -= dt;
    boss.angle = Math.atan2(lead.y, lead.x);
    boss.intent = stage === 1 ? 'cartografiando trayectoria' : stage === 2 ? 'cerrando órbita' : 'protocolo de exterminio';

    if (boss.dashTimer > 0) {
      steerX = lead.x;
      steerY = lead.y;
      speed *= 2.15;
      boss.intent = 'embestida vectorial';
    }

    if (boss.shootTimer <= 0 && dist < 760) {
      const projectileSpeed = (285 + stage * 22) * this.difficulty.projectileSpeed;
      const shotTime = dist / projectileSpeed;
      const aim = normalize(player.x + player.vx * shotTime - boss.x, player.y + player.vy * shotTime - boss.y);
      const baseAngle = Math.atan2(aim.y, aim.x);
      const count = stage === 1 ? 3 : stage === 2 ? 4 : 5;
      for (let i = 0; i < count; i++) {
        const spread = (i - (count - 1) / 2) * (stage === 3 ? 0.16 : 0.13);
        const angle = baseAngle + spread;
        this.enemyBullets.push({ x: boss.x, y: boss.y, px: boss.x, py: boss.y, vx: Math.cos(angle) * projectileSpeed, vy: Math.sin(angle) * projectileSpeed, radius: 5.5, damage: boss.damage, life: 3.5, color: boss.color });
      }
      boss.shootTimer = Math.max(0.48, 1.15 - stage * 0.16);
    }

    if (boss.specialTimer <= 0) {
      const burstCount = 8 + stage * 2;
      for (let i = 0; i < burstCount; i++) {
        const angle = i / burstCount * TAU + boss.phase;
        const radialSpeed = 220 * this.difficulty.projectileSpeed;
        this.enemyBullets.push({ x: boss.x, y: boss.y, px: boss.x, py: boss.y, vx: Math.cos(angle) * radialSpeed, vy: Math.sin(angle) * radialSpeed, radius: 4.5, damage: boss.damage * 0.72, life: 4, color: boss.color });
      }
      boss.orbit *= -1;
      boss.dashTimer = stage === 3 ? 0.42 : 0.24;
      boss.specialTimer = Math.max(1.9, 3.8 - stage * 0.55);
      this.rings.push({ x: boss.x, y: boss.y, radius: boss.radius, maxRadius: 155, life: 0.6, maxLife: 0.6, color: boss.color });
      this.shake = Math.max(this.shake, 7);
    }

    const steering = normalize(steerX, steerY);
    boss.vx += steering.x * speed * dt * 2.7;
    boss.vy += steering.y * speed * dt * 2.7;
    boss.vx *= Math.pow(0.992, dt * 60);
    boss.vy *= Math.pow(0.992, dt * 60);
    const currentSpeed = Math.hypot(boss.vx, boss.vy);
    if (currentSpeed > speed) { boss.vx *= speed / currentSpeed; boss.vy *= speed / currentSpeed; }
    boss.x += boss.vx * dt;
    boss.y += boss.vy * dt;
    boss.x = clamp(boss.x, -boss.radius, this.width + boss.radius);
    boss.y = clamp(boss.y, -boss.radius, this.height + boss.radius);

    if (dist < player.radius + boss.radius && player.invulnerable <= 0) {
      this.damagePlayer(boss.damage, boss.x, boss.y);
      boss.hp -= 10;
      boss.vx -= nx * 220;
      boss.vy -= ny * 220;
      if (boss.hp <= 0) this.destroyEnemy(boss);
    }
  }

  resolveAsteroidCollision(entity, asteroid, bounce = 0.42) {
    const dx = entity.x - asteroid.x;
    const dy = entity.y - asteroid.y;
    const distance = Math.hypot(dx, dy) || 0.001;
    const minimum = entity.radius + asteroid.radius;
    if (distance >= minimum) return 0;
    const nx = dx / distance;
    const ny = dy / distance;
    entity.x += nx * (minimum - distance + 0.5);
    entity.y += ny * (minimum - distance + 0.5);
    const normalSpeed = (entity.vx - asteroid.vx) * nx + (entity.vy - asteroid.vy) * ny;
    if (normalSpeed < 0) {
      entity.vx -= (1 + bounce) * normalSpeed * nx;
      entity.vy -= (1 + bounce) * normalSpeed * ny;
    }
    return Math.max(0, -normalSpeed);
  }

  updateAsteroids(dt) {
    for (const asteroid of this.asteroids) {
      asteroid.x += asteroid.vx * dt;
      asteroid.y += asteroid.vy * dt;
      asteroid.rotation += asteroid.spin * dt;
      if (asteroid.x < asteroid.radius || asteroid.x > this.width - asteroid.radius) asteroid.vx *= -1;
      if (asteroid.y < asteroid.radius || asteroid.y > this.height - asteroid.radius) asteroid.vy *= -1;
      asteroid.x = clamp(asteroid.x, asteroid.radius, this.width - asteroid.radius);
      asteroid.y = clamp(asteroid.y, asteroid.radius, this.height - asteroid.radius);

      const playerImpact = this.resolveAsteroidCollision(this.player, asteroid, 0.34);
      if (playerImpact > 62 && this.player.invulnerable <= 0) {
        this.damagePlayer(Math.min(22, 4 + playerImpact * 0.045), asteroid.x, asteroid.y);
        this.ui.toast('IMPACTO // ASTEROIDE');
      }

      for (const enemy of [...this.enemies]) {
        const impact = this.resolveAsteroidCollision(enemy, asteroid, enemy.boss ? 0.2 : 0.48);
        if (impact > 95) {
          enemy.hp -= Math.min(enemy.boss ? 5 : 18, impact * 0.055);
          enemy.hit = 0.1;
          if (enemy.hp <= 0) this.destroyEnemy(enemy);
        }
      }
    }
  }

  updateDrone(dt) {
    this.ensureDrone();
    const drone = this.drone;
    if (!drone) return;
    const p = this.player;
    const sideX = Math.cos(p.angle + Math.PI / 2);
    const sideY = Math.sin(p.angle + Math.PI / 2);
    const backX = -Math.cos(p.angle);
    const backY = -Math.sin(p.angle);
    const hover = Math.sin(this.elapsed * 2.4) * 5;
    const targetX = p.x + sideX * (48 + hover) + backX * 15;
    const targetY = p.y + sideY * (48 + hover) + backY * 15;
    drone.vx += (targetX - drone.x) * dt * 9;
    drone.vy += (targetY - drone.y) * dt * 9;
    drone.vx *= Math.pow(0.82, dt * 60);
    drone.vy *= Math.pow(0.82, dt * 60);
    drone.x += drone.vx * dt * 4.2;
    drone.y += drone.vy * dt * 4.2;
    for (const asteroid of this.asteroids) this.resolveAsteroidCollision(drone, asteroid, 0.55);
    drone.cooldown -= dt;
    drone.pulse = Math.max(0, drone.pulse - dt);
    if (drone.beam) {
      drone.beam.life -= dt;
      if (drone.beam.life <= 0) drone.beam = null;
    }

    let threat = null;
    let threatDistance = 240;
    for (const bullet of this.enemyBullets) {
      if (bullet.life <= 0) continue;
      const distance = Math.hypot(bullet.x - p.x, bullet.y - p.y);
      if (distance < threatDistance) { threat = bullet; threatDistance = distance; }
    }
    if (drone.cooldown <= 0 && threat) {
      threat.life = 0;
      drone.angle = Math.atan2(threat.y - drone.y, threat.x - drone.x);
      drone.beam = { x: threat.x, y: threat.y, life: 0.13 };
      drone.cooldown = 0.48;
      drone.pulse = 0.2;
      this.burst(threat.x, threat.y, '#74ffff', 5);
      return;
    }

    let target = null;
    let targetDistance = 520;
    for (const enemy of this.enemies) {
      const distance = Math.hypot(enemy.x - drone.x, enemy.y - drone.y);
      if (distance < targetDistance) { target = enemy; targetDistance = distance; }
    }
    if (target) drone.angle = Math.atan2(target.y - drone.y, target.x - drone.x);
    else drone.angle = p.angle;
    if (drone.cooldown <= 0 && target) {
      const speed = 720;
      this.bullets.push({
        x: drone.x, y: drone.y, px: drone.x, py: drone.y,
        vx: Math.cos(drone.angle) * speed, vy: Math.sin(drone.angle) * speed,
        radius: 3.5, damage: p.damage * 0.42, life: 0.85, pierce: 0, hit: new Set(),
        color: '#57f4ff', coreColor: '#e5ffff', powerLevel: 1, beamLength: 42, source: 'drone',
      });
      drone.cooldown = 0.58;
      drone.pulse = 0.14;
    }
  }

  updateProjectiles(dt) {
    for (const bullet of this.bullets) {
      bullet.px = bullet.x; bullet.py = bullet.y;
      bullet.x += bullet.vx * dt; bullet.y += bullet.vy * dt; bullet.life -= dt;
      if (this.asteroids.some(asteroid => segmentHitsCircle(bullet.px, bullet.py, bullet.x, bullet.y, asteroid))) {
        bullet.life = 0;
        this.burst(bullet.x, bullet.y, '#a8c0cc', 2);
        continue;
      }
      for (const enemy of [...this.enemies]) {
        if (bullet.hit.has(enemy.id)) continue;
        const rr = bullet.radius + enemy.radius;
        if (distanceSq(bullet, enemy) < rr * rr) {
          bullet.hit.add(enemy.id);
          this.missionHits++;
          enemy.hp -= bullet.damage; enemy.hit = 0.12;
          this.burst(enemy.x, enemy.y, enemy.color, 4);
          if (enemy.hp <= 0) this.destroyEnemy(enemy);
          if (bullet.pierce > 0) bullet.pierce--; else { bullet.life = 0; break; }
        }
      }
    }
    for (const bullet of this.enemyBullets) {
      bullet.px = bullet.x; bullet.py = bullet.y;
      bullet.x += bullet.vx * dt; bullet.y += bullet.vy * dt; bullet.life -= dt;
      if (this.asteroids.some(asteroid => segmentHitsCircle(bullet.px, bullet.py, bullet.x, bullet.y, asteroid))) {
        bullet.life = 0;
        this.burst(bullet.x, bullet.y, '#9aa8b0', 2);
        continue;
      }
      const rr = bullet.radius + this.player.radius;
      if (bullet.life > 0 && distanceSq(bullet, this.player) < rr * rr) {
        bullet.life = 0;
        if (this.player.invulnerable <= 0) this.damagePlayer(bullet.damage, bullet.x, bullet.y);
      }
    }
    this.bullets = this.bullets.filter(b => b.life > 0 && b.x > -30 && b.x < this.width + 30 && b.y > -30 && b.y < this.height + 30);
    this.enemyBullets = this.enemyBullets.filter(b => b.life > 0 && b.x > -40 && b.x < this.width + 40 && b.y > -40 && b.y < this.height + 40);

    for (const pickup of this.pickups) {
      pickup.life -= dt; pickup.phase += dt * 4;
      const dx = this.player.x - pickup.x, dy = this.player.y - pickup.y;
      const dist = Math.hypot(dx, dy) || 1;
      if (dist < this.player.magnet) { pickup.vx += dx / dist * 700 * dt; pickup.vy += dy / dist * 700 * dt; }
      pickup.vx *= Math.pow(0.94, dt * 60); pickup.vy *= Math.pow(0.94, dt * 60);
      pickup.x += pickup.vx * dt; pickup.y += pickup.vy * dt;
      if (dist < this.player.radius + 10) {
        pickup.life = 0;
        this.player.energy = Math.min(this.player.maxEnergy, this.player.energy + 16);
        this.score += Math.round(25 * this.combo);
        this.audio.pickup();
      }
    }
    this.pickups = this.pickups.filter(p => p.life > 0);
  }

  updateEffects(dt) {
    for (const particle of this.particles) {
      particle.px = particle.x; particle.py = particle.y;
      particle.x += particle.vx * dt; particle.y += particle.vy * dt;
      particle.vx *= Math.pow(particle.drag, dt * 60); particle.vy *= Math.pow(particle.drag, dt * 60);
      particle.life -= dt;
    }
    this.particles = this.particles.filter(p => p.life > 0);
    for (const ring of this.rings) { ring.life -= dt; ring.radius += ring.maxRadius / ring.maxLife * dt; }
    this.rings = this.rings.filter(r => r.life > 0);
    this.shake = Math.max(0, this.shake - dt * 30);
    this.flash = Math.max(0, this.flash - dt * 2.6);
    this.waveBanner = Math.max(0, this.waveBanner - dt);
    if (this.comboTimer > 0) this.comboTimer -= dt;
    else this.combo = Math.max(1, this.combo - dt * 1.5);
  }

  updateWave(dt) {
    if (this.spawned >= this.waveTarget && this.enemies.length === 0) {
      if (!this.bossSpawned) {
        this.bossTimer -= dt;
        if (this.bossTimer <= 0) this.spawnBoss();
        return;
      }
      if (this.bossDefeated) {
        this.waveTransition += dt;
        if (this.waveTransition > 1.25) {
          this.waveTransition = -999;
          this.finishMission();
        }
      }
    }
  }

  finishMission() {
    const accuracy = this.missionShots > 0 ? this.missionHits / this.missionShots : 0;
    const time = Math.max(1, this.elapsed - this.missionStartedAt);
    const speedBonus = Math.max(0, 1 - time / (85 + this.wave * 8));
    const bonus = Math.round((300 + this.wave * 95) * this.difficulty.score * (0.55 + accuracy * 0.3 + speedBonus * 0.15));
    this.score += bonus;
    this.pendingMissionReport = {
      sector: this.wave,
      time,
      accuracy,
      damageTaken: this.missionDamageTaken,
      kills: this.kills - this.missionStartKills,
      maxCombo: this.maxCombo,
      boss: this.lastBossName || 'COMANDANTE',
      bonus,
      difficulty: this.difficulty.name,
      runMode: this.runMode,
    };
    this.mode = 'report';
    this.pointer.down = false;
    if (this.onMissionReport) this.onMissionReport(this.pendingMissionReport);
    else this.continueAfterMissionReport();
  }

  continueAfterMissionReport() {
    if (this.mode !== 'report') return;
    this.pendingMissionReport = null;
    if (this.runMode === 'bossrush' || this.wave % CONFIG.upgradeEvery === 0) this.chooseUpgrades();
    else this.beginNextWave();
  }

  destroyEnemy(enemy) {
    const index = this.enemies.indexOf(enemy);
    if (index === -1) return;
    this.enemies.splice(index, 1);
    if (enemy.boss) this.bossDefeated = true;
    if (enemy.boss) this.lastBossName = enemy.bossName;
    this.kills++;
    this.combo = Math.min(8, this.combo + 0.25);
    this.maxCombo = Math.max(this.maxCombo, this.combo);
    this.runMaxCombo = Math.max(this.runMaxCombo, this.combo);
    this.comboTimer = CONFIG.comboWindow;
    this.score += Math.round(enemy.score * this.combo);
    this.player.energy = Math.min(this.player.maxEnergy, this.player.energy + (enemy.boss ? 28 : 3));
    if (!enemy.boss && Math.random() < 0.34) this.pickups.push({ x: enemy.x, y: enemy.y, vx: rand(-45, 45), vy: rand(-45, 45), life: 7, phase: 0 });
    this.burst(enemy.x, enemy.y, enemy.color, enemy.boss ? 60 : enemy.type === 'brute' ? 30 : 14);
    this.rings.push({ x: enemy.x, y: enemy.y, radius: enemy.radius, maxRadius: enemy.radius * 4, life: 0.4, maxLife: 0.4, color: enemy.color });
    this.audio.kill();
    this.shake = Math.max(this.shake, enemy.boss ? 18 : enemy.type === 'brute' ? 12 : 4);
    if (enemy.boss) this.ui.toast(`COMANDANTE ABATIDO // +${Math.round(enemy.score * this.combo)}`);
  }

  damagePlayer(amount, x, y) {
    const p = this.player;
    if (p.shieldActive && p.energy > 0) {
      amount *= 1 - CONFIG.player.shieldDamageReduction;
      p.energy = Math.max(0, p.energy - amount * 1.4);
      this.rings.push({ x: p.x, y: p.y, radius: 29, maxRadius: 62, life: 0.24, maxLife: 0.24, color: '#9ffcff' });
    }
    this.missionDamageTaken += amount;
    p.health -= amount;
    p.invulnerable = 0.65;
    this.combo = 1;
    this.comboTimer = 0;
    this.audio.hit();
    this.flash = 0.32;
    this.shake = 14;
    this.burst(p.x, p.y, '#6ff8ff', 18);
    const away = normalize(p.x - x, p.y - y);
    p.vx += away.x * 260; p.vy += away.y * 260;
    if (p.health <= 0) this.gameOver();
  }

  gameOver() {
    this.mode = 'gameover';
    this.pointer.down = false;
    this.burst(this.player.x, this.player.y, '#ffffff', 55);
    this.rings.push({ x: this.player.x, y: this.player.y, radius: 10, maxRadius: 520, life: 1.2, maxLife: 1.2, color: '#75f7ff' });
    const result = {
      clientRunId: crypto.randomUUID(), mode: this.runMode, difficulty: this.difficulty.id,
      score: Math.round(this.score), sector: this.wave, kills: this.kills, bestCombo: this.runMaxCombo,
      durationMs: Math.max(0, Math.round((this.elapsed - this.runStartedAt) * 1000)),
    };
    setTimeout(async () => {
      let best = result.score;
      try { best = await this.onGameOver?.(result) ?? best; } catch { /* la pantalla sigue disponible sin red */ }
      this.ui.showGameOver(result.score, result.sector, result.kills, best);
    }, 480);
  }

  burst(x, y, color, count) {
    const adjustedCount = Math.max(1, Math.round(count * this.settings.particles));
    for (let i = 0; i < adjustedCount; i++) this.particles.push(makeParticle(x, y, color));
  }

  updateHud() {
    this.ui.updateHud({
      score: this.score, wave: this.wave, combo: this.combo,
      health: this.player.health / this.player.maxHealth,
      healthValue: this.player.health,
      energy: this.player.energy / this.player.maxEnergy,
      energyValue: this.player.energy,
      shield: this.player.shieldActive,
      dash: 1 - this.player.dashReady / this.player.dashCooldown,
      nova: this.player.energy / CONFIG.player.novaCost,
    });
  }

  loop(now) {
    const dt = Math.min((now - this.lastTime) / 1000, 0.05);
    this.lastTime = now;
    this.update(dt);
    this.render();
    requestAnimationFrame(this.loop);
  }

  advanceTime(ms) {
    const steps = Math.max(1, Math.round(ms / (1000 / 60)));
    for (let i = 0; i < steps; i++) this.update(1 / 60);
    this.render();
  }

  render() {
    const ctx = this.ctx;
    ctx.save();
    ctx.clearRect(0, 0, this.width, this.height);
    this.drawBackdrop(ctx);
    const shakeAmount = this.settings.reducedMotion ? 0 : this.shake * this.settings.shake;
    const shakeX = shakeAmount ? rand(-shakeAmount, shakeAmount) : 0;
    const shakeY = shakeAmount ? rand(-shakeAmount, shakeAmount) : 0;
    ctx.translate(shakeX, shakeY);
    if (this.player) {
      this.drawPickups(ctx);
      this.drawProjectiles(ctx);
      this.drawAsteroids(ctx);
      this.drawEnemies(ctx);
      this.drawOffscreenIndicators(ctx);
      this.drawParticles(ctx);
      this.drawDrone(ctx);
      this.drawPlayer(ctx);
      this.drawRings(ctx);
      if (this.waveBanner > 0) this.drawWaveBanner(ctx);
    }
    ctx.restore();
    if (this.flash > 0 && this.settings.flashes > 0) {
      ctx.fillStyle = `rgba(125, 245, 255, ${this.flash * 0.22 * this.settings.flashes})`;
      ctx.fillRect(0, 0, this.width, this.height);
    }
  }

  drawBackdrop(ctx) {
    const gradient = ctx.createRadialGradient(this.width * 0.48, this.height * 0.45, 0, this.width * 0.48, this.height * 0.45, Math.max(this.width, this.height));
    gradient.addColorStop(0, '#0b1530'); gradient.addColorStop(0.38, '#07101e'); gradient.addColorStop(1, '#02050c');
    ctx.fillStyle = gradient; ctx.fillRect(0, 0, this.width, this.height);
    ctx.save();
    for (const nebula of this.nebulae) {
      const glow = ctx.createRadialGradient(nebula.x, nebula.y, 0, nebula.x, nebula.y, nebula.radius);
      glow.addColorStop(0, `rgba(${nebula.color}, ${nebula.alpha})`); glow.addColorStop(1, `rgba(${nebula.color}, 0)`);
      ctx.fillStyle = glow; ctx.fillRect(nebula.x - nebula.radius, nebula.y - nebula.radius, nebula.radius * 2, nebula.radius * 2);
    }
    for (const star of this.stars) {
      const offsetX = this.player ? -this.player.vx * star.depth * 0.012 : 0;
      const offsetY = this.player ? -this.player.vy * star.depth * 0.012 : 0;
      const alpha = 0.28 + Math.sin(this.elapsed * (1 + star.depth) + star.phase) * 0.18 + star.depth * 0.45;
      ctx.fillStyle = `rgba(190, 225, 255, ${alpha})`;
      ctx.fillRect((star.x + offsetX + this.width) % this.width, (star.y + offsetY + this.height) % this.height, star.size, star.size);
    }
    ctx.strokeStyle = 'rgba(87, 150, 210, 0.035)'; ctx.lineWidth = 1;
    const grid = 90;
    const ox = this.player ? (-this.player.x * 0.025) % grid : 0;
    const oy = this.player ? (-this.player.y * 0.025) % grid : 0;
    for (let x = ox; x < this.width; x += grid) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, this.height); ctx.stroke(); }
    for (let y = oy; y < this.height; y += grid) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(this.width, y); ctx.stroke(); }
    ctx.restore();
  }

  drawAsteroids(ctx) {
    for (const asteroid of this.asteroids) {
      ctx.save();
      ctx.translate(asteroid.x, asteroid.y);
      ctx.rotate(asteroid.rotation);
      ctx.shadowColor = '#8fb8c9';
      ctx.shadowBlur = 18;
      const rock = ctx.createRadialGradient(-asteroid.radius * 0.28, -asteroid.radius * 0.32, asteroid.radius * 0.08, 0, 0, asteroid.radius);
      rock.addColorStop(0, '#a9b5ba');
      rock.addColorStop(0.32, '#59666d');
      rock.addColorStop(0.72, '#27333b');
      rock.addColorStop(1, '#111a21');
      ctx.fillStyle = rock;
      ctx.strokeStyle = 'rgba(185, 225, 235, .62)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      asteroid.points.forEach((radius, index) => {
        const angle = index / asteroid.points.length * TAU;
        const x = Math.cos(angle) * radius;
        const y = Math.sin(angle) * radius;
        if (index === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      });
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.shadowBlur = 0;
      for (const crater of asteroid.craters) {
        const x = Math.cos(crater.angle) * crater.distance;
        const y = Math.sin(crater.angle) * crater.distance;
        const craterFill = ctx.createRadialGradient(x - crater.radius * .25, y - crater.radius * .25, 1, x, y, crater.radius);
        craterFill.addColorStop(0, 'rgba(10, 17, 22, .8)');
        craterFill.addColorStop(.7, 'rgba(34, 45, 52, .72)');
        craterFill.addColorStop(1, 'rgba(170, 194, 201, .25)');
        ctx.fillStyle = craterFill;
        ctx.beginPath(); ctx.ellipse(x, y, crater.radius, crater.radius * .7, crater.angle, 0, TAU); ctx.fill();
      }
      ctx.strokeStyle = 'rgba(112, 233, 255, .22)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(0, 0, asteroid.radius + 5, -.7, .45); ctx.stroke();
      ctx.restore();
    }
  }

  drawDrone(ctx) {
    const drone = this.drone;
    if (!drone) return;
    if (drone.beam) {
      ctx.save(); ctx.globalAlpha = Math.min(1, drone.beam.life * 10);
      ctx.strokeStyle = '#65ffff'; ctx.shadowColor = '#44f7ff'; ctx.shadowBlur = 18; ctx.lineCap = 'round'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(drone.x, drone.y); ctx.lineTo(drone.beam.x, drone.beam.y); ctx.stroke();
      ctx.strokeStyle = '#efffff'; ctx.shadowBlur = 4; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(drone.x, drone.y); ctx.lineTo(drone.beam.x, drone.beam.y); ctx.stroke(); ctx.restore();
    }
    ctx.save(); ctx.translate(drone.x, drone.y); ctx.rotate(drone.angle + Math.PI / 2);
    const pulse = 0.65 + Math.sin(this.elapsed * 8) * .2;
    ctx.shadowColor = '#4ff6ff'; ctx.shadowBlur = drone.pulse > 0 ? 24 : 13;
    ctx.fillStyle = '#263740'; ctx.strokeStyle = '#bffaff'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(0, -12); ctx.lineTo(10, 5); ctx.lineTo(4, 9); ctx.lineTo(0, 6); ctx.lineTo(-4, 9); ctx.lineTo(-10, 5); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#76ffff'; ctx.globalAlpha = pulse; ctx.beginPath(); ctx.arc(0, 0, 3.5, 0, TAU); ctx.fill();
    ctx.globalAlpha = 1; ctx.strokeStyle = 'rgba(102, 250, 255, .55)';
    ctx.beginPath(); ctx.arc(0, 0, 14 + Math.sin(this.elapsed * 3) * 1.5, 0, TAU); ctx.stroke();
    ctx.restore();
  }

  drawPlayer(ctx) {
    const p = this.player;

    if (p.shieldActive) {
      const pulse = 1 + Math.sin(this.elapsed * 9) * 0.035;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.scale(pulse, pulse);
      const shieldGlow = ctx.createRadialGradient(0, 0, 22, 0, 0, 51);
      shieldGlow.addColorStop(0, 'rgba(72, 235, 255, 0.02)');
      shieldGlow.addColorStop(0.78, 'rgba(72, 235, 255, 0.08)');
      shieldGlow.addColorStop(1, 'rgba(125, 249, 255, 0.22)');
      ctx.fillStyle = shieldGlow;
      ctx.beginPath(); ctx.arc(0, 0, 51, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(145, 251, 255, .78)'; ctx.lineWidth = 1.25;
      ctx.shadowColor = '#55efff'; ctx.shadowBlur = 16;
      for (let i = 0; i < 6; i++) {
        const start = i / 6 * TAU + this.elapsed * 0.35;
        ctx.beginPath(); ctx.arc(0, 0, 48, start, start + 0.58); ctx.stroke();
      }
      ctx.restore();
    }

    if ((p.thrusting || p.dashTimer > 0) && p.trail.length > 2) {
      ctx.save();
      ctx.lineCap = 'round';
      ctx.shadowColor = '#58ecff';
      ctx.shadowBlur = p.dashTimer > 0 ? 18 : 10;
      const trailCount = Math.min(p.trail.length - 1, p.dashTimer > 0 ? 34 : 31);
      for (const offset of [-7.5, 7.5]) {
        for (let i = 0; i < trailCount; i++) {
          const current = p.trail[i];
          const next = p.trail[i + 1];
          const fade = 1 - i / trailCount;
          const cx = current.x - Math.cos(current.angle) * 24 + Math.cos(current.angle + Math.PI / 2) * offset;
          const cy = current.y - Math.sin(current.angle) * 24 + Math.sin(current.angle + Math.PI / 2) * offset;
          const nx = next.x - Math.cos(next.angle) * 24 + Math.cos(next.angle + Math.PI / 2) * offset;
          const ny = next.y - Math.sin(next.angle) * 24 + Math.sin(next.angle + Math.PI / 2) * offset;
          ctx.globalAlpha = fade * (p.dashTimer > 0 ? 0.78 : 0.66);
          ctx.strokeStyle = i % 3 === 0 ? '#9bffff' : '#55dfff';
          ctx.lineWidth = 0.7 + fade * (p.dashTimer > 0 ? 4.5 : 3.2);
          ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(nx, ny); ctx.stroke();
        }
      }
      ctx.restore();
    }

    for (let i = p.trail.length - 1; i >= 0; i--) {
      const ghost = p.trail[i];
      if (p.dashTimer <= 0 || ghost.life <= 0 || i % 3) continue;
      ctx.save(); ctx.translate(ghost.x, ghost.y); ctx.rotate(ghost.angle + Math.PI / 2);
      ctx.globalAlpha = Math.max(0, ghost.life) * 1.45;
      ctx.fillStyle = '#4de8ff';
      ctx.beginPath(); ctx.moveTo(0, -43); ctx.lineTo(9, -10); ctx.lineTo(29, 10); ctx.lineTo(12, 13); ctx.lineTo(8, 25); ctx.lineTo(-8, 25); ctx.lineTo(-12, 13); ctx.lineTo(-29, 10); ctx.lineTo(-9, -10); ctx.closePath(); ctx.fill();
      ctx.restore();
    }

    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.angle + Math.PI / 2);
    ctx.transform(1, 0, p.bank * 0.075, 1, 0, 0);
    const engineLength = (p.thrusting ? 52 : 17) * rand(0.82, 1.16) + (p.dashTimer > 0 ? 28 : 0);
    for (const engineX of [-7.5, 7.5]) {
      const plume = ctx.createLinearGradient(engineX, 19, engineX, 19 + engineLength);
      plume.addColorStop(0, 'rgba(255,255,255,.98)'); plume.addColorStop(0.16, 'rgba(92,245,255,.95)'); plume.addColorStop(0.52, 'rgba(77,111,255,.55)'); plume.addColorStop(1, 'rgba(48,74,255,0)');
      ctx.fillStyle = plume; ctx.shadowColor = '#45eaff'; ctx.shadowBlur = 15;
      ctx.beginPath(); ctx.moveTo(engineX - 3.5, 19); ctx.quadraticCurveTo(engineX, 20 + engineLength, engineX + 3.5, 19); ctx.closePath(); ctx.fill();
    }

    ctx.shadowColor = '#4feaff'; ctx.shadowBlur = p.invulnerable > 0 ? 30 : 12;
    const wing = ctx.createLinearGradient(-31, -25, 30, 25);
    wing.addColorStop(0, '#d6dce0'); wing.addColorStop(0.18, '#8d9aa3'); wing.addColorStop(0.43, '#45535e'); wing.addColorStop(0.64, '#9ba7ae'); wing.addColorStop(1, '#26323c');
    ctx.fillStyle = wing; ctx.strokeStyle = '#d7f7fa'; ctx.lineWidth = 1.05;
    ctx.beginPath();
    ctx.moveTo(0, -41); ctx.lineTo(9, -11); ctx.lineTo(30, 8); ctx.lineTo(27, 18); ctx.lineTo(12, 13); ctx.lineTo(9, 26); ctx.lineTo(0, 22);
    ctx.lineTo(-9, 26); ctx.lineTo(-12, 13); ctx.lineTo(-27, 18); ctx.lineTo(-30, 8); ctx.lineTo(-9, -11); ctx.closePath(); ctx.fill(); ctx.stroke();

    ctx.shadowBlur = 5;
    const innerWing = ctx.createLinearGradient(-24, -9, 24, 19);
    innerWing.addColorStop(0, 'rgba(239, 247, 249, .66)'); innerWing.addColorStop(0.46, 'rgba(55, 69, 78, .24)'); innerWing.addColorStop(1, 'rgba(178, 191, 198, .5)');
    ctx.fillStyle = innerWing; ctx.strokeStyle = 'rgba(204, 242, 245, .55)'; ctx.lineWidth = .75;
    ctx.beginPath(); ctx.moveTo(-8, -9); ctx.lineTo(-27, 10); ctx.lineTo(-13, 8); ctx.lineTo(-8, 20); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(8, -9); ctx.lineTo(27, 10); ctx.lineTo(13, 8); ctx.lineTo(8, 20); ctx.closePath(); ctx.fill(); ctx.stroke();

    // 1. Pods de cañón articulados con dos tramos de titanio.
    for (const side of [-1, 1]) {
      ctx.save(); ctx.translate(side * 20.5, 5.5);
      ctx.fillStyle = '#35434d'; ctx.strokeStyle = '#b9d8dd'; ctx.lineWidth = .7;
      ctx.beginPath(); ctx.roundRect(-3.8, -10, 7.6, 17, 2.8); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#9facb3'; ctx.fillRect(-2.25, -15, 4.5, 7);
      ctx.fillStyle = '#101a21'; ctx.fillRect(-1.25, -17.5, 2.5, 4.5);
      ctx.fillStyle = '#7df8ff'; ctx.shadowColor = '#5cefff'; ctx.shadowBlur = 7;
      ctx.fillRect(-1, -17.8, 2, 1.2);
      ctx.restore();
    }

    const fuselage = ctx.createLinearGradient(-10, -35, 12, 24);
    fuselage.addColorStop(0, '#ffffff'); fuselage.addColorStop(0.16, '#c9d0d4'); fuselage.addColorStop(0.38, '#7c8992'); fuselage.addColorStop(0.62, '#d2d7da'); fuselage.addColorStop(0.82, '#56636c'); fuselage.addColorStop(1, '#202b34');
    ctx.fillStyle = fuselage; ctx.strokeStyle = '#ecffff'; ctx.lineWidth = 1.05;
    ctx.beginPath(); ctx.moveTo(0, -46); ctx.quadraticCurveTo(9, -28, 10, 6); ctx.lineTo(8, 23); ctx.lineTo(-8, 23); ctx.lineTo(-10, 6); ctx.quadraticCurveTo(-9, -28, 0, -46); ctx.closePath(); ctx.fill(); ctx.stroke();

    ctx.fillStyle = '#030a10'; ctx.strokeStyle = '#9ef7ff'; ctx.shadowColor = '#44e4ff'; ctx.shadowBlur = 10;
    ctx.beginPath(); ctx.moveTo(0, -32); ctx.quadraticCurveTo(7.5, -20, 6.5, 3); ctx.quadraticCurveTo(0, 10, -6.5, 3); ctx.quadraticCurveTo(-7.5, -20, 0, -32); ctx.fill(); ctx.stroke();
    const canopy = ctx.createLinearGradient(-4, -28, 5, 5);
    canopy.addColorStop(0, '#dfffff'); canopy.addColorStop(0.16, '#73efff'); canopy.addColorStop(0.42, '#177e9e'); canopy.addColorStop(0.72, '#0a425c'); canopy.addColorStop(1, '#021926');
    ctx.fillStyle = canopy; ctx.beginPath(); ctx.moveTo(0, -29); ctx.quadraticCurveTo(5.5, -18, 5, 1); ctx.quadraticCurveTo(0, 7, -5, 1); ctx.quadraticCurveTo(-5.5, -18, 0, -29); ctx.fill();

    // 2. Cabina con asiento, silueta del piloto y HUD holográfico.
    ctx.save(); ctx.globalAlpha = .8;
    ctx.fillStyle = '#071721'; ctx.beginPath(); ctx.ellipse(0, -7, 3.2, 7, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#bce9ed'; ctx.beginPath(); ctx.arc(0, -13, 2.2, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#7effe9'; ctx.shadowColor = '#5affde'; ctx.shadowBlur = 6; ctx.lineWidth = .55;
    ctx.beginPath(); ctx.moveTo(-3.8, -5); ctx.lineTo(0, -2); ctx.lineTo(3.8, -5); ctx.moveTo(-2.7, -3.4); ctx.lineTo(2.7, -3.4); ctx.stroke();
    ctx.restore();
    ctx.strokeStyle = 'rgba(218, 254, 255, .72)'; ctx.lineWidth = .65; ctx.shadowBlur = 4;
    ctx.beginPath(); ctx.moveTo(0, -27); ctx.lineTo(0, 5); ctx.moveTo(-4.8, -10); ctx.quadraticCurveTo(0, -7, 4.8, -10); ctx.stroke();
    ctx.fillStyle = 'rgba(224, 255, 255, .75)'; ctx.beginPath(); ctx.ellipse(-2.4, -21, 1.2, 5.5, -0.2, 0, TAU); ctx.fill();

    ctx.shadowBlur = 8; ctx.strokeStyle = 'rgba(133, 239, 247, .75)'; ctx.lineWidth = .8;
    ctx.beginPath(); ctx.moveTo(-7, 8); ctx.lineTo(-4, 20); ctx.lineTo(4, 20); ctx.lineTo(7, 8); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-23, 8); ctx.lineTo(-15, 7); ctx.moveTo(23, 8); ctx.lineTo(15, 7); ctx.stroke();
    ctx.fillStyle = '#d8feff'; ctx.fillRect(-26, 9, 5, 1.4); ctx.fillRect(21, 9, 5, 1.4);

    // 3. Paneles grabados y micro-remaches sobre el fuselaje.
    ctx.strokeStyle = 'rgba(23, 38, 48, .72)'; ctx.lineWidth = .55; ctx.shadowBlur = 0;
    ctx.beginPath(); ctx.moveTo(-8.2, -1); ctx.lineTo(-4, 3); ctx.lineTo(-5.5, 11); ctx.moveTo(8.2, -1); ctx.lineTo(4, 3); ctx.lineTo(5.5, 11); ctx.stroke();
    ctx.fillStyle = 'rgba(220, 245, 247, .7)';
    for (const [rx, ry] of [[-8,-2],[8,-2],[-7,6],[7,6],[-5,16],[5,16],[-18,10],[18,10]]) {
      ctx.beginPath(); ctx.arc(rx, ry, .55, 0, TAU); ctx.fill();
    }

    // 4. Tobera doble con anillos de turbina animados.
    const turbinePulse = .55 + (Math.sin(this.elapsed * 11) + 1) * .2;
    for (const engineX of [-7.5, 7.5]) {
      ctx.strokeStyle = '#b8d9df'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.ellipse(engineX, 20.5, 4.4, 2.3, 0, 0, TAU); ctx.stroke();
      ctx.globalAlpha = turbinePulse; ctx.strokeStyle = '#62f7ff'; ctx.shadowColor = '#40ebff'; ctx.shadowBlur = 9;
      ctx.beginPath(); ctx.ellipse(engineX, 20.5, 2.5, 1.15, 0, this.elapsed * 5, this.elapsed * 5 + Math.PI * 1.35); ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // 5. Banda de energía y brillo móvil que recorre el titanio.
    const glint = ((this.elapsed * 22) % 50) - 25;
    const energyGlow = .48 + Math.sin(this.elapsed * 6) * .22;
    ctx.strokeStyle = `rgba(101, 244, 255, ${energyGlow})`; ctx.lineWidth = 1; ctx.shadowColor = '#55eaff'; ctx.shadowBlur = 8;
    ctx.beginPath(); ctx.moveTo(-8.5, 3); ctx.lineTo(-12, 11); ctx.lineTo(-22, 13); ctx.moveTo(8.5, 3); ctx.lineTo(12, 11); ctx.lineTo(22, 13); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.42)'; ctx.shadowBlur = 5;
    ctx.beginPath(); ctx.moveTo(-24 + glint * .12, 7 + glint * .16); ctx.lineTo(-9 + glint * .12, 2 + glint * .16); ctx.stroke();

    const navPulse = 0.35 + (Math.sin(this.elapsed * 8) + 1) * 0.32;
    const statusPulse = 0.45 + (Math.sin(this.elapsed * 5 + 1.7) + 1) * 0.27;
    ctx.globalAlpha = navPulse; ctx.fillStyle = '#ff557c'; ctx.shadowColor = '#ff365f'; ctx.shadowBlur = 11;
    ctx.beginPath(); ctx.arc(-27, 15, 1.65, 0, TAU); ctx.fill();
    ctx.globalAlpha = 1; ctx.fillStyle = '#74ffff'; ctx.shadowColor = '#5cffff';
    ctx.beginPath(); ctx.arc(27, 15, 1.65, 0, TAU); ctx.fill();
    ctx.globalAlpha = statusPulse; ctx.fillStyle = '#b9ff72'; ctx.shadowColor = '#8dff41';
    for (const [lx, ly] of [[-6, 13], [6, 13], [-3, 18], [3, 18]]) { ctx.beginPath(); ctx.arc(lx, ly, .85, 0, TAU); ctx.fill(); }
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  drawEnemies(ctx) {
    for (const e of this.enemies) {
      if (e.boss) {
        this.drawBoss(ctx, e);
        continue;
      }
      ctx.save(); ctx.translate(e.x, e.y); ctx.rotate(e.angle + Math.PI / 2);
      ctx.shadowColor = e.color; ctx.shadowBlur = e.hit > 0 ? 28 : 12;
      ctx.strokeStyle = e.hit > 0 ? '#ffffff' : e.color; ctx.fillStyle = `${e.color}24`; ctx.lineWidth = 1.5;
      if (e.type === 'scout') {
        ctx.beginPath(); ctx.moveTo(0, -16); ctx.lineTo(12, 12); ctx.lineTo(0, 7); ctx.lineTo(-12, 12); ctx.closePath();
      } else if (e.type === 'striker') {
        ctx.beginPath(); ctx.moveTo(0, -20); ctx.lineTo(17, 2); ctx.lineTo(12, 17); ctx.lineTo(0, 10); ctx.lineTo(-12, 17); ctx.lineTo(-17, 2); ctx.closePath();
      } else if (e.type === 'sniper') {
        ctx.beginPath(); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; const r = i % 2 ? 10 : 17; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); } ctx.closePath();
      } else {
        ctx.beginPath(); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; const r = i % 2 ? 20 : 28; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); } ctx.closePath();
      }
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = e.hit > 0 ? '#fff' : e.color; ctx.shadowBlur = 18; ctx.beginPath(); ctx.arc(0, 1, e.type === 'brute' ? 7 : 4, 0, TAU); ctx.fill();
      ctx.restore();
      if (e.hp < e.maxHp) {
        const w = e.radius * 1.8;
        ctx.fillStyle = 'rgba(255,255,255,.1)'; ctx.fillRect(e.x - w / 2, e.y - e.radius - 10, w, 2);
        ctx.fillStyle = e.color; ctx.fillRect(e.x - w / 2, e.y - e.radius - 10, w * Math.max(0, e.hp / e.maxHp), 2);
      }
    }
  }

  drawOffscreenIndicators(ctx) {
    if (!this.settings.offscreenIndicators || !this.player) return;
    const margin = 24;
    for (const enemy of this.enemies) {
      if (enemy.x >= margin && enemy.x <= this.width - margin && enemy.y >= margin && enemy.y <= this.height - margin) continue;
      const angle = Math.atan2(enemy.y - this.player.y, enemy.x - this.player.x);
      const x = clamp(enemy.x, margin, this.width - margin);
      const y = clamp(enemy.y, margin, this.height - margin);
      ctx.save(); ctx.translate(x, y); ctx.rotate(angle);
      ctx.strokeStyle = enemy.color; ctx.fillStyle = `${enemy.color}33`; ctx.shadowColor = enemy.color; ctx.shadowBlur = 10; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(9, 0); ctx.lineTo(-6, -5); ctx.lineTo(-3, 0); ctx.lineTo(-6, 5); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
    }
  }

  drawBoss(ctx, boss) {
    const pulse = 0.72 + Math.sin(this.elapsed * 7 + boss.phase) * 0.22;
    const health = Math.max(0, boss.hp / boss.maxHp);
    ctx.save();
    ctx.translate(boss.x, boss.y);
    ctx.rotate(boss.angle + Math.PI / 2);
    ctx.shadowColor = boss.color;
    ctx.shadowBlur = boss.hit > 0 ? 34 : 20;
    ctx.strokeStyle = boss.hit > 0 ? '#fff' : boss.color;
    ctx.fillStyle = '#0b0d19';
    ctx.lineWidth = 2;

    if (boss.variant === 'mantis') {
      // Mantis Void: dos guadañas articuladas alrededor de un ojo descentrado.
      for (const side of [-1, 1]) {
        ctx.save(); ctx.scale(side, 1);
        ctx.beginPath(); ctx.moveTo(4, -28); ctx.lineTo(23, -15); ctx.lineTo(42, -30); ctx.lineTo(31, -3); ctx.lineTo(48, 16); ctx.lineTo(23, 9); ctx.lineTo(10, 27); ctx.lineTo(7, 5); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,200,231,.7)'; ctx.lineWidth = .8;
        ctx.beginPath(); ctx.moveTo(13, -15); ctx.lineTo(31, -21); ctx.moveTo(17, 3); ctx.lineTo(35, 12); ctx.stroke();
        ctx.restore();
      }
      ctx.beginPath(); ctx.moveTo(0, -37); ctx.lineTo(12, -7); ctx.lineTo(7, 30); ctx.lineTo(-11, 22); ctx.lineTo(-9, -12); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(2, -5, 4.5, 10, -.12, 0, TAU); ctx.fill();
      ctx.fillStyle = boss.color; ctx.beginPath(); ctx.ellipse(2, -7 + Math.sin(this.elapsed * 3) * 2, 2.1, 5.5, -.12, 0, TAU); ctx.fill();
    } else if (boss.variant === 'crown') {
      // Corona Hex: fortaleza hexagonal con corona rotatoria y seis espinas.
      ctx.save(); ctx.rotate(this.elapsed * .45 * boss.orbit);
      ctx.beginPath();
      for (let i = 0; i < 12; i++) {
        const a = i / 12 * TAU;
        const r = i % 2 ? 33 : 48;
        ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
      ctx.strokeStyle = 'rgba(255,226,178,.72)'; ctx.lineWidth = 1;
      ctx.beginPath(); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; ctx.moveTo(Math.cos(a) * 15, Math.sin(a) * 15); ctx.lineTo(Math.cos(a) * 35, Math.sin(a) * 35); } ctx.stroke();
      ctx.fillStyle = '#1b1110'; ctx.strokeStyle = boss.color; ctx.lineWidth = 2;
      ctx.beginPath(); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU - Math.PI / 2; ctx.lineTo(Math.cos(a) * 23, Math.sin(a) * 23); } ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fff4c4'; ctx.beginPath(); ctx.arc(0, 0, 7 + pulse * 2, 0, TAU); ctx.fill();
    } else {
      // Prisma Nulo: casco triangular imposible con fragmentos orbitales.
      ctx.beginPath(); ctx.moveTo(0, -48); ctx.lineTo(42, 31); ctx.lineTo(9, 19); ctx.lineTo(0, 37); ctx.lineTo(-11, 18); ctx.lineTo(-42, 31); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = 'rgba(223,205,255,.76)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(0, -31); ctx.lineTo(25, 20); ctx.lineTo(-25, 20); ctx.closePath(); ctx.stroke();
      ctx.save(); ctx.rotate(-this.elapsed * .7 * boss.orbit);
      for (let i = 0; i < 3; i++) {
        const a = i / 3 * TAU; const x = Math.cos(a) * 50; const y = Math.sin(a) * 50;
        ctx.save(); ctx.translate(x, y); ctx.rotate(a + this.elapsed);
        ctx.fillStyle = `${boss.color}66`; ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(6, 6); ctx.lineTo(-5, 3); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
      }
      ctx.restore();
      ctx.fillStyle = '#f6efff'; ctx.beginPath(); ctx.moveTo(0, -14); ctx.lineTo(9, 6); ctx.lineTo(0, 15); ctx.lineTo(-9, 6); ctx.closePath(); ctx.fill();
      ctx.fillStyle = boss.color; ctx.globalAlpha = pulse; ctx.beginPath(); ctx.arc(0, 4, 4, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
    }
    ctx.restore();

    const barWidth = Math.min(380, this.width * .38);
    const barX = (this.width - barWidth) / 2;
    const barY = 58;
    ctx.save(); ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(3,7,15,.82)'; ctx.strokeStyle = `${boss.color}88`; ctx.lineWidth = 1;
    ctx.fillRect(barX - 12, barY - 25, barWidth + 24, 47); ctx.strokeRect(barX - 12, barY - 25, barWidth + 24, 47);
    ctx.fillStyle = '#fff'; ctx.font = '600 11px Outfit, sans-serif'; ctx.fillText(`COMANDANTE // ${boss.bossName}`, this.width / 2, barY - 10);
    ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.fillRect(barX, barY, barWidth, 5);
    const bossGradient = ctx.createLinearGradient(barX, 0, barX + barWidth, 0); bossGradient.addColorStop(0, '#fff'); bossGradient.addColorStop(.2, boss.color); bossGradient.addColorStop(1, boss.color);
    ctx.fillStyle = bossGradient; ctx.shadowColor = boss.color; ctx.shadowBlur = 10; ctx.fillRect(barX, barY, barWidth * health, 5);
    ctx.restore();
  }

  drawProjectiles(ctx) {
    ctx.lineCap = 'round';
    for (const b of this.bullets) {
      const color = b.color || '#ff3b56';
      const core = b.coreColor || '#ffd7dc';
      const speed = Math.hypot(b.vx, b.vy) || 1;
      const length = b.beamLength || 58;
      const tailX = b.x - b.vx / speed * length;
      const tailY = b.y - b.vy / speed * length;
      ctx.globalAlpha = .34; ctx.strokeStyle = color; ctx.shadowColor = color; ctx.shadowBlur = 28; ctx.lineWidth = 10 + (b.powerLevel || 1);
      ctx.beginPath(); ctx.moveTo(tailX, tailY); ctx.lineTo(b.x, b.y); ctx.stroke();
      ctx.globalAlpha = .92; ctx.strokeStyle = color; ctx.shadowBlur = 20; ctx.lineWidth = 4.5 + (b.powerLevel || 1) * .35;
      ctx.beginPath(); ctx.moveTo(tailX, tailY); ctx.lineTo(b.x, b.y); ctx.stroke();
      ctx.globalAlpha = 1; ctx.strokeStyle = core; ctx.shadowBlur = 6; ctx.lineWidth = 1.35;
      ctx.beginPath(); ctx.moveTo(tailX, tailY); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
    for (const b of this.enemyBullets) {
      ctx.strokeStyle = b.color || '#ff688f'; ctx.shadowColor = b.color || '#ff315f'; ctx.shadowBlur = 12; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(b.px, b.py); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
    ctx.globalAlpha = 1; ctx.shadowBlur = 0;
  }

  drawParticles(ctx) {
    ctx.lineCap = 'round';
    for (const p of this.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.strokeStyle = p.color; ctx.lineWidth = p.size; ctx.beginPath(); ctx.moveTo(p.px, p.py); ctx.lineTo(p.x, p.y); ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  drawPickups(ctx) {
    for (const p of this.pickups) {
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.phase); ctx.strokeStyle = '#62f9ff'; ctx.shadowColor = '#48eeff'; ctx.shadowBlur = 18; ctx.lineWidth = 2;
      ctx.beginPath(); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; ctx.lineTo(Math.cos(a) * 8, Math.sin(a) * 8); } ctx.closePath(); ctx.stroke();
      ctx.fillStyle = '#d9ffff'; ctx.fillRect(-2, -2, 4, 4); ctx.restore();
    }
  }

  drawRings(ctx) {
    for (const ring of this.rings) {
      ctx.globalAlpha = ring.life / ring.maxLife; ctx.strokeStyle = ring.color; ctx.shadowColor = ring.color; ctx.shadowBlur = 16; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(ring.x, ring.y, ring.radius, 0, TAU); ctx.stroke();
    }
    ctx.globalAlpha = 1; ctx.shadowBlur = 0;
  }

  drawWaveBanner(ctx) {
    const alpha = Math.min(1, this.waveBanner * 1.4, (2.2 - this.waveBanner) * 2.2);
    ctx.globalAlpha = Math.max(0, alpha); ctx.textAlign = 'center';
    ctx.fillStyle = '#74f4ff'; ctx.font = '600 11px Outfit, sans-serif'; ctx.letterSpacing = '5px'; ctx.fillText('ENTRANDO EN', this.width / 2, this.height * 0.27);
    ctx.fillStyle = '#ffffff'; ctx.font = '200 54px Outfit, sans-serif'; ctx.fillText(`SECTOR ${String(this.wave).padStart(2, '0')}`, this.width / 2, this.height * 0.27 + 56);
    ctx.globalAlpha = 1;
  }

  textState() {
    const p = this.player;
    return JSON.stringify({
      coordinates: 'origin top-left; +x right; +y down; units are CSS pixels',
      mode: this.mode,
      runMode: this.runMode,
      difficulty: this.difficulty?.id,
      settings: { hudMode: this.settings.hudMode, autoFire: this.settings.autoFire, aimAssist: this.settings.aimAssist },
      missionReport: this.pendingMissionReport ? { ...this.pendingMissionReport, time: +this.pendingMissionReport.time.toFixed(1), accuracy: +this.pendingMissionReport.accuracy.toFixed(3), damageTaken: Math.round(this.pendingMissionReport.damageTaken) } : null,
      arena: { width: this.width, height: this.height },
      player: p ? { x: Math.round(p.x), y: Math.round(p.y), vx: Math.round(p.vx), vy: Math.round(p.vy), angle: +p.angle.toFixed(2), health: Math.round(p.health), maxHealth: p.maxHealth, energy: Math.round(p.energy), cannons: p.projectiles, drone: p.drone, shieldActive: p.shieldActive, thrusting: p.thrusting, braking: p.braking, dashCooldown: +p.dashReady.toFixed(2), invulnerable: +p.invulnerable.toFixed(2) } : null,
      wave: this.wave ?? 0, waveTarget: this.waveTarget ?? 0, spawned: this.spawned ?? 0,
      bossSpawned: this.bossSpawned ?? false, bossDefeated: this.bossDefeated ?? false,
      boss: (this.enemies ?? []).find(e => e.boss) ? (() => { const e = this.enemies.find(item => item.boss); return { name: e.bossName, variant: e.variant, intent: e.intent, hp: Math.round(e.hp), maxHp: e.maxHp, x: Math.round(e.x), y: Math.round(e.y) }; })() : null,
      activeSaveSlot: this.activeSaveSlot,
      score: this.score ?? 0, combo: +(this.combo ?? 1).toFixed(2), kills: this.kills ?? 0,
      enemies: (this.enemies ?? []).slice(0, 12).map(e => ({ type: e.type, intent: e.intent, x: Math.round(e.x), y: Math.round(e.y), hp: Math.round(e.hp) })),
      asteroids: (this.asteroids ?? []).map(asteroid => ({ x: Math.round(asteroid.x), y: Math.round(asteroid.y), radius: asteroid.radius })),
      drone: this.drone ? { x: Math.round(this.drone.x), y: Math.round(this.drone.y), defending: Boolean(this.drone.beam) } : null,
      playerBullets: this.bullets?.length ?? 0,
      playerLaser: this.bullets?.[0] ? { color: this.bullets[0].color, powerLevel: this.bullets[0].powerLevel, length: this.bullets[0].beamLength, source: this.bullets[0].source } : null,
      enemyBullets: this.enemyBullets?.length ?? 0, pickups: this.pickups?.length ?? 0,
    });
  }
}
