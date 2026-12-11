import fs from 'fs';
import path from 'path';
import bcrypt from 'bcryptjs';
import mysql from 'mysql2/promise';
import { env } from '../config/env';
import { logger } from '../utils/logger';

async function runSqlFile(conn: mysql.Connection, filePath: string): Promise<void> {
  const sql = fs.readFileSync(filePath, 'utf8');
  await conn.query(sql);
}

async function seedDatabase(): Promise<void> {
  const conn = await mysql.createConnection({
    host: env.db.host,
    port: env.db.port,
    user: env.db.user,
    password: env.db.password,
    multipleStatements: true,
    ...(env.db.ssl ? { ssl: { rejectUnauthorized: false } } : {}),
  });

  try {
    const schemaPath = path.resolve(__dirname, '../../../database/schema.sql');
    const seedPath = path.resolve(__dirname, '../../../database/seed.sql');

    logger.info('Applying MySQL schema...');
    await runSqlFile(conn, schemaPath);

    logger.info('Applying ThreatLens AI seed data...');
    await runSqlFile(conn, seedPath);

    const demoPasswordHash = await bcrypt.hash(env.seedDefaultPassword, 10);
    await conn.execute(
      'UPDATE threatlens_ai.Users SET password_hash = ? WHERE email IN (?, ?)',
      [demoPasswordHash, 'admin@threatlens.ai', 'analyst@threatlens.ai']
    );

    logger.info('Database schema and seed data applied successfully.');
  } finally {
    await conn.end();
  }
}

seedDatabase().catch((error) => {
  logger.error('Failed to seed MySQL database', {
    error: error instanceof Error ? error.message : String(error),
  });
  process.exit(1);
});
