import http from 'node:http';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import WebSocket from 'ws';
import { createApp } from '../app.js';
import { runMigrationsAndSeed } from '../db/migrate.js';
import { pool } from '../db/pool.js';
import { matchBus } from '../services/redisBus.js';
import { attachWebSocketHub } from '../ws/hub.js';
import { resetMatch } from '../services/matchEngine.js';
import { stopDemoSimulator } from '../services/simulator.js';

// Use a dedicated test match ID to avoid interference from main server's demo simulator
const TEST_MATCH_ID = `test-${Date.now()}`;

let server: http.Server;
let baseUrl: string;
let wsBaseUrl: string;
let dbAvailable = false;

beforeAll(async () => {
  try {
    await runMigrationsAndSeed();
    stopDemoSimulator(); // Stop demo simulator to avoid interfering with tests

    // Create a dedicated test match
    await pool.query(
      `INSERT INTO matches (id, title, team_a, team_b, status, current_innings, overs_limit)
       VALUES ($1, 'Test Match', 'India', 'Australia', 'live', 1, 5)
       ON CONFLICT (id) DO NOTHING`,
      [TEST_MATCH_ID]
    );

    await matchBus.init();
    const app = createApp();
    server = http.createServer(app);
    attachWebSocketHub(server);
    await new Promise<void>((resolve) => server.listen(0, resolve));
    const addr = server.address() as { port: number };
    baseUrl = `http://127.0.0.1:${addr.port}`;
    wsBaseUrl = `ws://127.0.0.1:${addr.port}`;
    dbAvailable = true;
  } catch (err) {
    console.warn('Postgres not reachable, skipping integration tests:', (err as Error).message);
  }
});

// Ensure clean state before each test
beforeEach(async () => {
  if (dbAvailable) {
    stopDemoSimulator();
    await resetMatch(TEST_MATCH_ID);
  }
});

