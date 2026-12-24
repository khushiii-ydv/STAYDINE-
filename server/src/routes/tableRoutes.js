import { Router } from 'express';
import {
  createReservation,
  createTable,
  getTable,
  getTables,
  openSession,
  updateReservationStatus,
  updateTable,
  updateTableStatus,
} from '../controllers/tableController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { requireActiveTenant, requirePermission } from '../middleware/permissionMiddleware.js';
import { validateBody } from '../middleware/validateMiddleware.js';
import {
  createTableReservationSchema,
  createTableSchema,
  openSessionSchema,
  updateReservationStatusSchema,
  updateTableSchema,
  updateTableStatusSchema,
} from '../validators/tableValidator.js';

const router = Router();

router.use(authenticate, requireActiveTenant);

router.get('/', requirePermission('tables.view', 'tables.manage', 'tables.configure'), getTables);
router.get('/:id', requirePermission('tables.view', 'tables.manage', 'tables.configure'), getTable);
router.post('/', requirePermission('tables.configure'), validateBody(createTableSchema), createTable);
router.put('/:id', requirePermission('tables.configure'), validateBody(updateTableSchema), updateTable);
router.patch(
  '/:id/status',
  requirePermission('tables.manage'),
  validateBody(updateTableStatusSchema),
  updateTableStatus
);
router.post(
  '/:id/open-session',
  requirePermission('tables.manage'),
  validateBody(openSessionSchema),
  openSession
);
router.post(
  '/:id/reservations',
  requirePermission('tables.manage'),
  validateBody(createTableReservationSchema),
  createReservation
);
router.patch(
  '/reservations/:reservationId',
  requirePermission('tables.manage'),
  validateBody(updateReservationStatusSchema),
  updateReservationStatus
);

export default router;
