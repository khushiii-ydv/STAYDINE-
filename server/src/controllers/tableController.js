import { asyncHandler, sendSuccess } from '../utils/apiResponse.js';
import { buildTenantScope } from '../middleware/permissionMiddleware.js';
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
  const scope = buildTenantScope(req);
  const { status, section, includeInactive } = req.query;
  const allowInactive =
    (scope.roleKey === 'BUSINESS_OWNER' || scope.permissions.has('tables.configure')) &&
    includeInactive === 'true';
  const tables = await listTables(scope, { status, section, includeInactive: allowInactive });

  return sendSuccess(res, {
    message: 'Tables fetched successfully',
    data: { tables },
  });
});

export const getTable = asyncHandler(async (req, res) => {
  const table = await getTableById(buildTenantScope(req), req.params.id);
  return sendSuccess(res, {
    message: 'Table details fetched successfully',
    data: { table },
  });
});

export const createTable = asyncHandler(async (req, res) => {
  const table = await createTableService(buildTenantScope(req), req.body);
  return sendSuccess(res, {
    statusCode: 201,
    message: `Table ${table.tableNumber} created successfully`,
    data: { table },
  });
});

export const updateTable = asyncHandler(async (req, res) => {
  const table = await updateTableService(buildTenantScope(req), req.params.id, req.body);
  return sendSuccess(res, {
    message: `Table ${table.tableNumber} updated successfully`,
    data: { table },
  });
});

export const updateTableStatus = asyncHandler(async (req, res) => {
  const table = await updateTableStatusService(buildTenantScope(req), req.params.id, req.body.status);
  return sendSuccess(res, {
    message: `Table ${table.tableNumber} marked as ${table.status}`,
    data: { table },
  });
});

export const openSession = asyncHandler(async (req, res) => {
  const session = await openDiningSession(buildTenantScope(req), req.params.id, req.body);
  return sendSuccess(res, {
    statusCode: 201,
    message: `Dining session opened for table ${session.table.tableNumber}`,
    data: { session },
  });
});

export const createReservation = asyncHandler(async (req, res) => {
  const reservation = await createReservationService(buildTenantScope(req), req.params.id, req.body);
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Table reservation created successfully',
    data: { reservation },
  });
});

export const updateReservationStatus = asyncHandler(async (req, res) => {
  const reservation = await updateReservationStatusService(
    buildTenantScope(req),
    req.params.reservationId,
    req.body.status
  );
  return sendSuccess(res, {
    message: 'Reservation status updated',
    data: { reservation },
  });
});
