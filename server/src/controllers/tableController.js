import { asyncHandler, sendSuccess } from '../utils/apiResponse.js';
import {
  createTable as createTableService,
  createTableReservation as createReservationService,
  getTableById,
  listTables,
  openDiningSession,
  updateReservationStatus as updateReservationStatusService,
  updateTable as updateTableService,
  updateTableStatus as updateTableStatusService,
} from '../services/tableService.js';

export const getTables = asyncHandler(async (req, res) => {
  const { status, section, includeInactive } = req.query;
  const allowInactive = req.user.role === 'ADMIN' && includeInactive === 'true';
  const tables = await listTables({ status, section, includeInactive: allowInactive });

  return sendSuccess(res, {
    message: 'Tables fetched successfully',
    data: { tables },
  });
});

export const getTable = asyncHandler(async (req, res) => {
  const table = await getTableById(req.params.id);
  return sendSuccess(res, {
    message: 'Table details fetched successfully',
    data: { table },
  });
});

export const createTable = asyncHandler(async (req, res) => {
  const table = await createTableService(req.body, req.user.id, req.ip);
  return sendSuccess(res, {
    statusCode: 201,
    message: `Table ${table.tableNumber} created successfully`,
    data: { table },
  });
});

export const updateTable = asyncHandler(async (req, res) => {
  const table = await updateTableService(req.params.id, req.body, req.user.id, req.ip);
  return sendSuccess(res, {
    message: `Table ${table.tableNumber} updated successfully`,
    data: { table },
  });
});

export const updateTableStatus = asyncHandler(async (req, res) => {
  const table = await updateTableStatusService(req.params.id, req.body.status, req.user.id, req.ip);
  return sendSuccess(res, {
    message: `Table ${table.tableNumber} marked as ${table.status}`,
    data: { table },
  });
});

export const openSession = asyncHandler(async (req, res) => {
  const session = await openDiningSession(req.params.id, req.body, req.user.id, req.ip);
  return sendSuccess(res, {
    statusCode: 201,
    message: `Dining session opened for table ${session.table.tableNumber}`,
    data: { session },
  });
});

export const createReservation = asyncHandler(async (req, res) => {
  const reservation = await createReservationService(req.params.id, req.body, req.user.id, req.ip);
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Table reservation created successfully',
    data: { reservation },
  });
});

export const updateReservationStatus = asyncHandler(async (req, res) => {
  const reservation = await updateReservationStatusService(
    req.params.reservationId,
    req.body.status,
    req.user.id,
    req.ip
  );
  return sendSuccess(res, {
    message: 'Reservation status updated',
    data: { reservation },
  });
});
