import { asyncHandler, sendSuccess } from '../utils/apiResponse.js';
import {
  createRoom as createRoomService,
  getRoomById,
  listRooms,
  updateRoom as updateRoomService,
  updateRoomStatus as updateRoomStatusService,
} from '../services/roomService.js';

export const getRooms = asyncHandler(async (req, res) => {
  const { floor, category, status, includeInactive } = req.query;
  const allowInactive = req.user.role === 'ADMIN' && includeInactive === 'true';
  const rooms = await listRooms({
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
  const room = await getRoomById(req.params.id);
  return sendSuccess(res, {
    message: 'Room details fetched',
    data: { room },
  });
});

export const createRoom = asyncHandler(async (req, res) => {
  const room = await createRoomService(req.body, req.user.id, req.ip);
  return sendSuccess(res, {
    statusCode: 201,
    message: `Room ${room.roomNumber} created`,
    data: { room },
  });
});

export const updateRoom = asyncHandler(async (req, res) => {
  const room = await updateRoomService(req.params.id, req.body, req.user.id, req.ip);
  return sendSuccess(res, {
    message: `Room ${room.roomNumber} updated`,
    data: { room },
  });
});

export const updateRoomStatus = asyncHandler(async (req, res) => {
  const room = await updateRoomStatusService(req.params.id, req.body.status, req.user.id, req.ip);
  return sendSuccess(res, {
    message: `Room ${room.roomNumber} marked as ${room.status}`,
    data: { room },
  });
});
