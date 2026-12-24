import { asyncHandler, sendSuccess } from '../utils/apiResponse.js';
import { buildTenantScope } from '../middleware/permissionMiddleware.js';
import {
  createTaxConfiguration,
  getAppSettingsMap,
  listTaxConfigurations,
  updateAppSettings as updateAppSettingsService,
  updateTaxConfiguration,
} from '../services/settingsService.js';

export const getTaxes = asyncHandler(async (req, res) => {
  const { appliesTo, activeOnly } = req.query;
  const taxes = await listTaxConfigurations(buildTenantScope(req), {
    appliesTo: appliesTo || undefined,
    activeOnly: activeOnly === 'true',
  });
  return sendSuccess(res, {
    message: 'Tax configurations fetched',
    data: { taxes },
  });
});

export const createTax = asyncHandler(async (req, res) => {
  const tax = await createTaxConfiguration(buildTenantScope(req), req.body);
  return sendSuccess(res, {
    statusCode: 201,
    message: `Tax "${tax.name}" created`,
    data: { tax },
  });
});

export const updateTax = asyncHandler(async (req, res) => {
  const tax = await updateTaxConfiguration(buildTenantScope(req), req.params.id, req.body);
  return sendSuccess(res, {
    message: `Tax "${tax.name}" updated`,
    data: { tax },
  });
});

export const getAppSettings = asyncHandler(async (req, res) => {
  const scope = buildTenantScope(req);
  const settings = await getAppSettingsMap(scope.organizationId);
  return sendSuccess(res, {
    message: 'Application settings fetched',
    data: { settings },
  });
});

export const updateAppSettings = asyncHandler(async (req, res) => {
  const settings = await updateAppSettingsService(buildTenantScope(req), req.body);
  return sendSuccess(res, {
    message: 'Application settings updated',
    data: { settings },
  });
});
