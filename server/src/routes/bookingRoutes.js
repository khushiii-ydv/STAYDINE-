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
import { authorize, ROLES } from '../middleware/roleMiddleware.js';
import { validateBody, validateQuery } from '../middleware/validateMiddleware.js';
import {
  availabilityQuerySchema,
  createBookingSchema,
  updateBookingSchema,
} from '../validators/bookingValidator.js';

const router = Router();

router.use(authenticate);
router.use(authorize(ROLES.ADMIN, ROLES.RECEPTIONIST));

router.get('/availability', validateQuery(availabilityQuerySchema), checkAvailability);
router.get('/', getBookings);
router.post('/', validateBody(createBookingSchema), createBooking);
router.get('/:id', getBooking);
router.put('/:id', validateBody(updateBookingSchema), updateBooking);
router.patch('/:id/cancel', cancelBooking);

export default router;
