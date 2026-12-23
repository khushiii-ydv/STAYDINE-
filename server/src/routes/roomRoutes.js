import { Router } from 'express';
import {
  createRoom,
  getRoom,
  getRooms,
  updateRoom,
  updateRoomStatus,
} from '../controllers/roomController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { authorize, ROLES } from '../middleware/roleMiddleware.js';
import { validateBody } from '../middleware/validateMiddleware.js';
import {
  createRoomSchema,
  updateRoomSchema,
  updateRoomStatusSchema,
} from '../validators/roomValidator.js';

const router = Router();

router.use(authenticate);
router.use(authorize(ROLES.ADMIN, ROLES.RECEPTIONIST));

router.get('/', getRooms);
router.get('/:id', getRoom);
router.post('/', authorize(ROLES.ADMIN), validateBody(createRoomSchema), createRoom);
router.put('/:id', authorize(ROLES.ADMIN), validateBody(updateRoomSchema), updateRoom);
router.patch('/:id/status', validateBody(updateRoomStatusSchema), updateRoomStatus);

export default router;
