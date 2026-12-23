import { Router } from 'express';
import {
  createRestaurantInvoice,
  getBillableSessions,
  getRestaurantBillPreview,
} from '../controllers/billingController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { validateBody } from '../middleware/validateMiddleware.js';
import { generateRestaurantInvoiceSchema } from '../validators/billingValidator.js';

const router = Router();

router.use(authenticate);

router.get('/restaurant/sessions', getBillableSessions);
router.get('/restaurant/preview/:sessionId', getRestaurantBillPreview);
router.post(
  '/restaurant/:sessionId',
  validateBody(generateRestaurantInvoiceSchema),
  createRestaurantInvoice
);

export default router;
