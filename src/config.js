export const TAU = Math.PI * 2;

export const CONFIG = {
  player: {
    radius: 16,
    acceleration: 790,
    launchBoost: 46,
    maxSpeed: 390,
    turnSpeed: 3.35,
    brakeStrength: 0.76,
    friction: 0.975,
    maxHealth: 100,
    maxEnergy: 100,
    fireRate: 0.24,
    bulletSpeed: 820,
    damage: 18,
    dashSpeed: 940,
    dashDuration: 0.16,
    dashCooldown: 1.35,
    novaCost: 80,
    shieldDrain: 14,
    shieldDamageReduction: 0.82,
  },
  arena: { padding: 34 },
  comboWindow: 2.8,
  upgradeEvery: 2,
};

export const ENEMY_TYPES = {
  scout: { radius: 13, hp: 26, speed: 145, damage: 14, score: 110, color: '#ff5e8a' },
  striker: { radius: 17, hp: 54, speed: 105, damage: 20, score: 220, color: '#ff9f4a' },
  sniper: { radius: 15, hp: 38, speed: 80, damage: 16, score: 280, color: '#b47aff' },
  brute: { radius: 25, hp: 150, speed: 54, damage: 30, score: 520, color: '#ff4d62' },
};

export const UPGRADES = [
  { id: 'rapid', icon: '⌁', name: 'CADENCIA VECTORIAL', desc: '+22% velocidad de disparo', apply: p => { p.fireRate *= 0.78; } },
  { id: 'damage', icon: '◇', name: 'MUNICIÓN DE FASE', desc: '+30% daño de bláster', apply: p => { p.damage *= 1.3; } },
  { id: 'hull', icon: '⬡', name: 'CASCO ADAPTATIVO', desc: '+30 de casco y reparación', apply: p => { p.maxHealth += 30; p.health = Math.min(p.maxHealth, p.health + 45); } },
  { id: 'twin', icon: '◈', name: 'CAÑÓN TRIDENTE', desc: 'Añade un tercer proyectil', apply: p => { p.projectiles = Math.min(3, p.projectiles + 1); } },
  { id: 'pierce', icon: '↟', name: 'PERFORACIÓN IÓNICA', desc: '+1 objetivo atravesado', apply: p => { p.pierce += 1; } },
  { id: 'reactor', icon: '◎', name: 'REACTOR DE NOVA', desc: '+30% recarga de núcleo', apply: p => { p.energyRegen *= 1.3; } },
  { id: 'magnet', icon: '⊹', name: 'CAMPO COLECTOR', desc: 'Absorción de energía ampliada', apply: p => { p.magnet += 70; } },
  { id: 'dash', icon: '»', name: 'IMPULSO CUÁNTICO', desc: '-25% recarga de impulso', apply: p => { p.dashCooldown *= 0.75; } },
  { id: 'drone', icon: '✦', name: 'DRON CENTINELA', desc: 'Escolta autónoma: intercepta ataques y abre fuego', unique: true, apply: p => { p.drone = true; } },
];
