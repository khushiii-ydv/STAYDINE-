import { Router } from 'express';
import {
  bookingReport,
  occupancyReport,
  orderReport,
  revenueReport,
} from '../controllers/reportController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { requireActiveTenant, requirePermission } from '../middleware/permissionMiddleware.js';

const router = Router();

router.use(authenticate, requireActiveTenant, requirePermission('reports.view'));

router.get('/revenue', revenueReport);
router.get('/orders', orderReport);
router.get('/bookings', bookingReport);
router.get('/occupancy', occupancyReport);

export default router;
