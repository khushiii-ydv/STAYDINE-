import { Router } from 'express';
import { getRevenue, getStats } from '../controllers/dashboardController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { requireActiveTenant, requirePermission } from '../middleware/permissionMiddleware.js';

const router = Router();

router.use(authenticate, requireActiveTenant);

router.get('/stats', requirePermission('dashboard.view'), getStats);
router.get('/revenue', requirePermission('reports.view'), getRevenue);

export default router;
