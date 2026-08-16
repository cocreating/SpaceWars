import express from 'express';
import { createDatabase } from './database.js';

const PLAYER_ID = /^[a-zA-Z0-9-]{16,64}$/;
const MODES = new Set(['campaign', 'survival', 'bossrush']);
const DIFFICULTIES = new Set(['cadet', 'pilot', 'ace']);
const number = (value, fallback, min, max) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? Math.min(max, Math.max(min, parsed)) : fallback;
};
const integer = (value, fallback, min, max) => Math.round(number(value, fallback, min, max));
const displayName = value => String(value || 'PILOTO').trim().slice(0, 18).replace(/[^\p{L}\p{N} _-]/gu, '') || 'PILOTO';

function safeSave(data) {
  if (!data || typeof data !== 'object' || !data.player || typeof data.player !== 'object') return null;
  const mode = MODES.has(data.runMode) ? data.runMode : 'campaign';
  const difficulty = DIFFICULTIES.has(data.difficulty) ? data.difficulty : 'pilot';
  const p = data.player;
  return {
    version: integer(data.version, 1, 1, 2),
    difficulty,
    runMode: mode,
    wave: integer(data.wave, 1, 1, 999),
    score: integer(data.score, 0, 0, 999999999),
    kills: integer(data.kills, 0, 0, 9999999),
    combo: number(data.combo, 1, 1, 8),
    runMaxCombo: number(data.runMaxCombo, number(data.combo, 1, 1, 8), 1, 8),
    player: {
      health: number(p.health, 100, 1, 9999), maxHealth: number(p.maxHealth, 100, 1, 9999),
      energy: number(p.energy, 100, 0, 9999), maxEnergy: number(p.maxEnergy, 100, 1, 9999),
      energyRegen: number(p.energyRegen, 18, 0.1, 999), fireRate: number(p.fireRate, 0.18, 0.025, 2),
      damage: number(p.damage, 18, 1, 9999), bulletSpeed: number(p.bulletSpeed, 780, 100, 3000),
      projectiles: integer(p.projectiles, 2, 1, 3), pierce: integer(p.pierce, 0, 0, 20),
      magnet: number(p.magnet, 115, 0, 2000), dashCooldown: number(p.dashCooldown, 1.8, 0.1, 20),
      drone: Boolean(p.drone),
      upgrades: Array.isArray(p.upgrades) ? p.upgrades.filter(item => typeof item === 'string').slice(0, 100) : [],
    },
  };
}

const profileFromRow = row => ({
  displayName: row.display_name, runs: row.runs, totalKills: row.total_kills, bosses: row.bosses,
  totalScore: row.total_score, bestScore: row.best_score, bestSector: row.best_sector, bestCombo: row.best_combo,
});

