import { asyncHandler, sendSuccess } from '../utils/apiResponse.js';
import { buildTenantScope } from '../middleware/permissionMiddleware.js';
import { getPaymentById, listPayments, recordPayment } from '../services/paymentService.js';

export const createPayment = asyncHandler(async (req, res) => {
  const result = await recordPayment(buildTenantScope(req), req.body);

  return sendSuccess(res, {
    statusCode: result.duplicatePrevented ? 200 : 201,
    message: result.duplicatePrevented
      ? 'Duplicate payment request ignored; returning existing payment'
      : `Payment ${result.payment.paymentNumber} recorded`,
    data: result,
  });
});

export const getPayments = asyncHandler(async (req, res) => {
  const { method, status, search, fromDate, toDate, page, limit } = req.query;
  const result = await listPayments(buildTenantScope(req), {
    method: method || undefined,
    status: status || undefined,
    search: search || undefined,
    fromDate: fromDate || undefined,
    toDate: toDate || undefined,
    page,
    limit,
  });

  return sendSuccess(res, {
    message: 'Payments fetched successfully',
    data: { payments: result.payments },
    meta: result.meta,
  });
});

export const getPayment = asyncHandler(async (req, res) => {
  const payment = await getPaymentById(buildTenantScope(req), req.params.id);
  return sendSuccess(res, {
    message: 'Payment fetched successfully',
    data: { payment },
  });
});
