export const SETTINGS_KEY = 'spacewars-settings-v1';
export const PROFILE_KEY = 'spacewars-pilot-profile-v1';

export const DEFAULT_SETTINGS = Object.freeze({
  masterVolume: 0.8,
  shake: 0.8,
  particles: 1,
  flashes: 0.75,
  aimAssist: 0.12,
  autoFire: false,
  offscreenIndicators: true,
  hudMode: 'full',
  reducedMotion: false,
});

export const DIFFICULTIES = Object.freeze({
  cadet: { id: 'cadet', name: 'CADETE', enemySpeed: 0.86, enemyDamage: 0.72, projectileSpeed: 0.82, recovery: 1.35, score: 0.85 },
  pilot: { id: 'pilot', name: 'PILOTO', enemySpeed: 1, enemyDamage: 1, projectileSpeed: 1, recovery: 1, score: 1 },
  ace: { id: 'ace', name: 'AS', enemySpeed: 1.14, enemyDamage: 1.24, projectileSpeed: 1.2, recovery: 0.72, score: 1.4 },
});

const safeObject = (key, fallback) => {
  try {
    const value = JSON.parse(localStorage.getItem(key) || 'null');
    return value && typeof value === 'object' ? value : fallback;
  } catch {
    return fallback;
  }
};

export function loadSettings() {
  const stored = safeObject(SETTINGS_KEY, {});
  return {
    ...DEFAULT_SETTINGS,
    ...stored,
    masterVolume: Math.max(0, Math.min(1, Number(stored.masterVolume ?? DEFAULT_SETTINGS.masterVolume))),
    shake: Math.max(0, Math.min(1, Number(stored.shake ?? DEFAULT_SETTINGS.shake))),
    particles: Math.max(0.25, Math.min(1.5, Number(stored.particles ?? DEFAULT_SETTINGS.particles))),
    flashes: Math.max(0, Math.min(1, Number(stored.flashes ?? DEFAULT_SETTINGS.flashes))),
    aimAssist: Math.max(0, Math.min(0.35, Number(stored.aimAssist ?? DEFAULT_SETTINGS.aimAssist))),
    hudMode: ['full', 'compact', 'minimal'].includes(stored.hudMode) ? stored.hudMode : DEFAULT_SETTINGS.hudMode,
    autoFire: Boolean(stored.autoFire),
    offscreenIndicators: stored.offscreenIndicators !== false,
    reducedMotion: Boolean(stored.reducedMotion),
  };
}

export function saveSettings(settings) {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
}

export function loadProfile() {
  return {
    runs: 0, totalKills: 0, bosses: 0, totalScore: 0, bestSector: 0, bestCombo: 1,
    ...safeObject(PROFILE_KEY, {}),
  };
}

export function saveProfile(profile) {
  localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
}
