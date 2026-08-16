import { ENEMY_TYPES, TAU } from './config.js';

export const distanceSq = (a, b) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
export const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

export function makePlayer(x, y, config) {
  return {
    x, y, vx: 0, vy: 0, angle: -Math.PI / 2, radius: config.radius,
    health: config.maxHealth, maxHealth: config.maxHealth,
    energy: config.maxEnergy, maxEnergy: config.maxEnergy, energyRegen: 9,
    fireRate: config.fireRate, fireTimer: 0, damage: config.damage,
    bulletSpeed: config.bulletSpeed, projectiles: 2, pierce: 0, magnet: 95,
    dashCooldown: config.dashCooldown, dashTimer: 0, dashReady: 0, invulnerable: 0,
    shieldActive: false, thrusting: false, braking: false, thrustCharge: 0, bank: 0,
    drone: false, trail: [], upgrades: [],
  };
}

export function makeAsteroid(x, y, radius, seed = 1) {
  const points = Array.from({ length: 14 }, (_, index) => {
    const wobble = Math.sin(seed * 7.31 + index * 2.17) * 0.12 + Math.cos(seed * 3.07 + index * 4.11) * 0.07;
    return radius * (0.88 + wobble);
  });
  const craters = Array.from({ length: 5 }, (_, index) => ({
    angle: (index / 5) * TAU + seed * 0.73,
    distance: radius * (0.18 + (index % 3) * 0.16),
    radius: radius * (0.07 + (index % 2) * 0.035),
  }));
  return {
    id: `asteroid-${seed}`, x, y, vx: Math.cos(seed * 1.7) * 4, vy: Math.sin(seed * 2.3) * 3,
    radius, rotation: seed * 0.91, spin: (seed % 2 ? 1 : -1) * 0.035, points, craters,
  };
}

export function makeEnemy(type, x, y, wave) {
  const base = ENEMY_TYPES[type];
  const scale = 1 + (wave - 1) * 0.085;
  return {
    id: crypto.randomUUID(), type, x, y, vx: 0, vy: 0, angle: 0,
    radius: base.radius, hp: base.hp * scale, maxHp: base.hp * scale,
    speed: base.speed * Math.min(1.4, 1 + wave * 0.018), damage: base.damage,
    score: base.score, color: base.color, hit: 0, shootTimer: 0.8 + Math.random() * 1.4,
    orbit: Math.random() < 0.5 ? -1 : 1, phase: Math.random() * TAU,
    tacticOffset: Math.random() * 5, intent: 'interceptar',
  };
}

export function makeBoss(wave, x, y) {
  const variants = [
    { name: 'MANTIS VOID', variant: 'mantis', color: '#ff4f9a', radius: 39 },
    { name: 'CORONA HEX', variant: 'crown', color: '#ffb34f', radius: 42 },
    { name: 'PRISMA NULO', variant: 'prism', color: '#a873ff', radius: 40 },
  ];
  const design = variants[(wave - 1) % variants.length];
  const hp = 260 + wave * 72;
  return {
    id: crypto.randomUUID(), type: 'boss', boss: true, bossName: design.name,
    variant: design.variant, color: design.color, x, y, vx: 0, vy: 0, angle: Math.PI / 2,
    radius: design.radius, hp, maxHp: hp, speed: 78 + Math.min(34, wave * 3),
    damage: 24 + wave * 1.5, score: 1250 + wave * 240, hit: 0,
    shootTimer: 1.05, specialTimer: 3.4, dashTimer: 0,
    orbit: Math.random() < 0.5 ? -1 : 1, phase: Math.random() * TAU,
    tacticOffset: Math.random() * 4, intent: 'analizando piloto',
  };
}

export function makeParticle(x, y, color, options = {}) {
  const angle = options.angle ?? Math.random() * TAU;
  const speed = options.speed ?? 60 + Math.random() * 220;
  const life = options.life ?? 0.35 + Math.random() * 0.45;
  return {
    x, y, px: x, py: y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
    life, maxLife: life,
    size: options.size ?? 1 + Math.random() * 3, color, drag: options.drag ?? 0.94,
  };
}
