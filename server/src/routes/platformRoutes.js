import { Router } from 'express';
import {
  approveOrganization,
  getAuditLogs,
  getOrganization,
  getOrganizations,
  getSubscriptions,
  getUsers,
  manualOnboard,
  overview,
  reactivateOrganization,
  rejectOrganization,
  suspendOrganization,
  toggleUserStatus,
  updateSubscription,
} from '../controllers/platformController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { requirePlatformAdmin } from '../middleware/platformAdminMiddleware.js';
import { validateBody } from '../middleware/validateMiddleware.js';
import {
  manualOnboardOrganizationSchema,
  rejectOrganizationSchema,
  suspendOrganizationSchema,
  toggleUserStatusSchema,
  updateSubscriptionSchema,
} from '../validators/platformValidator.js';

const router = Router();

router.use(authenticate, requirePlatformAdmin);

router.get('/overview', overview);

router.get('/organizations', getOrganizations);
router.post(
  '/organizations/manual',
  validateBody(manualOnboardOrganizationSchema),
  manualOnboard
);
router.get('/organizations/:id', getOrganization);
router.patch('/organizations/:id/approve', approveOrganization);
router.patch(
  '/organizations/:id/reject',
  validateBody(rejectOrganizationSchema),
  rejectOrganization
);
router.patch(
  '/organizations/:id/suspend',
  validateBody(suspendOrganizationSchema),
  suspendOrganization
);
router.patch('/organizations/:id/reactivate', reactivateOrganization);

router.get('/users', getUsers);
router.patch('/users/:id/status', validateBody(toggleUserStatusSchema), toggleUserStatus);

router.get('/subscriptions', getSubscriptions);
router.put(
  '/subscriptions/:organizationId',
  validateBody(updateSubscriptionSchema),
  updateSubscription
);

router.get('/audit-logs', getAuditLogs);

export default router;
