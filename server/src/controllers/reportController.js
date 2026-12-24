import { asyncHandler, sendSuccess } from '../utils/apiResponse.js';
import { buildTenantScope } from '../middleware/permissionMiddleware.js';
import {
  getBookingReport,
  getOccupancyReport,
  getOrderReport,
  getRevenueReport,
} from '../services/reportService.js';

export const revenueReport = asyncHandler(async (req, res) => {
  const data = await getRevenueReport(buildTenantScope(req), req.query);
  return sendSuccess(res, { message: 'Revenue report generated', data });
});

export const orderReport = asyncHandler(async (req, res) => {
  const data = await getOrderReport(buildTenantScope(req), req.query);
  return sendSuccess(res, { message: 'Order report generated', data });
});

export const bookingReport = asyncHandler(async (req, res) => {
  const data = await getBookingReport(buildTenantScope(req), req.query);
  return sendSuccess(res, { message: 'Booking report generated', data });
});

export const occupancyReport = asyncHandler(async (req, res) => {
  const data = await getOccupancyReport(buildTenantScope(req), req.query);
  return sendSuccess(res, { message: 'Occupancy report generated', data });
});
