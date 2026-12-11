import { Request, Response, NextFunction } from 'express';
import { analyticsService } from '../services/analytics.service';

export const analyticsController = {
  async getThreatAnalytics(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await analyticsService.getThreatAnalytics();
      res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  },
};
