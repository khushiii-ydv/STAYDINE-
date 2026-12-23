import { asyncHandler, sendSuccess } from '../utils/apiResponse.js';
import {
  createOrder as createOrderService,
  getOrderById,
  listOrders,
  updateOrder as updateOrderService,
  updateOrderStatus as updateOrderStatusService,
} from '../services/orderService.js';

export const getOrders = asyncHandler(async (req, res) => {
  const { status, type, diningSessionId, guestStayId, tableId, search, page, limit } = req.query;
  const result = await listOrders({
    status: status || undefined,
    type: type || undefined,
    diningSessionId: diningSessionId || undefined,
    guestStayId: guestStayId || undefined,
    tableId: tableId || undefined,
    search: search || undefined,
    page,
    limit,
  });

  return sendSuccess(res, {
    message: 'Orders fetched successfully',
    data: { orders: result.orders },
    meta: result.meta,
  });
});

export const getOrder = asyncHandler(async (req, res) => {
  const order = await getOrderById(req.params.id);
  return sendSuccess(res, {
    message: 'Order fetched successfully',
    data: { order },
  });
});

export const createOrder = asyncHandler(async (req, res) => {
  const order = await createOrderService(req.body, req.user.id, req.ip);
  return sendSuccess(res, {
    statusCode: 201,
    message: `Order ${order.orderNumber} created`,
    data: { order },
  });
});

export const updateOrder = asyncHandler(async (req, res) => {
  const order = await updateOrderService(req.params.id, req.body, req.user.id, req.ip);
  return sendSuccess(res, {
    message: `Order ${order.orderNumber} updated`,
    data: { order },
  });
});

export const updateOrderStatus = asyncHandler(async (req, res) => {
  const order = await updateOrderStatusService(req.params.id, req.body.status, req.user.id, req.ip);
  return sendSuccess(res, {
    message: `Order ${order.orderNumber} marked as ${order.status}`,
    data: { order },
  });
});
