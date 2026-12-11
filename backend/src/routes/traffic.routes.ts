import { Router } from 'express';
import { trafficController } from '../controllers/traffic.controller';
import { authenticateJwt } from '../middleware/auth.middleware';

const router = Router();

router.get('/', authenticateJwt, trafficController.list);
router.get('/stream', authenticateJwt, trafficController.stream);
router.post('/ingest', authenticateJwt, trafficController.ingest);
router.post('/simulate', authenticateJwt, trafficController.simulate);

export default router;
