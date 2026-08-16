export const STORAGE_KEY = 'spacewars-save-slots-v1';
export const PLAYER_ID_KEY = 'spacewars-player-id-v1';
export const MIGRATION_KEY = 'spacewars-sqlite-migrated-v1';
const PROFILE_KEY = 'spacewars-pilot-profile-v1';
const PENDING_KEY = 'spacewars-sqlite-pending-v1';
const SLOT_COUNT = 3;

const emptySlots = () => Array.from({ length: SLOT_COUNT }, () => null);
const fallbackProfile = () => ({ displayName: 'PILOTO', runs: 0, totalKills: 0, bosses: 0, totalScore: 0, bestScore: 0, bestSector: 0, bestCombo: 1 });

function readJson(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key) || '') || fallback; } catch { return fallback; }
}

function readLocalSlots() {
  const slots = readJson(STORAGE_KEY, []);
  return emptySlots().map((_, index) => slots[index]?.data ? slots[index] : null);
}

function readPending() {
  const pending = readJson(PENDING_KEY, {});
  return pending && typeof pending === 'object' ? pending : {};
}

function getPlayerId() {
  let id = localStorage.getItem(PLAYER_ID_KEY);
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem(PLAYER_ID_KEY, id);
  }
  return id;
}

export class SaveSystem {
  constructor() {
    this.playerId = getPlayerId();
    this.slots = readLocalSlots();
    this.profile = { ...fallbackProfile(), ...readJson(PROFILE_KEY, {}) };
    this.remoteAvailable = false;
    this.ready = this.initialize();
  }

