import { Router } from 'express';
import { createPayment, getPayment, getPayments } from '../controllers/paymentController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { requireActiveTenant, requirePermission } from '../middleware/permissionMiddleware.js';
import { validateBody } from '../middleware/validateMiddleware.js';
import { createPaymentSchema } from '../validators/billingValidator.js';

const router = Router();

router.use(authenticate, requireActiveTenant);

router.post('/', requirePermission('payments.collect'), validateBody(createPaymentSchema), createPayment);
router.get('/', requirePermission('payments.view', 'payments.collect'), getPayments);
router.get('/:id', requirePermission('payments.view', 'payments.collect'), getPayment);

export default router;
