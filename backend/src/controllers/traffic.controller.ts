import { Request, Response, NextFunction } from 'express';
import { AppError } from '../middleware/error.middleware';
import { analyticsService } from '../services/analytics.service';
import { mockGeneratorService } from '../services/mockGenerator.service';
import { realtimeService } from '../services/realtime.service';
import { trafficService } from '../services/traffic.service';

async function broadcastDashboardSnapshot(): Promise<void> {
  if (realtimeService.getClientCount() === 0) return;
  const summary = await analyticsService.getDashboardSummary();
  realtimeService.broadcast('dashboard', summary);
}

export const trafficController = {
  async list(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const search = typeof req.query.search === 'string' ? req.query.search : undefined;
      const method = typeof req.query.method === 'string' ? req.query.method : undefined;
      const status = req.query.status ? Number(req.query.status) : undefined;
      const suspiciousOnly = req.query.suspiciousOnly === 'true';
      const minRiskScore = req.query.minRiskScore ? Number(req.query.minRiskScore) : undefined;
      const page = req.query.page ? Number(req.query.page) : 1;
      const limit = req.query.limit ? Number(req.query.limit) : 25;

      const data = await trafficService.listTrafficLogs({
        search,
        method,
        status,
        suspiciousOnly,
        minRiskScore,
        page,
        limit,
      });

      res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  },

  async ingest(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { sourceIp, userAgent, requestMethod, urlAccessed, responseStatus } = req.body;
      if (!sourceIp || !userAgent || !requestMethod || !urlAccessed || !responseStatus) {
        throw new AppError(
          'sourceIp, userAgent, requestMethod, urlAccessed, and responseStatus are required.',
          400
        );
      }

      const data = await trafficService.ingestTrafficLog(req.body);
      void broadcastDashboardSnapshot();

      res.status(201).json({
        success: true,
        message: data.log.isSuspicious
          ? 'Traffic logged and threat signature(s) flagged.'
          : 'Traffic logged cleanly.',
        data,
      });
    } catch (error) {
      next(error);
    }
  },

  async simulate(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const count = req.body?.count ? Number(req.body.count) : 10;
      const attackRatio =
        req.body?.attackRatio !== undefined ? Number(req.body.attackRatio) : 0.45;
      const logs = await mockGeneratorService.simulateTrafficBatch(count, attackRatio);
      void broadcastDashboardSnapshot();

      res.status(201).json({
        success: true,
        message: `Simulated and analyzed ${logs.length} HTTP traffic events.`,
        data: { count: logs.length, logs },
      });
    } catch (error) {
      next(error);
    }
  },

  stream(req: Request, res: Response): void {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders();

    res.write(`event: connected\ndata: ${JSON.stringify({ status: 'streaming' })}\n\n`);
    realtimeService.addClient(res);

    // Send an immediate initial dashboard stats snapshot over SSE
    void analyticsService
      .getDashboardSummary()
      .then((summary) => {
        res.write(`event: dashboard\ndata: ${JSON.stringify(summary)}\n\n`);
      })
      .catch(() => {
        // ignore initial snapshot error if DB is recovering
      });

    const heartbeat = setInterval(() => {
      res.write(': heartbeat\n\n');
    }, 20_000);

    req.on('close', () => {
      clearInterval(heartbeat);
    });
  },
};
