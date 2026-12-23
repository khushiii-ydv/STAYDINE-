import { Router } from 'express';
import {
  createRestaurantInvoice,
  getBillableSessions,
  getRestaurantBillPreview,
} from '../controllers/billingController.js';
import { createStayInvoice, getStayBillPreview } from '../controllers/stayController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { authorize, ROLES } from '../middleware/roleMiddleware.js';
import { validateBody } from '../middleware/validateMiddleware.js';
import { generateRestaurantInvoiceSchema } from '../validators/billingValidator.js';
import { generateStayInvoiceSchema } from '../validators/stayValidator.js';

const router = Router();

router.use(authenticate);

router.get('/restaurant/sessions', getBillableSessions);
router.get('/restaurant/preview/:sessionId', getRestaurantBillPreview);
router.post(
  '/restaurant/:sessionId',
  validateBody(generateRestaurantInvoiceSchema),
  createRestaurantInvoice
);

router.get(
  '/stay/preview/:stayId',
  authorize(ROLES.ADMIN, ROLES.RECEPTIONIST),
  getStayBillPreview
);
router.post(
  '/stay/:stayId',
  authorize(ROLES.ADMIN, ROLES.RECEPTIONIST),
  validateBody(generateStayInvoiceSchema),
  createStayInvoice
);

export default router;
