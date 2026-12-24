import { Router } from 'express';
import {
  createTax,
  getAppSettings,
  getTaxes,
  updateAppSettings,
  updateTax,
} from '../controllers/settingsController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { requireActiveTenant, requirePermission } from '../middleware/permissionMiddleware.js';
import { validateBody } from '../middleware/validateMiddleware.js';
import {
  createTaxSchema,
  updateAppSettingsSchema,
  updateTaxSchema,
} from '../validators/settingsValidator.js';

const router = Router();

router.use(authenticate, requireActiveTenant);

// Read access required for invoice previews, PDF headers, and bill calculations
router.get('/taxes', getTaxes);
router.post('/taxes', requirePermission('settings.manage'), validateBody(createTaxSchema), createTax);
router.put('/taxes/:id', requirePermission('settings.manage'), validateBody(updateTaxSchema), updateTax);

router.get('/app', getAppSettings);
router.put('/app', requirePermission('settings.manage'), validateBody(updateAppSettingsSchema), updateAppSettings);

export default router;
