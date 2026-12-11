import { Request, Response, NextFunction } from 'express';
import { AuthenticatedRequest } from '../middleware/auth.middleware';
import { AppError } from '../middleware/error.middleware';
import { alertService } from '../services/alert.service';
import { analyticsService } from '../services/analytics.service';
import { realtimeService } from '../services/realtime.service';
import { settingsService } from '../services/settings.service';

export const alertController = {
  async list(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const status = typeof req.query.status === 'string' ? req.query.status : undefined;
      const severity = typeof req.query.severity === 'string' ? req.query.severity : undefined;
      const search = typeof req.query.search === 'string' ? req.query.search : undefined;
      const page = req.query.page ? Number(req.query.page) : 1;
      const limit = req.query.limit ? Number(req.query.limit) : 25;

      const data = await alertService.listAlerts({ status, severity, search, page, limit });
      res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  },

  async updateStatus(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const alertId = Number(req.params.id);
      if (!Number.isInteger(alertId) || alertId <= 0) {
        throw new AppError('Invalid alert ID.', 400);
      }

      const { status, resolutionNotes, assignedTo } = req.body;
      const alert = await alertService.updateAlert(
        alertId,
        { status, resolutionNotes, assignedTo },
        req.user?.userId
      );

      realtimeService.broadcast('alert', alert);
      if (realtimeService.getClientCount() > 0) {
        void analyticsService
          .getDashboardSummary()
          .then((summary) => realtimeService.broadcast('dashboard', summary));
      }

      res.json({
        success: true,
        message: 'Alert updated.',
        data: alert,
      });
    } catch (error) {
      next(error);
    }
  },

  async blockSourceIp(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const { ip } = req.body;
      if (!ip) {
        throw new AppError('IP address is required.', 400);
      }
      const blockedIps = await settingsService.addBlockedIp(ip, req.user?.userId);
      if (realtimeService.getClientCount() > 0) {
        void analyticsService
          .getDashboardSummary()
          .then((summary) => realtimeService.broadcast('dashboard', summary));
      }
      res.json({
        success: true,
        message: `IP ${ip} added to edge blocklist.`,
        data: { blockedIps },
      });
    } catch (error) {
      next(error);
    }
  },
};
