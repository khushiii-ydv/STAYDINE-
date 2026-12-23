import { Router } from 'express';
import { createStaff, getStaff, updateStaff } from '../controllers/staffController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { authorize, ROLES } from '../middleware/roleMiddleware.js';
import { validateBody } from '../middleware/validateMiddleware.js';
import { createStaffSchema, updateStaffSchema } from '../validators/staffValidator.js';

const router = Router();

router.use(authenticate);
router.use(authorize(ROLES.ADMIN));

router.get('/', getStaff);
router.post('/', validateBody(createStaffSchema), createStaff);
router.put('/:id', validateBody(updateStaffSchema), updateStaff);

export default router;
