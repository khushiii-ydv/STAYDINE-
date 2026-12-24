import { Router } from 'express';
import {
  createStaff,
  getInvitations,
  getRoles,
  getStaff,
  inviteStaff,
  removeMember,
  resendInvite,
  revokeInvite,
  updateStaff,
} from '../controllers/staffController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { requireActiveTenant, requirePermission } from '../middleware/permissionMiddleware.js';
import { validateBody } from '../middleware/validateMiddleware.js';
import {
  createInvitationSchema,
  createStaffSchema,
  updateStaffSchema,
} from '../validators/staffValidator.js';

const router = Router();

router.use(authenticate, requireActiveTenant);

router.get('/roles', requirePermission('staff.view', 'staff.manage'), getRoles);
router.get('/invitations', requirePermission('staff.view', 'staff.manage'), getInvitations);
router.post(
  '/invite',
  requirePermission('staff.manage'),
  validateBody(createInvitationSchema),
  inviteStaff
);
router.post('/invitations/:id/resend', requirePermission('staff.manage'), resendInvite);
router.patch('/invitations/:id/revoke', requirePermission('staff.manage'), revokeInvite);

router.get('/', requirePermission('staff.view', 'staff.manage'), getStaff);
router.post('/', requirePermission('staff.manage'), validateBody(createStaffSchema), createStaff);
router.put('/:id', requirePermission('staff.manage'), validateBody(updateStaffSchema), updateStaff);
router.delete('/:membershipId', requirePermission('staff.manage'), removeMember);

export default router;
