import { Router } from 'express';
import { getOrganization, updateOrganization } from '../controllers/organizationController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { requireActiveTenant, requirePermission } from '../middleware/permissionMiddleware.js';
import { validateBody } from '../middleware/validateMiddleware.js';
import { updateOrganizationSchema } from '../validators/organizationValidator.js';

const router = Router();

router.use(authenticate, requireActiveTenant);

router.get('/', getOrganization);
router.put(
  '/',
  requirePermission('organization.manage'),
  validateBody(updateOrganizationSchema),
  updateOrganization
);

export default router;
