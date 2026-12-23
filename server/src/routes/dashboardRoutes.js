import { Router } from 'express';
import { getRevenue, getStats } from '../controllers/dashboardController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { authorize, ROLES } from '../middleware/roleMiddleware.js';

const router = Router();

router.use(authenticate);

router.get('/stats', getStats);
router.get('/revenue', authorize(ROLES.ADMIN, ROLES.RECEPTIONIST), getRevenue);

export default router;
