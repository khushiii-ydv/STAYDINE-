import { Router } from 'express';
import { createRoomServiceOrder, getRoomServiceOrders } from '../controllers/stayController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { requireActiveTenant, requirePermission } from '../middleware/permissionMiddleware.js';
import { validateBody } from '../middleware/validateMiddleware.js';
import { createRoomServiceOrderSchema } from '../validators/stayValidator.js';

const router = Router();

router.use(authenticate, requireActiveTenant, requirePermission('room_service.manage'));

router.post('/orders', validateBody(createRoomServiceOrderSchema), createRoomServiceOrder);
router.get('/orders/:stayId', getRoomServiceOrders);

export default router;
