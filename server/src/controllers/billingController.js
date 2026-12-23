import { asyncHandler, sendSuccess } from '../utils/apiResponse.js';
import {
  generateRestaurantInvoice as generateRestaurantInvoiceService,
  getInvoiceById,
  listBillableRestaurantSessions,
  listInvoices,
  previewRestaurantBill,
} from '../services/billingService.js';

export const getBillableSessions = asyncHandler(async (_req, res) => {
  const sessions = await listBillableRestaurantSessions();
  return sendSuccess(res, {
    message: 'Billable dining sessions fetched',
    data: { sessions },
  });
});

export const getRestaurantBillPreview = asyncHandler(async (req, res) => {
  const { taxConfigId, discountType, discountValue } = req.query;
  const preview = await previewRestaurantBill({
    sessionId: req.params.sessionId,
    taxConfigId: taxConfigId || null,
    discountType: discountType || null,
    discountValue: discountValue ? Number(discountValue) : 0,
  });

  return sendSuccess(res, {
    message: 'Bill preview calculated',
    data: preview,
  });
});

export const createRestaurantInvoice = asyncHandler(async (req, res) => {
  const invoice = await generateRestaurantInvoiceService(
    req.params.sessionId,
    req.body,
    req.user,
    req.ip
  );

  return sendSuccess(res, {
    statusCode: 201,
    message: `Invoice ${invoice.invoiceNumber} generated`,
    data: { invoice },
  });
});

export const getInvoices = asyncHandler(async (req, res) => {
  const { invoiceType, status, search, fromDate, toDate, page, limit } = req.query;
  const result = await listInvoices({
    invoiceType: invoiceType || undefined,
    status: status || undefined,
    search: search || undefined,
    fromDate: fromDate || undefined,
    toDate: toDate || undefined,
    page,
    limit,
  });

  return sendSuccess(res, {
    message: 'Invoices fetched successfully',
    data: { invoices: result.invoices },
    meta: result.meta,
  });
});

export const getInvoice = asyncHandler(async (req, res) => {
  const data = await getInvoiceById(req.params.id);
  return sendSuccess(res, {
    message: 'Invoice fetched successfully',
    data,
  });
});
