import { Router } from 'express';
import {
  createOrder,
  getOrder,
  getOrders,
  updateOrder,
  updateOrderStatus,
} from '../controllers/orderController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { validateBody } from '../middleware/validateMiddleware.js';
import {
  createOrderSchema,
  updateOrderSchema,
  updateOrderStatusSchema,
} from '../validators/orderValidator.js';

const router = Router();

router.use(authenticate);

router.get('/', getOrders);
router.get('/:id', getOrder);
router.post('/', validateBody(createOrderSchema), createOrder);
router.put('/:id', validateBody(updateOrderSchema), updateOrder);
router.patch('/:id/status', validateBody(updateOrderStatusSchema), updateOrderStatus);

export default router;
