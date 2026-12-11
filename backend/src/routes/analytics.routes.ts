import { Router } from 'express';
import { analyticsController } from '../controllers/analytics.controller';
import { authenticateJwt } from '../middleware/auth.middleware';

const router = Router();

router.get('/threats', authenticateJwt, analyticsController.getThreatAnalytics);

export default router;
