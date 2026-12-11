import mysql, { Pool, PoolConnection, RowDataPacket, ResultSetHeader } from 'mysql2/promise';
import { env } from './env';
import { logger } from '../utils/logger';

let pool: Pool | null = null;
let monitorTimer: NodeJS.Timeout | null = null;

export interface DatabaseHealthSnapshot {
  connected: boolean;
  latencyMs: number | null;
  lastCheckedAt: string;
  host: string;
  database: string;
  connectionLimit: number;
  lastError?: string;
}

let lastDbHealth: DatabaseHealthSnapshot = {
  connected: false,
  latencyMs: null,
  lastCheckedAt: new Date().toISOString(),
  host: env.db.host,
  database: env.db.database,
  connectionLimit: env.db.connectionLimit,
};

export function getPool(): Pool {
  if (!pool) {
    pool = mysql.createPool({
      host: env.db.host,
      port: env.db.port,
      user: env.db.user,
      password: env.db.password,
      database: env.db.database,
      waitForConnections: true,
      connectionLimit: env.db.connectionLimit,
      queueLimit: 0,
      timezone: 'Z',
      dateStrings: false,
      ...(env.db.ssl ? { ssl: { rejectUnauthorized: false } } : {}),
    });
  }
  return pool;
}

export async function query<T extends RowDataPacket[]>(
  sql: string,
  params: unknown[] = []
): Promise<T> {
  const [rows] = await getPool().execute<T>(sql, params);
  return rows;
}

export async function execute(
  sql: string,
  params: unknown[] = []
): Promise<ResultSetHeader> {
  const [result] = await getPool().execute<ResultSetHeader>(sql, params);
  return result;
}

export async function withTransaction<T>(
  callback: (conn: PoolConnection) => Promise<T>
): Promise<T> {
  const conn = await getPool().getConnection();
  try {
    await conn.beginTransaction();
    const result = await callback(conn);
    await conn.commit();
    return result;
  } catch (error) {
    await conn.rollback();
    throw error;
  } finally {
    conn.release();
  }
}

export async function checkDatabaseHealth(): Promise<DatabaseHealthSnapshot> {
  const startedAt = Date.now();
  try {
    await getPool().query('SELECT 1');
    lastDbHealth = {
      connected: true,
      latencyMs: Date.now() - startedAt,
      lastCheckedAt: new Date().toISOString(),
      host: env.db.host,
      database: env.db.database,
      connectionLimit: env.db.connectionLimit,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    lastDbHealth = {
      connected: false,
      latencyMs: null,
      lastCheckedAt: new Date().toISOString(),
      host: env.db.host,
      database: env.db.database,
      connectionLimit: env.db.connectionLimit,
      lastError: message,
    };
  }
  return lastDbHealth;
}

export function getLastDatabaseHealth(): DatabaseHealthSnapshot {
  return lastDbHealth;
}

export async function testDatabaseConnection(): Promise<boolean> {
  const status = await checkDatabaseHealth();
  if (status.connected) {
    logger.info('MySQL database connection pool established', {
      host: env.db.host,
      database: env.db.database,
      latencyMs: status.latencyMs,
    });
    return true;
  }

  logger.error('Failed to connect to MySQL database', {
    error: status.lastError,
  });
  return false;
}

export function startDatabaseMonitor(intervalMs = 30_000): void {
  if (monitorTimer) return;
  monitorTimer = setInterval(async () => {
    const prevConnected = lastDbHealth.connected;
    const current = await checkDatabaseHealth();
    if (!current.connected) {
      logger.error('MySQL database monitor check failed', {
        error: current.lastError,
      });
    } else if (!prevConnected && current.connected) {
      logger.info('MySQL database connection restored', {
        latencyMs: current.latencyMs,
      });
    }
  }, intervalMs);
  monitorTimer.unref();
}

export async function closeDatabasePool(): Promise<void> {
  if (monitorTimer) {
    clearInterval(monitorTimer);
    monitorTimer = null;
  }
  if (pool) {
    await pool.end();
    pool = null;
  }
}