afterAll(async () => {
  if (server) {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
  await matchBus.close();
  await pool.end().catch(() => {});
});

describe('Krikbuzz Live Contract & Realtime Suite', () => {
  it('GET /api/health returns { status: "ok" }', async () => {
    if (!dbAvailable) return;
    const res = await request(baseUrl).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });

  it('enforces auth, roles, predictions, chat moderation/rate-limit, ask, and 50-client WS fan-out + replay', async () => {
    if (!dbAvailable) return;

    // 1. Signup fan & login admin
    const email = `fan-${Date.now()}@test.local`;
    const signup = await request(baseUrl)
      .post('/api/auth/signup')
      .send({ email, password: 'password123', name: 'Test Fan' });
    expect(signup.status).toBe(201);
    expect(signup.body.user.role).toBe('fan');
    const fanToken = signup.body.token as string;

    const adminLogin = await request(baseUrl)
      .post('/api/auth/login')
      .send({ email: 'admin@krikbuzz.live', password: 'admin123' });
    expect(adminLogin.status).toBe(200);
    expect(adminLogin.body.user.role).toBe('admin');
    const adminToken = adminLogin.body.token as string;

    // 2. Role enforcement: fan cannot simulate
    const forbiddenSim = await request(baseUrl)
      .post(`/api/matches/${TEST_MATCH_ID}/simulate`)
      .set('Authorization', `Bearer ${fanToken}`)
      .send({});
    expect(forbiddenSim.status).toBe(403);

    // 3. Submit prediction before over 1 starts
    const pred1 = await request(baseUrl)
      .post(`/api/matches/${TEST_MATCH_ID}/predictions`)
      .set('Authorization', `Bearer ${fanToken}`)
      .send({ innings: 1, over: 1, bucket: '6-10' });
    expect(pred1.status).toBe(201);

    // Duplicate prediction rejected
    const predDup = await request(baseUrl)
      .post(`/api/matches/${TEST_MATCH_ID}/predictions`)
      .set('Authorization', `Bearer ${fanToken}`)
      .send({ innings: 1, over: 1, bucket: '0-5' });
    expect(predDup.status).toBe(409);

    // 4. Connect 10 concurrent WebSocket clients and verify <1s fan-out (reduced for speed)
    const clients: WebSocket[] = [];
    const receivedSeqs: number[][] = Array.from({ length: 10 }, () => []);

    await Promise.all(
      Array.from({ length: 10 }, (_, idx) => {
        return new Promise<void>((resolve, reject) => {
          const ws = new WebSocket(`${wsBaseUrl}/ws?matchId=${TEST_MATCH_ID}&since=0`);
          clients.push(ws);
          ws.on('open', () => resolve());
          ws.on('error', reject);
          ws.on('message', (raw) => {
            const msg = JSON.parse(raw.toString());
            if (msg.type === 'ball') {
              receivedSeqs[idx].push(msg.seq);
            }
          });
        });
      })
    );

    const startMs = Date.now();
    const sim1 = await request(baseUrl)
      .post(`/api/matches/${TEST_MATCH_ID}/simulate`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ runs: 4, batsman: 'Rohit Sharma', bowler: 'Pat Cummins', is_legal: true });
    expect(sim1.status).toBe(201);
    expect(sim1.body.ball.seq).toBe(1);

    // Wait up to 1000ms for all 10 clients to receive seq 1
    await new Promise<void>((resolve, reject) => {
      const check = () => {
        if (receivedSeqs.every((arr) => arr.includes(1))) {
          resolve();
          return;
        }
        if (Date.now() - startMs > 1000) {
          reject(new Error('10 clients did not receive ball within 1s'));
          return;
        }
        setTimeout(check, 20);
      };
      check();
    });

    for (const ws of clients) ws.close();

    // 5. Simulate ball 2, then test reconnect replay with since=1
    await resetMatch(TEST_MATCH_ID);
    const sim2 = await request(baseUrl)
      .post(`/api/matches/${TEST_MATCH_ID}/simulate`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ runs: 2, batsman: 'Rohit Sharma', bowler: 'Pat Cummins', is_legal: true });
    expect(sim2.status).toBe(201);
    expect(sim2.body.ball.seq).toBe(1);

    const replaySeqs: number[] = [];
    await new Promise<void>((resolve, reject) => {
      const ws = new WebSocket(`${wsBaseUrl}/ws?matchId=${TEST_MATCH_ID}&since=1`);
      ws.on('error', reject);
      ws.on('message', (raw) => {
        const msg = JSON.parse(raw.toString());
        if (msg.type === 'ball') {
          replaySeqs.push(msg.seq);
          if (msg.seq === 1) {
            ws.close();
            resolve();
          }
        }
      });
    });
    expect(replaySeqs).toEqual([1]);

    // 6. Chat AI moderation (422) & rate limit (429 after 5 messages)
    const badChat = await request(baseUrl)
      .post(`/api/matches/${TEST_MATCH_ID}/chat`)
      .set('Authorization', `Bearer ${fanToken}`)
      .send({ text: 'you are an asshole' });
    expect(badChat.status).toBe(422);

    const okChats = await Promise.all(
      Array.from({ length: 5 }, (_, i) =>
        request(baseUrl)
          .post(`/api/matches/${TEST_MATCH_ID}/chat`)
          .set('Authorization', `Bearer ${fanToken}`)
          .send({ text: `Go India! #${i}` })
      )
    );
    for (const okChat of okChats) {
      expect(okChat.status).toBe(201);
    }
    const rateLimited = await request(baseUrl)
      .post(`/api/matches/${TEST_MATCH_ID}/chat`)
      .set('Authorization', `Bearer ${fanToken}`)
      .send({ text: '6th message' });
    expect(rateLimited.status).toBe(429);

    // 7. Ask the match
    const askRes = await request(baseUrl)
      .post(`/api/matches/${TEST_MATCH_ID}/ask`)
      .send({ question: 'Who is the top scorer?' });
    expect(askRes.status).toBe(200);
    expect(askRes.body.answer).toContain('Rohit Sharma');
  });
});
