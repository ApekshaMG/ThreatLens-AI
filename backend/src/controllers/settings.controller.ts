import { Request, Response, NextFunction } from 'express';
import { AuthenticatedRequest } from '../middleware/auth.middleware';
import { AppError } from '../middleware/error.middleware';
import { notificationService } from '../services/notification.service';
import { settingsService } from '../services/settings.service';

export const settingsController = {
  async getAll(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await settingsService.getAllSettings();
      res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  },

  async updateThresholds(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const thresholds = await settingsService.updateThresholds(req.body, req.user?.userId);
      res.json({
        success: true,
        message: 'Detection thresholds updated.',
        data: thresholds,
      });
    } catch (error) {
      next(error);
    }
  },

  async updateNotifications(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const notifications = await settingsService.updateNotifications(req.body, req.user?.userId);
      res.json({
        success: true,
        message: 'Alert notification preferences updated.',
        data: notifications,
      });
    } catch (error) {
      next(error);
    }
  },

  async addBlockedIp(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const { ip } = req.body;
      if (!ip) throw new AppError('IP address is required.', 400);
      const blockedIps = await settingsService.addBlockedIp(ip, req.user?.userId);
      res.json({ success: true, message: `Blocked IP ${ip}.`, data: blockedIps });
    } catch (error) {
      next(error);
    }
  },

  async removeBlockedIp(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const ip = req.params.ip;
      if (!ip) throw new AppError('IP parameter is required.', 400);
      const blockedIps = await settingsService.removeBlockedIp(ip, req.user?.userId);
      res.json({ success: true, message: `Unblocked IP ${ip}.`, data: blockedIps });
    } catch (error) {
      next(error);
    }
  },

  async testNotification(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await notificationService.sendTestNotification();
      res.json({
        success: true,
        message: 'Notification dispatch test completed.',
        data: result,
      });
    } catch (error) {
      next(error);
    }
  },
};
