import { asyncHandler, sendSuccess } from '../utils/apiResponse.js';
import {
  createGuest as createGuestService,
  getGuestById,
  listGuests,
  updateGuest as updateGuestService,
} from '../services/guestService.js';

export const getGuests = asyncHandler(async (req, res) => {
  const { search, page, limit } = req.query;
  const result = await listGuests({ search, page, limit });
  return sendSuccess(res, {
    message: 'Guests fetched successfully',
    data: { guests: result.guests },
    meta: result.meta,
  });
});

export const getGuest = asyncHandler(async (req, res) => {
  const guest = await getGuestById(req.params.id, req.user.role);
  return sendSuccess(res, {
    message: 'Guest profile fetched',
    data: { guest },
  });
});

export const createGuest = asyncHandler(async (req, res) => {
  const guest = await createGuestService(req.body, req.user.id, req.ip);
  return sendSuccess(res, {
    statusCode: 201,
    message: `Guest ${guest.fullName} registered`,
    data: { guest },
  });
});

export const updateGuest = asyncHandler(async (req, res) => {
  const guest = await updateGuestService(req.params.id, req.body, req.user.id, req.ip);
  return sendSuccess(res, {
    message: `Guest ${guest.fullName} updated`,
    data: { guest },
  });
});