export function createApp(options = {}) {
  const db = options.db || createDatabase(options.databasePath);
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '64kb' }));

  const ensurePlayer = db.prepare('INSERT INTO players (id) VALUES (?) ON CONFLICT (id) DO NOTHING');
  app.use('/api', (req, res, next) => {
    const playerId = req.get('x-player-id');
    if (!playerId || !PLAYER_ID.test(playerId)) return res.status(400).json({ error: 'Identificador de piloto no válido' });
    ensurePlayer.run(playerId);
    req.playerId = playerId;
    next();
  });

  app.get('/api/health', (_req, res) => res.json({ ok: true }));

  app.get('/api/profile', (req, res) => {
    const row = db.prepare('SELECT * FROM players WHERE id = ?').get(req.playerId);
    res.json(profileFromRow(row));
  });

  app.put('/api/profile', (req, res) => {
    const current = db.prepare('SELECT * FROM players WHERE id = ?').get(req.playerId);
    const profile = req.body || {};
    db.prepare(`UPDATE players SET display_name = ?, runs = ?, total_kills = ?, bosses = ?, total_score = ?,
      best_score = ?, best_sector = ?, best_combo = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`).run(
      displayName(profile.displayName ?? current.display_name),
      integer(profile.runs, current.runs, 0, 9999999), integer(profile.totalKills, current.total_kills, 0, 999999999),
      integer(profile.bosses, current.bosses, 0, 9999999), integer(profile.totalScore, current.total_score, 0, 999999999999),
      integer(profile.bestScore, current.best_score, 0, 999999999), integer(profile.bestSector, current.best_sector, 0, 999),
      number(profile.bestCombo, current.best_combo, 1, 8), req.playerId,
    );
    res.json(profileFromRow(db.prepare('SELECT * FROM players WHERE id = ?').get(req.playerId)));
  });

  const listSaves = db.prepare('SELECT slot, version, state_json, saved_at FROM save_slots WHERE player_id = ? ORDER BY slot');
  app.get('/api/saves', (req, res) => {
    const slots = Array.from({ length: 3 }, () => null);
    for (const row of listSaves.all(req.playerId)) {
      slots[row.slot] = { version: row.version, savedAt: row.saved_at, data: JSON.parse(row.state_json) };
    }
    res.json(slots);
  });

  const upsertSave = db.prepare(`INSERT INTO save_slots (player_id, slot, version, sector, score, kills, state_json, saved_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
    ON CONFLICT (player_id, slot) DO UPDATE SET version = excluded.version, sector = excluded.sector, score = excluded.score,
      kills = excluded.kills, state_json = excluded.state_json, saved_at = CURRENT_TIMESTAMP`);
  app.put('/api/saves/:slot', (req, res) => {
    const slot = integer(req.params.slot, -1, -1, 3);
    const data = safeSave(req.body?.data);
    if (slot < 0 || slot > 2 || !data) return res.status(400).json({ error: 'Partida o ranura no válida' });
    upsertSave.run(req.playerId, slot, data.version, data.wave, data.score, data.kills, JSON.stringify(data));
    const row = db.prepare('SELECT version, state_json, saved_at FROM save_slots WHERE player_id = ? AND slot = ?').get(req.playerId, slot);
    res.json({ version: row.version, savedAt: row.saved_at, data: JSON.parse(row.state_json) });
  });

  app.delete('/api/saves/:slot', (req, res) => {
    const slot = integer(req.params.slot, -1, -1, 3);
    if (slot < 0 || slot > 2) return res.status(400).json({ error: 'Ranura no válida' });
    db.prepare('DELETE FROM save_slots WHERE player_id = ? AND slot = ?').run(req.playerId, slot);
    res.status(204).end();
  });

  app.post('/api/runs', (req, res) => {
    const run = req.body || {};
    if (!PLAYER_ID.test(String(run.clientRunId || '')) || !MODES.has(run.mode) || !DIFFICULTIES.has(run.difficulty)) {
      return res.status(400).json({ error: 'Resultado de incursión no válido' });
    }
    const values = {
      score: integer(run.score, 0, 0, 999999999), sector: integer(run.sector, 1, 1, 999),
      kills: integer(run.kills, 0, 0, 9999999), bestCombo: number(run.bestCombo, 1, 1, 8),
      durationMs: integer(run.durationMs, 0, 0, 604800000),
    };
    const insert = db.prepare(`INSERT OR IGNORE INTO runs
      (client_run_id, player_id, mode, difficulty, score, sector, kills, best_combo, duration_ms)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`);
    db.transaction(() => {
      const result = insert.run(run.clientRunId, req.playerId, run.mode, run.difficulty, values.score, values.sector, values.kills, values.bestCombo, values.durationMs);
      if (result.changes) db.prepare(`UPDATE players SET total_score = total_score + ?, best_score = MAX(best_score, ?),
        best_sector = MAX(best_sector, ?), best_combo = MAX(best_combo, ?), updated_at = CURRENT_TIMESTAMP WHERE id = ?`)
        .run(values.score, values.score, values.sector, values.bestCombo, req.playerId);
    })();
    const player = db.prepare('SELECT * FROM players WHERE id = ?').get(req.playerId);
    res.status(201).json({ bestScore: player.best_score });
  });

  app.get('/api/leaderboard', (req, res) => {
    const mode = MODES.has(req.query.mode) ? req.query.mode : 'campaign';
    const difficulty = DIFFICULTIES.has(req.query.difficulty) ? req.query.difficulty : 'pilot';
    const limit = integer(req.query.limit, 20, 1, 100);
    const rows = db.prepare(`SELECT p.display_name AS displayName, r.score, r.sector, r.kills,
      r.best_combo AS bestCombo, r.ended_at AS endedAt
      FROM runs r JOIN players p ON p.id = r.player_id
      WHERE r.mode = ? AND r.difficulty = ?
      ORDER BY r.score DESC, r.sector DESC, r.ended_at ASC LIMIT ?`).all(mode, difficulty, limit);
    res.json(rows.map((row, index) => ({ rank: index + 1, ...row })));
  });

  app.post('/api/migrate', (req, res) => {
    const key = 'local-storage-v1';
    if (db.prepare('SELECT 1 FROM client_migrations WHERE player_id = ? AND migration_key = ?').get(req.playerId, key)) {
      return res.json({ migrated: false, reason: 'already-migrated' });
    }
    const slots = Array.isArray(req.body?.slots) ? req.body.slots.slice(0, 3) : [];
    const oldProfile = req.body?.profile && typeof req.body.profile === 'object' ? req.body.profile : {};
    const oldBest = integer(req.body?.bestScore, 0, 0, 999999999);
    db.transaction(() => {
      slots.forEach((record, slot) => {
        const data = safeSave(record?.data);
        if (data) upsertSave.run(req.playerId, slot, data.version, data.wave, data.score, data.kills, JSON.stringify(data));
      });
      db.prepare(`UPDATE players SET runs = MAX(runs, ?), total_kills = MAX(total_kills, ?), bosses = MAX(bosses, ?),
        total_score = MAX(total_score, ?), best_score = MAX(best_score, ?), best_sector = MAX(best_sector, ?),
        best_combo = MAX(best_combo, ?), updated_at = CURRENT_TIMESTAMP WHERE id = ?`).run(
        integer(oldProfile.runs, 0, 0, 9999999), integer(oldProfile.totalKills, 0, 0, 999999999),
        integer(oldProfile.bosses, 0, 0, 9999999), integer(oldProfile.totalScore, 0, 0, 999999999999),
        oldBest, integer(oldProfile.bestSector, 0, 0, 999), number(oldProfile.bestCombo, 1, 1, 8), req.playerId,
      );
      db.prepare('INSERT INTO client_migrations (player_id, migration_key) VALUES (?, ?)').run(req.playerId, key);
    })();
    res.json({ migrated: true });
  });

  app.use('/api', (_req, res) => res.status(404).json({ error: 'Ruta no encontrada' }));
  app.use((error, _req, res, _next) => {
    console.error(error);
    res.status(error?.type === 'entity.too.large' ? 413 : 500).json({ error: 'Error interno de persistencia' });
  });

  return { app, db };
}
