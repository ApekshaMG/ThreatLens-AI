import app from './app';
import {
  closeDatabasePool,
  startDatabaseMonitor,
  testDatabaseConnection,
} from './config/database';
import { env } from './config/env';
import { authService } from './services/auth.service';
import { logger } from './utils/logger';

async function bootstrap(): Promise<void> {
  const dbReady = await testDatabaseConnection();
  if (dbReady) {
    await authService.ensureSeededPasswords();
  } else {
    logger.warn(
      'Starting server without verified MySQL connection. Ensure MySQL is running and schema.sql is applied.'
    );
  }

  startDatabaseMonitor(30_000);

  const server = app.listen(env.port, () => {
    logger.info(`ThreatLens AI backend listening on http://localhost:${env.port}`, {
      env: env.nodeEnv,
      docsUrl: `http://localhost:${env.port}/api/docs`,
    });
  });

  const shutdown = async (signal: string) => {
    logger.info(`Received ${signal}, shutting down gracefully...`);
    server.close(async () => {
      await closeDatabasePool();
      process.exit(0);
    });
  };

  process.on('SIGTERM', () => void shutdown('SIGTERM'));
  process.on('SIGINT', () => void shutdown('SIGINT'));
}

bootstrap().catch((error) => {
  logger.error('Fatal startup error', {
    error: error instanceof Error ? error.message : String(error),
  });
  process.exit(1);
});
