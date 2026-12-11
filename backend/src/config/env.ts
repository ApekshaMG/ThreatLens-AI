import dotenv from 'dotenv';

dotenv.config();

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT || 5000),
  logLevel: process.env.LOG_LEVEL || (process.env.NODE_ENV === 'production' ? 'info' : 'debug'),
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  db: {
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'threatlens_ai',
    connectionLimit: Number(process.env.DB_CONNECTION_LIMIT || 15),
    ssl: process.env.DB_SSL === 'true',
  },
  jwt: {
    secret: process.env.JWT_SECRET || 'threatlens_ai_dev_secret_key_2026',
    expiresIn: process.env.JWT_EXPIRES_IN || '12h',
  },
  smtp: {
    host: process.env.SMTP_HOST || '',
    port: Number(process.env.SMTP_PORT || 587),
    secure: process.env.SMTP_SECURE === 'true',
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
    from: process.env.SMTP_FROM || 'ThreatLens AI SOC <alerts@threatlens.ai>',
    defaultRecipient: process.env.ALERT_RECIPIENT_EMAIL || 'soc-alerts@threatlens.ai',
  },
  seedDefaultPassword: process.env.SEED_DEFAULT_PASSWORD || 'ThreatLens@2026',
};
