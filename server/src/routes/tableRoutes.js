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
import { authorize, ROLES } from '../middleware/roleMiddleware.js';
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

router.use(authenticate);

router.get('/', getTables);
router.get('/:id', getTable);
router.post('/', authorize(ROLES.ADMIN), validateBody(createTableSchema), createTable);
router.put('/:id', authorize(ROLES.ADMIN), validateBody(updateTableSchema), updateTable);
router.patch('/:id/status', validateBody(updateTableStatusSchema), updateTableStatus);
router.post('/:id/open-session', validateBody(openSessionSchema), openSession);
router.post('/:id/reservations', validateBody(createTableReservationSchema), createReservation);
router.patch(
  '/reservations/:reservationId',
  validateBody(updateReservationStatusSchema),
  updateReservationStatus
);

export default router;
