const STORAGE_KEY = 'spacewars-save-slots-v1';
const SLOT_COUNT = 3;

export class SaveSystem {
  list() {
    try {
      const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
      return Array.from({ length: SLOT_COUNT }, (_, index) => stored[index] || null);
    } catch {
      return Array.from({ length: SLOT_COUNT }, () => null);
    }
  }

  save(slot, data) {
    if (!Number.isInteger(slot) || slot < 0 || slot >= SLOT_COUNT) return null;
    const slots = this.list();
    slots[slot] = { version: 1, savedAt: Date.now(), data };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(slots));
    return slots[slot];
  }

  load(slot) {
    return this.list()[slot] || null;
  }

  remove(slot) {
    const slots = this.list();
    if (slot < 0 || slot >= slots.length) return;
    slots[slot] = null;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(slots));
  }

  latestIndex() {
    const slots = this.list();
    let latest = -1;
    let latestTime = -1;
    slots.forEach((slot, index) => {
      if (slot?.savedAt > latestTime) { latest = index; latestTime = slot.savedAt; }
    });
    return latest;
  }
}

export { STORAGE_KEY };
