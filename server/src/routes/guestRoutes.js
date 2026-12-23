import { Router } from 'express';
import { createGuest, getGuest, getGuests, updateGuest } from '../controllers/guestController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { authorize, ROLES } from '../middleware/roleMiddleware.js';
import { validateBody } from '../middleware/validateMiddleware.js';
import { createGuestSchema, updateGuestSchema } from '../validators/guestValidator.js';

const router = Router();

router.use(authenticate);
router.use(authorize(ROLES.ADMIN, ROLES.RECEPTIONIST));

router.get('/', getGuests);
router.post('/', validateBody(createGuestSchema), createGuest);
router.get('/:id', getGuest);
router.put('/:id', validateBody(updateGuestSchema), updateGuest);

export default router;
