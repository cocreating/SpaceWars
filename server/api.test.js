import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import request from 'supertest';
import { createApp } from './app.js';

const playerId = '00000000-0000-4000-8000-000000000001';
const headers = { 'x-player-id': playerId };
let app;
let db;

before(() => ({ app, db } = createApp({ databasePath: ':memory:' })));
after(() => db.close());

test('requiere una identidad de piloto válida', async () => {
  await request(app).get('/api/profile').expect(400);
});

test('guarda, lista y elimina una ranura', async () => {
  const data = {
    version: 1, difficulty: 'ace', runMode: 'campaign', wave: 4, score: 4321, kills: 18, combo: 2.4,
    player: { health: 91, maxHealth: 130, energy: 67, maxEnergy: 100, projectiles: 3, damage: 27, drone: true, upgrades: ['hull', 'twin', 'drone'] },
  };
  const saved = await request(app).put('/api/saves/0').set(headers).send({ data }).expect(200);
  assert.equal(saved.body.data.wave, 4);
  assert.equal(saved.body.data.player.projectiles, 3);
  assert.equal(saved.body.data.player.drone, true);

  const list = await request(app).get('/api/saves').set(headers).expect(200);
  assert.equal(list.body.length, 3);
  assert.equal(list.body[0].data.score, 4321);

  await request(app).delete('/api/saves/0').set(headers).expect(204);
  const empty = await request(app).get('/api/saves').set(headers).expect(200);
  assert.equal(empty.body[0], null);
});

test('registra resultados idempotentes y genera el ranking filtrado', async () => {
  await request(app).put('/api/profile').set(headers).send({ displayName: 'NOVA' }).expect(200);
  const run = {
    clientRunId: '10000000-0000-4000-8000-000000000001', mode: 'survival', difficulty: 'pilot',
    score: 9800, sector: 7, kills: 42, bestCombo: 5.2, durationMs: 123000,
  };
  await request(app).post('/api/runs').set(headers).send(run).expect(201);
  await request(app).post('/api/runs').set(headers).send(run).expect(201);

  const ranking = await request(app).get('/api/leaderboard?mode=survival&difficulty=pilot').set(headers).expect(200);
  assert.equal(ranking.body.length, 1);
  assert.equal(ranking.body[0].displayName, 'NOVA');
  assert.equal(ranking.body[0].rank, 1);

  const profile = await request(app).get('/api/profile').set(headers).expect(200);
  assert.equal(profile.body.bestScore, 9800);
  assert.equal(profile.body.totalScore, 9800);
});

test('migra datos antiguos una sola vez', async () => {
  const legacyId = '00000000-0000-4000-8000-000000000002';
  const legacyHeaders = { 'x-player-id': legacyId };
  const body = { profile: { runs: 3, totalKills: 24, bestSector: 6 }, bestScore: 7000, slots: [] };
  assert.equal((await request(app).post('/api/migrate').set(legacyHeaders).send(body).expect(200)).body.migrated, true);
  assert.equal((await request(app).post('/api/migrate').set(legacyHeaders).send(body).expect(200)).body.migrated, false);
  const profile = await request(app).get('/api/profile').set(legacyHeaders).expect(200);
  assert.equal(profile.body.runs, 3);
  assert.equal(profile.body.bestScore, 7000);
});
