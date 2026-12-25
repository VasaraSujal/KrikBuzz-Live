import http from 'node:http';
import { config } from './config.js';
import { createApp } from './app.js';
import { runMigrationsAndSeed } from './db/migrate.js';
import { matchBus } from './services/redisBus.js';
import { attachWebSocketHub } from './ws/hub.js';
import { startDemoSimulator } from './services/simulator.js';
import { initWebPush } from './services/push.js';

async function main() {
  await runMigrationsAndSeed();
  await matchBus.init();
  initWebPush();

  const app = createApp();
  const server = http.createServer(app);
  attachWebSocketHub(server);

  server.listen(config.port, () => {
    console.log(`[${config.instanceId}] Krikbuzz server listening on http://localhost:${config.port}`);
    startDemoSimulator();
  });
}

main().catch((err) => {
  console.error('Fatal startup error:', err);
  process.exit(1);
});
