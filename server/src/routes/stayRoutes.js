import { Router } from 'express';
import { addRoomCharge, checkIn, checkOut, getStay, getStays } from '../controllers/stayController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { requireActiveTenant, requirePermission } from '../middleware/permissionMiddleware.js';
import { validateBody } from '../middleware/validateMiddleware.js';
import { addRoomChargeSchema, checkInSchema, checkOutSchema } from '../validators/stayValidator.js';

const router = Router();

router.use(authenticate, requireActiveTenant);

router.get('/', requirePermission('stays.manage', 'rooms.view', 'room_service.manage', 'billing.lodging'), getStays);
router.post('/check-in', requirePermission('stays.manage'), validateBody(checkInSchema), checkIn);
router.post('/:id/check-in', requirePermission('stays.manage'), validateBody(checkInSchema), checkIn);
router.post('/:id/check-out', requirePermission('stays.manage'), validateBody(checkOutSchema), checkOut);
router.post('/:id/charges', requirePermission('stays.manage'), validateBody(addRoomChargeSchema), addRoomCharge);
router.get('/:id', requirePermission('stays.manage', 'rooms.view', 'room_service.manage', 'billing.lodging'), getStay);

export default router;