  persistLocal() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(this.slots));
    localStorage.setItem(PROFILE_KEY, JSON.stringify(this.profile));
  }

  updatePending(change) {
    const pending = { ...readPending(), ...change };
    Object.entries(pending).forEach(([key, value]) => { if (value == null) delete pending[key]; });
    if (pending.slots && !Object.keys(pending.slots).length) delete pending.slots;
    if (Object.keys(pending).length) localStorage.setItem(PENDING_KEY, JSON.stringify(pending));
    else localStorage.removeItem(PENDING_KEY);
  }

  async request(path, options = {}) {
    let lastError;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const response = await fetch(`/api${path}`, {
          ...options,
          headers: { 'content-type': 'application/json', 'x-player-id': this.playerId, ...options.headers },
        });
        if (response.ok) return response.status === 204 ? null : response.json();
        const payload = await response.json().catch(() => ({}));
        lastError = new Error(payload.error || `Error de persistencia (${response.status})`);
        if (response.status < 500) throw lastError;
      } catch (error) {
        lastError = error;
        if (attempt === 1) throw error;
      }
      await new Promise(resolve => setTimeout(resolve, 250));
    }
    throw lastError;
  }

  async initialize() {
    try {
      await this.migrateLocalData();
      await this.flushPending();
      const [slots, profile] = await Promise.all([this.request('/saves'), this.request('/profile')]);
      this.slots = slots;
      this.profile = profile;
      this.remoteAvailable = true;
      this.persistLocal();
    } catch (error) {
      this.remoteAvailable = false;
      console.warn('SQLite no disponible; usando guardado local.', error);
    }
    return this;
  }

  async flushPending() {
    const pending = readPending();
    const remainingSlots = { ...(pending.slots || {}) };
    for (const [slot, operation] of Object.entries(pending.slots || {})) {
      if (operation.type === 'delete') await this.request(`/saves/${slot}`, { method: 'DELETE' });
      else await this.request(`/saves/${slot}`, { method: 'PUT', body: JSON.stringify({ data: operation.data }) });
      delete remainingSlots[slot];
    }
    if (pending.profile) await this.request('/profile', { method: 'PUT', body: JSON.stringify(pending.profile) });
    for (const run of pending.runs || []) await this.request('/runs', { method: 'POST', body: JSON.stringify(run) });
    this.updatePending({ slots: remainingSlots, profile: null, runs: null });
  }

  async migrateLocalData() {
    if (localStorage.getItem(MIGRATION_KEY)) return;
    let slots = [];
    let profile = {};
    try { slots = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]'); } catch { /* datos antiguos corruptos */ }
    try { profile = JSON.parse(localStorage.getItem('spacewars-pilot-profile-v1') || '{}'); } catch { /* datos antiguos corruptos */ }
    await this.request('/migrate', {
      method: 'POST',
      body: JSON.stringify({ slots, profile, bestScore: Number(localStorage.getItem('spacewars-best') || 0) }),
    });
    localStorage.setItem(MIGRATION_KEY, '1');
  }

  list() { return [...this.slots]; }

  load(slot) { return this.slots[slot] || null; }

  async save(slot, data) {
    if (!Number.isInteger(slot) || slot < 0 || slot >= SLOT_COUNT) return null;
    let record;
    try {
      record = await this.request(`/saves/${slot}`, { method: 'PUT', body: JSON.stringify({ data }) });
      const pending = readPending();
      if (pending.slots) {
        delete pending.slots[slot];
        this.updatePending({ slots: pending.slots });
      }
      this.remoteAvailable = true;
    } catch (error) {
      record = { version: data.version || 2, savedAt: new Date().toISOString(), data };
      const pending = readPending();
      this.updatePending({ slots: { ...(pending.slots || {}), [slot]: { type: 'save', data } } });
      this.remoteAvailable = false;
      console.warn('Partida guardada localmente a la espera de SQLite.', error);
    }
    this.slots[slot] = record;
    this.persistLocal();
    return record;
  }

  async remove(slot) {
    if (!Number.isInteger(slot) || slot < 0 || slot >= SLOT_COUNT) return;
    try {
      await this.request(`/saves/${slot}`, { method: 'DELETE' });
      const pending = readPending();
      if (pending.slots) {
        delete pending.slots[slot];
        this.updatePending({ slots: pending.slots });
      }
      this.remoteAvailable = true;
    } catch (error) {
      const pending = readPending();
      this.updatePending({ slots: { ...(pending.slots || {}), [slot]: { type: 'delete' } } });
      this.remoteAvailable = false;
      console.warn('Borrado guardado localmente a la espera de SQLite.', error);
    }
    this.slots[slot] = null;
    this.persistLocal();
  }

  latestIndex() {
    let latest = -1;
    let latestTime = -1;
    this.slots.forEach((slot, index) => {
      const savedAt = slot ? new Date(slot.savedAt).getTime() : -1;
      if (savedAt > latestTime) { latest = index; latestTime = savedAt; }
    });
    return latest;
  }

  async getProfile() {
    await this.ready;
    return { ...this.profile };
  }

  async saveProfile(profile) {
    try {
      this.profile = await this.request('/profile', { method: 'PUT', body: JSON.stringify(profile) });
      this.updatePending({ profile: null });
      this.remoteAvailable = true;
    } catch (error) {
      this.profile = { ...this.profile, ...profile };
      this.updatePending({ profile: this.profile });
      this.remoteAvailable = false;
      console.warn('Perfil guardado localmente a la espera de SQLite.', error);
    }
    this.persistLocal();
    return { ...this.profile };
  }

  async submitRun(run) {
    try {
      const result = await this.request('/runs', { method: 'POST', body: JSON.stringify(run) });
      if (this.profile) this.profile.bestScore = result.bestScore;
      this.remoteAvailable = true;
      return result;
    } catch (error) {
      const pending = readPending();
      const runs = [...(pending.runs || []).filter(item => item.clientRunId !== run.clientRunId), run];
      this.updatePending({ runs });
      this.remoteAvailable = false;
      console.warn('Resultado guardado localmente a la espera de SQLite.', error);
      return { bestScore: Math.max(this.profile?.bestScore || 0, run.score || 0), pending: true };
    }
  }

  leaderboard(mode, difficulty, limit = 20) {
    const params = new URLSearchParams({ mode, difficulty, limit: String(limit) });
    return this.request(`/leaderboard?${params}`);
  }
}
