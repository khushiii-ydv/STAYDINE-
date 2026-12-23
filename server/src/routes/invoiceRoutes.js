import { Router } from 'express';
import { getInvoice, getInvoices } from '../controllers/billingController.js';
import { authenticate } from '../middleware/authMiddleware.js';

const router = Router();

router.use(authenticate);

router.get('/', getInvoices);
router.get('/:id', getInvoice);

export default router;
