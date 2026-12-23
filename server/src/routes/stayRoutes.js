import { Router } from 'express';
import { addRoomCharge, checkIn, checkOut, getStay, getStays } from '../controllers/stayController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { authorize, ROLES } from '../middleware/roleMiddleware.js';
import { validateBody } from '../middleware/validateMiddleware.js';
import { addRoomChargeSchema, checkInSchema, checkOutSchema } from '../validators/stayValidator.js';

const router = Router();

router.use(authenticate);
router.use(authorize(ROLES.ADMIN, ROLES.RECEPTIONIST));

router.get('/', getStays);
router.post('/check-in', validateBody(checkInSchema), checkIn);
router.post('/:id/check-in', validateBody(checkInSchema), checkIn);
router.post('/:id/check-out', validateBody(checkOutSchema), checkOut);
router.post('/:id/charges', validateBody(addRoomChargeSchema), addRoomCharge);
router.get('/:id', getStay);

export default router;
