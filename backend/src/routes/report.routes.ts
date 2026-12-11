import { Router } from 'express';
import { reportController } from '../controllers/report.controller';
import { authenticateJwt, requireRoles } from '../middleware/auth.middleware';

const router = Router();

router.get('/', authenticateJwt, reportController.list);
router.post('/generate', authenticateJwt, requireRoles('ADMIN', 'SOC_ANALYST'), reportController.generate);
router.get('/:id/export', authenticateJwt, reportController.exportReport);

export default router;
