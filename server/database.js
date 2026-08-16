import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';

const migrations = [
  `
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY,
      applied_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS players (
      id TEXT PRIMARY KEY,
      display_name TEXT NOT NULL DEFAULT 'PILOTO',
      runs INTEGER NOT NULL DEFAULT 0 CHECK (runs >= 0),
      total_kills INTEGER NOT NULL DEFAULT 0 CHECK (total_kills >= 0),
      bosses INTEGER NOT NULL DEFAULT 0 CHECK (bosses >= 0),
      total_score INTEGER NOT NULL DEFAULT 0 CHECK (total_score >= 0),
      best_score INTEGER NOT NULL DEFAULT 0 CHECK (best_score >= 0),
      best_sector INTEGER NOT NULL DEFAULT 0 CHECK (best_sector >= 0),
      best_combo REAL NOT NULL DEFAULT 1 CHECK (best_combo >= 1),
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS save_slots (
      player_id TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
      slot INTEGER NOT NULL CHECK (slot BETWEEN 0 AND 2),
      version INTEGER NOT NULL DEFAULT 1,
      sector INTEGER NOT NULL,
      score INTEGER NOT NULL,
      kills INTEGER NOT NULL,
      state_json TEXT NOT NULL,
      saved_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (player_id, slot)
    );

    CREATE TABLE IF NOT EXISTS runs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      client_run_id TEXT NOT NULL UNIQUE,
      player_id TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
      mode TEXT NOT NULL,
      difficulty TEXT NOT NULL,
      score INTEGER NOT NULL CHECK (score >= 0),
      sector INTEGER NOT NULL CHECK (sector >= 1),
      kills INTEGER NOT NULL CHECK (kills >= 0),
      best_combo REAL NOT NULL CHECK (best_combo >= 1),
      duration_ms INTEGER NOT NULL CHECK (duration_ms >= 0),
      ended_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE INDEX IF NOT EXISTS runs_leaderboard_idx
      ON runs (mode, difficulty, score DESC, sector DESC, ended_at ASC);

    CREATE TABLE IF NOT EXISTS client_migrations (
      player_id TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
      migration_key TEXT NOT NULL,
      migrated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (player_id, migration_key)
    );
  `,
];

export function createDatabase(filename = process.env.SPACEWARS_DB_PATH || path.resolve('data/spacewars.sqlite')) {
  if (filename !== ':memory:') fs.mkdirSync(path.dirname(filename), { recursive: true });
  const db = new Database(filename);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  db.pragma('busy_timeout = 5000');
  db.exec(`CREATE TABLE IF NOT EXISTS schema_migrations (
    version INTEGER PRIMARY KEY,
    applied_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`);

  const applied = new Set(db.prepare('SELECT version FROM schema_migrations').all().map(row => row.version));
  migrations.forEach((sql, index) => {
    const version = index + 1;
    if (applied.has(version)) return;
    db.transaction(() => {
      db.exec(sql);
      db.prepare('INSERT INTO schema_migrations (version) VALUES (?)').run(version);
    })();
  });
  return db;
}
