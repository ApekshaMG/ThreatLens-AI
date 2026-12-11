import { Router } from 'express';
import { dashboardController } from '../controllers/dashboard.controller';
import { authenticateJwt } from '../middleware/auth.middleware';

const router = Router();

router.get('/summary', authenticateJwt, dashboardController.getSummary);

export default router;
