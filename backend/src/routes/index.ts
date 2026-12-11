import { Router } from 'express';
import swaggerUi from 'swagger-ui-express';
import { checkDatabaseHealth, getLastDatabaseHealth } from '../config/database';
import { openApiSpec } from '../docs/openapi';
import alertRoutes from './alert.routes';
import analyticsRoutes from './analytics.routes';
import authRoutes from './auth.routes';
import dashboardRoutes from './dashboard.routes';
import reportRoutes from './report.routes';
import settingsRoutes from './settings.routes';
import trafficRoutes from './traffic.routes';

const router = Router();

router.get('/health/live', (_req, res) => {
  res.json({
    success: true,
    status: 'alive',
    uptimeSeconds: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
  });
});

router.get('/health/ready', async (_req, res) => {
  const db = await checkDatabaseHealth();
  res.status(db.connected ? 200 : 503).json({
    success: db.connected,
    status: db.connected ? 'ready' : 'unavailable',
    database: db,
    timestamp: new Date().toISOString(),
  });
});

router.get('/health', async (_req, res) => {
  const db = await checkDatabaseHealth();
  const mem = process.memoryUsage();
  res.status(db.connected ? 200 : 503).json({
    success: db.connected,
    service: 'ThreatLens AI API',
    version: '1.1.0',
    status: db.connected ? 'operational' : 'degraded',
    uptimeSeconds: Math.round(process.uptime()),
    memoryMb: {
      rss: Math.round(mem.rss / 1024 / 1024),
      heapUsed: Math.round(mem.heapUsed / 1024 / 1024),
    },
    database: db,
    lastMonitorSnapshot: getLastDatabaseHealth(),
    timestamp: new Date().toISOString(),
  });
});

router.get('/docs.json', (_req, res) => {
  res.json(openApiSpec);
});

router.use('/docs', swaggerUi.serve, swaggerUi.setup(openApiSpec, {
  customSiteTitle: 'ThreatLens AI — API Docs',
}));

router.use('/auth', authRoutes);
router.use('/dashboard', dashboardRoutes);
router.use('/traffic', trafficRoutes);
router.use('/analytics', analyticsRoutes);
router.use('/alerts', alertRoutes);
router.use('/reports', reportRoutes);
router.use('/settings', settingsRoutes);

export default router;
