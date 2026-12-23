import { Router } from 'express';
import {
  createTax,
  getAppSettings,
  getTaxes,
  updateAppSettings,
  updateTax,
} from '../controllers/settingsController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { authorize, ROLES } from '../middleware/roleMiddleware.js';
import { validateBody } from '../middleware/validateMiddleware.js';
import {
  createTaxSchema,
  updateAppSettingsSchema,
  updateTaxSchema,
} from '../validators/settingsValidator.js';

const router = Router();

router.use(authenticate);

router.get('/taxes', getTaxes);
router.post('/taxes', authorize(ROLES.ADMIN), validateBody(createTaxSchema), createTax);
router.put('/taxes/:id', authorize(ROLES.ADMIN), validateBody(updateTaxSchema), updateTax);

router.get('/app', getAppSettings);
router.put('/app', authorize(ROLES.ADMIN), validateBody(updateAppSettingsSchema), updateAppSettings);

export default router;
