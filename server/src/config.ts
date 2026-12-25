import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config();

export const config = {
  port: Number(process.env.PORT ?? 4000),
  databaseUrl:
    process.env.DATABASE_URL ??
    'postgresql://krikbuzz:krikbuzz_dev_password@localhost:5433/krikbuzz',
  redisUrl: process.env.REDIS_URL ?? 'redis://localhost:6379',
  jwtSecret: process.env.JWT_SECRET ?? 'krikbuzz-super-secret-jwt-key-change-in-prod',
  geminiApiKey: process.env.GEMINI_API_KEY ?? '',
  demoBallIntervalMs: Number(process.env.DEMO_BALL_INTERVAL_MS ?? 2500),
  enableDemoSimulator: (process.env.ENABLE_DEMO_SIMULATOR ?? 'true') !== 'false',
  vapidPublicKey: process.env.VAPID_PUBLIC_KEY ?? '',
  vapidPrivateKey: process.env.VAPID_PRIVATE_KEY ?? '',
  vapidSubject: process.env.VAPID_SUBJECT ?? 'mailto:admin@krikbuzz.live',
  instanceId: process.env.INSTANCE_ID ?? `api-${process.pid}`,
};
