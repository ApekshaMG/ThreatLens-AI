import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { env } from './config/env';
import { correlationIdMiddleware } from './middleware/correlationId.middleware';
import { errorHandler, notFoundHandler } from './middleware/error.middleware';
import { apiRateLimiter } from './middleware/rateLimit.middleware';
import apiRoutes from './routes';

const app = express();

app.set('trust proxy', 1);
app.use(helmet({ crossOriginResourcePolicy: false }));
app.use(
  cors({
    origin: env.corsOrigin.split(',').map((o) => o.trim()),
    credentials: true,
    exposedHeaders: ['X-Correlation-ID', 'Content-Disposition'],
  })
);
app.use(express.json({ limit: '1mb' }));
app.use(correlationIdMiddleware);
app.use('/api', apiRateLimiter());

app.use('/api', apiRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
