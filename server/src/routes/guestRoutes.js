import { Router } from 'express';
import { createGuest, getGuest, getGuests, updateGuest } from '../controllers/guestController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { requireActiveTenant, requirePermission } from '../middleware/permissionMiddleware.js';
import { validateBody } from '../middleware/validateMiddleware.js';
import { createGuestSchema, updateGuestSchema } from '../validators/guestValidator.js';

const router = Router();

router.use(authenticate, requireActiveTenant);

router.get('/', requirePermission('guests.view', 'guests.manage'), getGuests);
router.post('/', requirePermission('guests.manage'), validateBody(createGuestSchema), createGuest);
router.get('/:id', requirePermission('guests.view', 'guests.manage'), getGuest);
router.put('/:id', requirePermission('guests.manage'), validateBody(updateGuestSchema), updateGuest);

export default router;
