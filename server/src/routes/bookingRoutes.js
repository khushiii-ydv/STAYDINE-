import { Router } from 'express';
import {
  cancelBooking,
  checkAvailability,
  createBooking,
  getBooking,
  getBookings,
  updateBooking,
} from '../controllers/bookingController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { requireActiveTenant, requirePermission } from '../middleware/permissionMiddleware.js';
import { validateBody, validateQuery } from '../middleware/validateMiddleware.js';
import {
  availabilityQuerySchema,
  createBookingSchema,
  updateBookingSchema,
} from '../validators/bookingValidator.js';

const router = Router();

router.use(authenticate, requireActiveTenant);

router.get(
  '/availability',
  requirePermission('bookings.view', 'bookings.manage', 'stays.manage'),
  validateQuery(availabilityQuerySchema),
  checkAvailability
);
router.get('/', requirePermission('bookings.view', 'bookings.manage', 'stays.manage'), getBookings);
router.post('/', requirePermission('bookings.manage'), validateBody(createBookingSchema), createBooking);
router.get('/:id', requirePermission('bookings.view', 'bookings.manage', 'stays.manage'), getBooking);
router.put('/:id', requirePermission('bookings.manage'), validateBody(updateBookingSchema), updateBooking);
router.patch('/:id/cancel', requirePermission('bookings.manage'), cancelBooking);

export default router;
