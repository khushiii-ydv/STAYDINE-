import { Router } from 'express';
import {
  createRoom,
  getRoom,
  getRooms,
  updateRoom,
  updateRoomStatus,
} from '../controllers/roomController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { requireActiveTenant, requirePermission } from '../middleware/permissionMiddleware.js';
import { validateBody } from '../middleware/validateMiddleware.js';
import {
  createRoomSchema,
  updateRoomSchema,
  updateRoomStatusSchema,
} from '../validators/roomValidator.js';

const router = Router();

router.use(authenticate, requireActiveTenant);

router.get('/', requirePermission('rooms.view', 'rooms.status', 'rooms.configure', 'room_service.manage'), getRooms);
router.get('/:id', requirePermission('rooms.view', 'rooms.status', 'rooms.configure', 'room_service.manage'), getRoom);
router.post('/', requirePermission('rooms.configure'), validateBody(createRoomSchema), createRoom);
router.put('/:id', requirePermission('rooms.configure'), validateBody(updateRoomSchema), updateRoom);
router.patch(
  '/:id/status',
  requirePermission('rooms.status', 'rooms.configure'),
  validateBody(updateRoomStatusSchema),
  updateRoomStatus
);

export default router;
