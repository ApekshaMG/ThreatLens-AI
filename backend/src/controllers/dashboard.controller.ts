import { Request, Response, NextFunction } from 'express';
import { analyticsService } from '../services/analytics.service';

export const dashboardController = {
  async getSummary(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const summary = await analyticsService.getDashboardSummary();
      res.json({ success: true, data: summary });
    } catch (error) {
      next(error);
    }
  },
};
