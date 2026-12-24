import { Router } from 'express';
import { createKot, getKots, updateKotStatus } from '../controllers/kotController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { requireActiveTenant, requirePermission } from '../middleware/permissionMiddleware.js';
import { validateBody } from '../middleware/validateMiddleware.js';
import { createKotSchema, updateKotStatusSchema } from '../validators/kotValidator.js';

const router = Router();

router.use(authenticate, requireActiveTenant);

router.get('/', requirePermission('kot.view', 'kot.send', 'kot.update'), getKots);
router.post('/', requirePermission('kot.send'), validateBody(createKotSchema), createKot);
router.patch(
  '/:id/status',
  requirePermission('kot.update'),
  validateBody(updateKotStatusSchema),
  updateKotStatus
);

export default router;
