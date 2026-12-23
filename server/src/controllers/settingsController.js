import { asyncHandler, sendSuccess } from '../utils/apiResponse.js';
import {
  createTaxConfiguration,
  getAppSettingsMap,
  listTaxConfigurations,
  updateAppSettings as updateAppSettingsService,
  updateTaxConfiguration,
} from '../services/settingsService.js';

export const getTaxes = asyncHandler(async (req, res) => {
  const { appliesTo, activeOnly } = req.query;
  const taxes = await listTaxConfigurations({
    appliesTo: appliesTo || undefined,
    activeOnly: activeOnly === 'true',
  });
  return sendSuccess(res, {
    message: 'Tax configurations fetched',
    data: { taxes },
  });
});

export const createTax = asyncHandler(async (req, res) => {
  const tax = await createTaxConfiguration(req.body, req.user.id, req.ip);
  return sendSuccess(res, {
    statusCode: 201,
    message: `Tax "${tax.name}" created`,
    data: { tax },
  });
});

export const updateTax = asyncHandler(async (req, res) => {
  const tax = await updateTaxConfiguration(req.params.id, req.body, req.user.id, req.ip);
  return sendSuccess(res, {
    message: `Tax "${tax.name}" updated`,
    data: { tax },
  });
});

export const getAppSettings = asyncHandler(async (_req, res) => {
  const settings = await getAppSettingsMap();
  return sendSuccess(res, {
    message: 'Application settings fetched',
    data: { settings },
  });
});

export const updateAppSettings = asyncHandler(async (req, res) => {
  const settings = await updateAppSettingsService(req.body, req.user.id, req.ip);
  return sendSuccess(res, {
    message: 'Application settings updated',
    data: { settings },
  });
});
