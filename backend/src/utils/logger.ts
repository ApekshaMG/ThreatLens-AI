import winston from 'winston';
import { env } from '../config/env';

const { combine, timestamp, errors, json, colorize, printf } = winston.format;

const devFormat = printf(({ level, message, timestamp: ts, correlationId, ...meta }) => {
  const corr = correlationId ? ` [cid:${correlationId}]` : '';
  const extra = Object.keys(meta).length > 0 ? ` ${JSON.stringify(meta)}` : '';
  return `[${ts}] [${level}]${corr} ${message}${extra}`;
});

export const logger = winston.createLogger({
  level: env.logLevel,
  defaultMeta: { service: 'threatlens-ai-api' },
  format:
    env.nodeEnv === 'production'
      ? combine(timestamp(), errors({ stack: true }), json())
      : combine(colorize(), timestamp({ format: 'YYYY-MM-DD HH:mm:ss.SSS' }), errors({ stack: true }), devFormat),
  transports: [new winston.transports.Console()],
});
