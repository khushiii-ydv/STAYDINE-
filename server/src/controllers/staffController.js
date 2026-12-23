import { asyncHandler, sendSuccess } from '../utils/apiResponse.js';
import {
  createStaff as createStaffService,
  listStaff,
  updateStaff as updateStaffService,
} from '../services/staffService.js';

export const getStaff = asyncHandler(async (req, res) => {
  const staff = await listStaff({
    role: req.query.role || undefined,
    search: req.query.search || undefined,
  });
  return sendSuccess(res, {
    message: 'Staff accounts fetched',
    data: { staff },
  });
});

export const createStaff = asyncHandler(async (req, res) => {
  const user = await createStaffService(req.body, req.user.id, req.ip);
  return sendSuccess(res, {
    statusCode: 201,
    message: `Staff account created for ${user.fullName}`,
    data: { user },
  });
});

export const updateStaff = asyncHandler(async (req, res) => {
  const user = await updateStaffService(req.params.id, req.body, req.user.id, req.ip);
  return sendSuccess(res, {
    message: `Staff account updated for ${user.fullName}`,
    data: { user },
  });
});
