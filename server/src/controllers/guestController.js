import { asyncHandler, sendSuccess } from '../utils/apiResponse.js';
import { buildTenantScope } from '../middleware/permissionMiddleware.js';
import {
  createGuest as createGuestService,
  getGuestById,
  listGuests,
  updateGuest as updateGuestService,
} from '../services/guestService.js';

export const getGuests = asyncHandler(async (req, res) => {
  const { search, page, limit } = req.query;
  const result = await listGuests(buildTenantScope(req), { search, page, limit });
  return sendSuccess(res, {
    message: 'Guests fetched successfully',
    data: { guests: result.guests },
    meta: result.meta,
  });
});

export const getGuest = asyncHandler(async (req, res) => {
  const guest = await getGuestById(buildTenantScope(req), req.params.id);
  return sendSuccess(res, {
    message: 'Guest profile fetched',
    data: { guest },
  });
});

export const createGuest = asyncHandler(async (req, res) => {
  const guest = await createGuestService(buildTenantScope(req), req.body);
  return sendSuccess(res, {
    statusCode: 201,
    message: `Guest ${guest.fullName} registered`,
    data: { guest },
  });
});

export const updateGuest = asyncHandler(async (req, res) => {
  const guest = await updateGuestService(buildTenantScope(req), req.params.id, req.body);
  return sendSuccess(res, {
    message: `Guest ${guest.fullName} updated`,
    data: { guest },
  });
});
