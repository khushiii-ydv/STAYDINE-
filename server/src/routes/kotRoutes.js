import { Router } from 'express';
import { createKot, getKots, updateKotStatus } from '../controllers/kotController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { validateBody } from '../middleware/validateMiddleware.js';
import { createKotSchema, updateKotStatusSchema } from '../validators/kotValidator.js';

const router = Router();

router.use(authenticate);

router.get('/', getKots);
router.post('/', validateBody(createKotSchema), createKot);
router.patch('/:id/status', validateBody(updateKotStatusSchema), updateKotStatus);

export default router;
