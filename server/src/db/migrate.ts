import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import bcrypt from 'bcryptjs';
import { pool } from './pool.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export async function runMigrationsAndSeed(): Promise<void> {
  const schemaPath = path.resolve(__dirname, 'schema.sql');
  const sql = await fs.readFile(schemaPath, 'utf-8');
  await pool.query(sql);

  // Seed default demo match (id = 'demo')
  await pool.query(
    `INSERT INTO matches (id, title, team_a, team_b, status, current_innings, overs_limit)
     VALUES ('demo', 'India vs Australia — Live T5 Showdown', 'India', 'Australia', 'live', 1, 5)
     ON CONFLICT (id) DO NOTHING`
  );

  // Seed default admin and fan accounts for easy local testing
  const adminHash = await bcrypt.hash('admin123', 10);
  await pool.query(
    `INSERT INTO users (email, password_hash, name, role)
     VALUES ('admin@krikbuzz.live', $1, 'Match Admin', 'admin')
     ON CONFLICT (email) DO NOTHING`,
    [adminHash]
  );

  const fanHash = await bcrypt.hash('fan123', 10);
  await pool.query(
    `INSERT INTO users (email, password_hash, name, role)
     VALUES ('fan@krikbuzz.live', $1, 'Cricket Fan', 'fan')
     ON CONFLICT (email) DO NOTHING`,
    [fanHash]
  );
}
