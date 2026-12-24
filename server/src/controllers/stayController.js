import { asyncHandler, sendSuccess } from '../utils/apiResponse.js';
import { buildTenantScope } from '../middleware/permissionMiddleware.js';
import {
  addRoomCharge as addRoomChargeService,
  checkInGuest,
  checkOutGuest,
  generateStayInvoice as generateStayInvoiceService,
  getStayById,
  listStays,
  previewStayBill,
} from '../services/stayService.js';
import {
  createRoomServiceOrder as createRoomServiceOrderService,
  getRoomServiceOrdersByStay,
} from '../services/roomServiceOrderService.js';

export const getStays = asyncHandler(async (req, res) => {
  const stays = await listStays(buildTenantScope(req), { status: req.query.status || undefined });
  return sendSuccess(res, {
    message: 'Guest stays fetched',
    data: { stays },
  });
});

export const getStay = asyncHandler(async (req, res) => {
  const stay = await getStayById(buildTenantScope(req), req.params.id);
  return sendSuccess(res, {
    message: 'Guest stay fetched',
    data: { stay },
  });
});

export const checkIn = asyncHandler(async (req, res) => {
  const bookingId = req.body.bookingId || (req.params.id ? req.params.id : null);
  const stay = await checkInGuest(buildTenantScope(req), { ...req.body, bookingId });
  return sendSuccess(res, {
    statusCode: 201,
    message: `Guest checked into Room ${stay.room.roomNumber}`,
    data: { stay },
  });
});

export const addRoomCharge = asyncHandler(async (req, res) => {
  const charge = await addRoomChargeService(buildTenantScope(req), req.params.id, req.body);
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Room charge added to stay folio',
    data: { charge },
  });
});

export const checkOut = asyncHandler(async (req, res) => {
  const result = await checkOutGuest(buildTenantScope(req), req.params.id, req.body);
  return sendSuccess(res, {
    message: 'Guest checked out. Room marked for Housekeeping.',
    data: result,
  });
});

export const getStayBillPreview = asyncHandler(async (req, res) => {
  const { taxConfigId, discountType, discountValue, billableNightsOverride } = req.query;
  const preview = await previewStayBill(buildTenantScope(req), {
    stayId: req.params.stayId,
    taxConfigId: taxConfigId || null,
    discountType: discountType || null,
    discountValue: discountValue ? Number(discountValue) : 0,
    billableNightsOverride: billableNightsOverride ? Number(billableNightsOverride) : null,
  });
  return sendSuccess(res, {
    message: 'Stay bill preview calculated',
    data: preview,
  });
});

export const createStayInvoice = asyncHandler(async (req, res) => {
  const invoice = await generateStayInvoiceService(
    buildTenantScope(req),
    req.params.stayId,
    req.body
  );
  return sendSuccess(res, {
    statusCode: 201,
    message: `Consolidated invoice ${invoice.invoiceNumber} generated`,
    data: { invoice },
  });
});

export const createRoomServiceOrder = asyncHandler(async (req, res) => {
  const result = await createRoomServiceOrderService(buildTenantScope(req), req.body);
  return sendSuccess(res, {
    statusCode: 201,
    message: result.kot
      ? `Room service order ${result.order.orderNumber} created & KOT sent`
      : `Room service order ${result.order.orderNumber} created`,
    data: result,
  });
});

export const getRoomServiceOrders = asyncHandler(async (req, res) => {
  const orders = await getRoomServiceOrdersByStay(buildTenantScope(req), req.params.stayId);
  return sendSuccess(res, {
    message: 'Room service orders fetched',
    data: { orders },
  });
});
