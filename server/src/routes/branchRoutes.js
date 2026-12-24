import { Router } from 'express';
import { createBranch, getBranches, updateBranch } from '../controllers/organizationController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { requireActiveTenant, requirePermission } from '../middleware/permissionMiddleware.js';
import { validateBody } from '../middleware/validateMiddleware.js';
import { createBranchSchema, updateBranchSchema } from '../validators/organizationValidator.js';

const router = Router();

router.use(authenticate, requireActiveTenant);

router.get('/', requirePermission('branches.view', 'branches.manage', 'staff.manage'), getBranches);
router.post('/', requirePermission('branches.manage'), validateBody(createBranchSchema), createBranch);
router.put('/:id', requirePermission('branches.manage'), validateBody(updateBranchSchema), updateBranch);

export default router;
