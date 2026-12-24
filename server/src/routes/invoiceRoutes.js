import { Router } from 'express';
import { getInvoice, getInvoices } from '../controllers/billingController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { requireActiveTenant, requirePermission } from '../middleware/permissionMiddleware.js';

const router = Router();

router.use(authenticate, requireActiveTenant);

router.get('/', requirePermission('billing.view', 'billing.restaurant', 'billing.lodging'), getInvoices);
router.get('/:id', requirePermission('billing.view', 'billing.restaurant', 'billing.lodging'), getInvoice);

export default router;
