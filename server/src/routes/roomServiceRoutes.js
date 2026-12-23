import { Router } from 'express';
import { createRoomServiceOrder, getRoomServiceOrders } from '../controllers/stayController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { authorize, ROLES } from '../middleware/roleMiddleware.js';
import { validateBody } from '../middleware/validateMiddleware.js';
import { createRoomServiceOrderSchema } from '../validators/stayValidator.js';

const router = Router();

router.use(authenticate);
router.use(authorize(ROLES.ADMIN, ROLES.RECEPTIONIST, ROLES.WAITER));

router.post('/orders', validateBody(createRoomServiceOrderSchema), createRoomServiceOrder);
router.get('/orders/:stayId', getRoomServiceOrders);

export default router;
