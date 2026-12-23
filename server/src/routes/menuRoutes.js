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
import { authorize, ROLES } from '../middleware/roleMiddleware.js';
import { validateBody } from '../middleware/validateMiddleware.js';
import {
  createCategorySchema,
  createMenuItemSchema,
  updateAvailabilitySchema,
  updateCategorySchema,
  updateMenuItemSchema,
} from '../validators/menuValidator.js';

const router = Router();

router.use(authenticate);

// Categories
router.get('/categories', getCategories);
router.post('/categories', authorize(ROLES.ADMIN), validateBody(createCategorySchema), createCategory);
router.put('/categories/:id', authorize(ROLES.ADMIN), validateBody(updateCategorySchema), updateCategory);
router.delete('/categories/:id', authorize(ROLES.ADMIN), deleteCategory);

// Menu items
router.get('/', getMenu);
router.post('/', authorize(ROLES.ADMIN), validateBody(createMenuItemSchema), createMenuItem);
router.put('/:id', authorize(ROLES.ADMIN), validateBody(updateMenuItemSchema), updateMenuItem);
router.patch(
  '/:id/availability',
  authorize(ROLES.ADMIN),
  validateBody(updateAvailabilitySchema),
  toggleAvailability
);
router.delete('/:id', authorize(ROLES.ADMIN), deleteMenuItem);

export default router;
