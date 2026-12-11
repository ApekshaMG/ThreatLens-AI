import { Router } from 'express';
import { alertController } from '../controllers/alert.controller';
import { authenticateJwt, requireRoles } from '../middleware/auth.middleware';

const router = Router();

router.get('/', authenticateJwt, alertController.list);
router.patch('/:id', authenticateJwt, requireRoles('ADMIN', 'SOC_ANALYST'), alertController.updateStatus);
router.post('/block-ip', authenticateJwt, requireRoles('ADMIN', 'SOC_ANALYST'), alertController.blockSourceIp);

export default router;
