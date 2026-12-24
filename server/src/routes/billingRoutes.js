import { Router } from 'express';
import {
  createRestaurantInvoice,
  getBillableSessions,
  getRestaurantBillPreview,
} from '../controllers/billingController.js';
import { createStayInvoice, getStayBillPreview } from '../controllers/stayController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { requireActiveTenant, requirePermission } from '../middleware/permissionMiddleware.js';
import { validateBody } from '../middleware/validateMiddleware.js';
import { generateRestaurantInvoiceSchema } from '../validators/billingValidator.js';
import { generateStayInvoiceSchema } from '../validators/stayValidator.js';

const router = Router();

router.use(authenticate, requireActiveTenant);

router.get('/restaurant/sessions', requirePermission('billing.restaurant'), getBillableSessions);
router.get('/restaurant/preview/:sessionId', requirePermission('billing.restaurant'), getRestaurantBillPreview);
router.post(
  '/restaurant/:sessionId',
  requirePermission('billing.restaurant'),
  validateBody(generateRestaurantInvoiceSchema),
  createRestaurantInvoice
);

router.get('/stay/preview/:stayId', requirePermission('billing.lodging'), getStayBillPreview);
router.post(
  '/stay/:stayId',
  requirePermission('billing.lodging'),
  validateBody(generateStayInvoiceSchema),
  createStayInvoice
);

export default router;
