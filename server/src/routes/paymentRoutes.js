import { Router } from 'express';
import { createPayment, getPayment, getPayments } from '../controllers/paymentController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { validateBody } from '../middleware/validateMiddleware.js';
import { createPaymentSchema } from '../validators/billingValidator.js';

const router = Router();

router.use(authenticate);

router.post('/', validateBody(createPaymentSchema), createPayment);
router.get('/', getPayments);
router.get('/:id', getPayment);

export default router;
