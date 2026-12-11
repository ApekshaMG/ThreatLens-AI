import { Router } from 'express';
import { settingsController } from '../controllers/settings.controller';
import { authenticateJwt, requireRoles } from '../middleware/auth.middleware';

const router = Router();

router.get('/', authenticateJwt, settingsController.getAll);
router.put('/thresholds', authenticateJwt, requireRoles('ADMIN', 'SOC_ANALYST'), settingsController.updateThresholds);
router.put('/notifications', authenticateJwt, requireRoles('ADMIN', 'SOC_ANALYST'), settingsController.updateNotifications);
router.post('/blocked-ips', authenticateJwt, requireRoles('ADMIN', 'SOC_ANALYST'), settingsController.addBlockedIp);
router.delete('/blocked-ips/:ip', authenticateJwt, requireRoles('ADMIN', 'SOC_ANALYST'), settingsController.removeBlockedIp);
router.post('/test-notification', authenticateJwt, requireRoles('ADMIN', 'SOC_ANALYST'), settingsController.testNotification);

export default router;
