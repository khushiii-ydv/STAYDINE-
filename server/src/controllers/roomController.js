import { asyncHandler, sendSuccess } from '../utils/apiResponse.js';
import { buildTenantScope } from '../middleware/permissionMiddleware.js';
import {
  createRoom as createRoomService,
  getRoomById,
  listRooms,
  updateRoom as updateRoomService,
  updateRoomStatus as updateRoomStatusService,
} from '../services/roomService.js';

export const getRooms = asyncHandler(async (req, res) => {
  const scope = buildTenantScope(req);
  const { floor, category, status, includeInactive } = req.query;
  const allowInactive =
    (scope.roleKey === 'BUSINESS_OWNER' || scope.permissions.has('rooms.configure')) &&
    includeInactive === 'true';
  const rooms = await listRooms(scope, {
    floor: floor !== undefined ? floor : undefined,
    category: category || undefined,
    status: status || undefined,
    includeInactive: allowInactive,
  });

  return sendSuccess(res, {
    message: 'Rooms fetched successfully',
    data: { rooms },
  });
});

export const getRoom = asyncHandler(async (req, res) => {
  const room = await getRoomById(buildTenantScope(req), req.params.id);
  return sendSuccess(res, {
    message: 'Room details fetched',
    data: { room },
  });
});

export const createRoom = asyncHandler(async (req, res) => {
  const room = await createRoomService(buildTenantScope(req), req.body);
  return sendSuccess(res, {
    statusCode: 201,
    message: `Room ${room.roomNumber} created`,
    data: { room },
  });
});

export const updateRoom = asyncHandler(async (req, res) => {
  const room = await updateRoomService(buildTenantScope(req), req.params.id, req.body);
  return sendSuccess(res, {
    message: `Room ${room.roomNumber} updated`,
    data: { room },
  });
});

export const updateRoomStatus = asyncHandler(async (req, res) => {
  const room = await updateRoomStatusService(buildTenantScope(req), req.params.id, req.body.status);
  return sendSuccess(res, {
    message: `Room ${room.roomNumber} marked as ${room.status}`,
    data: { room },
  });
});
