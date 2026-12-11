import { Request, Response, NextFunction } from 'express';
import { AuthenticatedRequest } from '../middleware/auth.middleware';
import { AppError } from '../middleware/error.middleware';
import { reportService } from '../services/report.service';

export const reportController = {
  async list(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const reports = await reportService.listReports();
      res.json({ success: true, data: reports });
    } catch (error) {
      next(error);
    }
  },

  async generate(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const { title, reportType, hoursBack, format } = req.body;
      if (!title || !reportType) {
        throw new AppError('title and reportType are required.', 400);
      }

      const report = await reportService.generateReport({
        title,
        reportType,
        hoursBack: hoursBack ? Number(hoursBack) : 24,
        format,
        userId: req.user?.userId,
      });

      res.status(201).json({
        success: true,
        message: 'Security intelligence report generated.',
        data: report,
      });
    } catch (error) {
      next(error);
    }
  },

  async exportReport(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const reportId = Number(req.params.id);
      if (!Number.isInteger(reportId) || reportId <= 0) {
        throw new AppError('Invalid report ID.', 400);
      }

      const format = String(req.query.format || 'csv').toLowerCase();

      if (format === 'pdf') {
        const { filename, buffer } = await reportService.exportReportPdf(reportId);
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
        res.send(buffer);
        return;
      }

      if (format === 'json') {
        const { filename, content } = await reportService.exportReportJson(reportId);
        res.setHeader('Content-Type', 'application/json');
        res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
        res.send(content);
        return;
      }

      const { filename, content } = await reportService.exportReportCsv(reportId);
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.send(content);
    } catch (error) {
      next(error);
    }
  },
};
