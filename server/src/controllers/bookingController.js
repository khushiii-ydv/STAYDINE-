import { asyncHandler, sendSuccess } from '../utils/apiResponse.js';
import { buildTenantScope } from '../middleware/permissionMiddleware.js';
import {
  cancelBooking as cancelBookingService,
  createBooking as createBookingService,
  getAvailableRooms,
  getBookingById,
  listBookings,
  updateBooking as updateBookingService,
} from '../services/bookingService.js';

export const checkAvailability = asyncHandler(async (req, res) => {
  const result = await getAvailableRooms(buildTenantScope(req), req.query);
  return sendSuccess(res, {
    message: 'Room availability fetched',
    data: result,
  });
});

export const getBookings = asyncHandler(async (req, res) => {
  const { status, category, search, fromDate, toDate, page, limit } = req.query;
  const result = await listBookings(buildTenantScope(req), {
    status: status || undefined,
    category: category || undefined,
    search: search || undefined,
    fromDate: fromDate || undefined,
    toDate: toDate || undefined,
    page,
    limit,
  });

  return sendSuccess(res, {
    message: 'Bookings fetched successfully',
    data: { bookings: result.bookings },
    meta: result.meta,
  });
});

export const getBooking = asyncHandler(async (req, res) => {
  const booking = await getBookingById(buildTenantScope(req), req.params.id);
  return sendSuccess(res, {
    message: 'Booking fetched successfully',
    data: { booking },
  });
});

export const createBooking = asyncHandler(async (req, res) => {
  const booking = await createBookingService(buildTenantScope(req), req.body);
  return sendSuccess(res, {
    statusCode: 201,
    message: `Booking ${booking.bookingNumber} created`,
    data: { booking },
  });
});

export const updateBooking = asyncHandler(async (req, res) => {
  const booking = await updateBookingService(buildTenantScope(req), req.params.id, req.body);
  return sendSuccess(res, {
    message: `Booking ${booking.bookingNumber} updated`,
    data: { booking },
  });
});

export const cancelBooking = asyncHandler(async (req, res) => {
  const booking = await cancelBookingService(buildTenantScope(req), req.params.id);
  return sendSuccess(res, {
    message: `Booking ${booking.bookingNumber} cancelled`,
    data: { booking },
  });
});
