import { asyncHandler, sendSuccess } from '../utils/apiResponse.js';
import { buildTenantScope } from '../middleware/permissionMiddleware.js';
import { getDashboardStats, getRevenueReport } from '../services/reportService.js';

export const getStats = asyncHandler(async (req, res) => {
  const stats = await getDashboardStats(buildTenantScope(req));
  return sendSuccess(res, {
    message: 'Dashboard statistics fetched',
    data: stats,
  });
});

export const getRevenue = asyncHandler(async (req, res) => {
  const { fromDate, toDate } = req.query;
  const revenue = await getRevenueReport(buildTenantScope(req), { fromDate, toDate });
  return sendSuccess(res, {
    message: 'Dashboard revenue chart data fetched',
    data: revenue,
  });
});
