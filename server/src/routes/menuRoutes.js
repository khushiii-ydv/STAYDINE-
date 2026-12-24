import { Router } from 'express';
import {
  createCategory,
  createMenuItem,
  deleteCategory,
  deleteMenuItem,
  getCategories,
  getMenu,
  toggleAvailability,
  updateCategory,
  updateMenuItem,
} from '../controllers/menuController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { requireActiveTenant, requirePermission } from '../middleware/permissionMiddleware.js';
import { validateBody } from '../middleware/validateMiddleware.js';
import {
  createCategorySchema,
  createMenuItemSchema,
  updateAvailabilitySchema,
  updateCategorySchema,
  updateMenuItemSchema,
} from '../validators/menuValidator.js';

const router = Router();

router.use(authenticate, requireActiveTenant);

// Categories
router.get('/categories', requirePermission('menu.view', 'menu.manage'), getCategories);
router.post(
  '/categories',
  requirePermission('menu.manage'),
  validateBody(createCategorySchema),
  createCategory
);
router.put(
  '/categories/:id',
  requirePermission('menu.manage'),
  validateBody(updateCategorySchema),
  updateCategory
);
router.delete('/categories/:id', requirePermission('menu.manage'), deleteCategory);

// Menu items
router.get('/', requirePermission('menu.view', 'menu.manage'), getMenu);
router.post('/', requirePermission('menu.manage'), validateBody(createMenuItemSchema), createMenuItem);
router.put('/:id', requirePermission('menu.manage'), validateBody(updateMenuItemSchema), updateMenuItem);
router.patch(
  '/:id/availability',
  requirePermission('menu.manage'),
  validateBody(updateAvailabilitySchema),
  toggleAvailability
);
router.delete('/:id', requirePermission('menu.manage'), deleteMenuItem);

export default router;
