import { asyncHandler, sendSuccess } from '../utils/apiResponse.js';
import { buildTenantScope } from '../middleware/permissionMiddleware.js';
import {
  createKot as createKotService,
  listKots,
  updateKotStatus as updateKotStatusService,
} from '../services/kotService.js';

export const getKots = asyncHandler(async (req, res) => {
  const { status, orderType, activeOnly } = req.query;
  const kots = await listKots(buildTenantScope(req), {
    status: status || undefined,
    orderType: orderType || undefined,
    activeOnly: activeOnly === 'true',
  });

  return sendSuccess(res, {
    message: 'Kitchen order tickets fetched',
    data: { kots },
  });
});

export const createKot = asyncHandler(async (req, res) => {
  const kot = await createKotService(buildTenantScope(req), req.body);
  return sendSuccess(res, {
    statusCode: 201,
    message: `KOT ${kot.kotNumber} sent to kitchen`,
    data: { kot },
  });
});

export const updateKotStatus = asyncHandler(async (req, res) => {
  const kot = await updateKotStatusService(buildTenantScope(req), req.params.id, req.body.status);
  return sendSuccess(res, {
    message: `KOT ${kot.kotNumber} marked as ${kot.status}`,
    data: { kot },
  });
});
