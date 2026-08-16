export const STORAGE_KEY = 'spacewars-save-slots-v1';
export const PLAYER_ID_KEY = 'spacewars-player-id-v1';
export const MIGRATION_KEY = 'spacewars-sqlite-migrated-v1';
const SLOT_COUNT = 3;

const emptySlots = () => Array.from({ length: SLOT_COUNT }, () => null);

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
    this.slots = emptySlots();
    this.profile = null;
    this.ready = this.initialize();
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
    await this.migrateLocalData();
    const [slots, profile] = await Promise.all([this.request('/saves'), this.request('/profile')]);
    this.slots = slots;
    this.profile = profile;
    return this;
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
    const record = await this.request(`/saves/${slot}`, { method: 'PUT', body: JSON.stringify({ data }) });
    this.slots[slot] = record;
    return record;
  }

  async remove(slot) {
    if (!Number.isInteger(slot) || slot < 0 || slot >= SLOT_COUNT) return;
    await this.request(`/saves/${slot}`, { method: 'DELETE' });
    this.slots[slot] = null;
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
    this.profile = await this.request('/profile', { method: 'PUT', body: JSON.stringify(profile) });
    return { ...this.profile };
  }

  async submitRun(run) {
    const result = await this.request('/runs', { method: 'POST', body: JSON.stringify(run) });
    if (this.profile) this.profile.bestScore = result.bestScore;
    return result;
  }

  leaderboard(mode, difficulty, limit = 20) {
    const params = new URLSearchParams({ mode, difficulty, limit: String(limit) });
    return this.request(`/leaderboard?${params}`);
  }
}
