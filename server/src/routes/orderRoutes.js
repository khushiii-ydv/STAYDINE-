import { Router } from 'express';
import {
  createOrder,
  getOrder,
  getOrders,
  updateOrder,
  updateOrderStatus,
} from '../controllers/orderController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { requireActiveTenant, requirePermission } from '../middleware/permissionMiddleware.js';
import { validateBody } from '../middleware/validateMiddleware.js';
import {
  createOrderSchema,
  updateOrderSchema,
  updateOrderStatusSchema,
} from '../validators/orderValidator.js';

const router = Router();

router.use(authenticate, requireActiveTenant);

router.get('/', requirePermission('orders.view', 'orders.manage'), getOrders);
router.get('/:id', requirePermission('orders.view', 'orders.manage'), getOrder);
router.post('/', requirePermission('orders.manage'), validateBody(createOrderSchema), createOrder);
router.put('/:id', requirePermission('orders.manage'), validateBody(updateOrderSchema), updateOrder);
router.patch(
  '/:id/status',
  requirePermission('orders.manage'),
  validateBody(updateOrderStatusSchema),
  updateOrderStatus
);

export default router;
