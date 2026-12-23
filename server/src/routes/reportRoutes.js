import { Router } from 'express';
import {
  bookingReport,
  occupancyReport,
  orderReport,
  revenueReport,
} from '../controllers/reportController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { authorize, ROLES } from '../middleware/roleMiddleware.js';

const router = Router();

router.use(authenticate);
router.use(authorize(ROLES.ADMIN, ROLES.RECEPTIONIST));

router.get('/revenue', revenueReport);
router.get('/orders', orderReport);
router.get('/bookings', bookingReport);
router.get('/occupancy', occupancyReport);

export default router;
