import { createApp } from './app';
import { env, requireEnv } from './config/env';
import { pool, verifyDbConnection } from './config/db';

async function main() {
  requireEnv();
  await verifyDbConnection();
  const app = createApp();
  const server = app.listen(env.port, () => console.log(`API listening on http://localhost:${env.port}`));

  const shutdown = async (signal: string) => {
    console.log(`${signal} received, shutting down...`);
    server.close(async () => {
      await pool.end().catch(() => undefined);
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10000).unref();
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

main().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
