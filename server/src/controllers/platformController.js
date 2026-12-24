import { asyncHandler, sendSuccess } from '../utils/apiResponse.js';
import {
  approveOrganization as approveOrgService,
  getPlatformOrganizationById,
  getPlatformOverview,
  listPlatformAuditLogs,
  listPlatformOrganizations,
  listPlatformSubscriptions,
  listPlatformUsers,
  manualOnboardOrganization as manualOnboardService,
  reactivateOrganization as reactivateOrgService,
  rejectOrganization as rejectOrgService,
  suspendOrganization as suspendOrgService,
  togglePlatformUserStatus,
  updateOrganizationSubscription,
} from '../services/platformService.js';

export const overview = asyncHandler(async (_req, res) => {
  const data = await getPlatformOverview();
  return sendSuccess(res, { message: 'Platform overview fetched', data });
});

export const getOrganizations = asyncHandler(async (req, res) => {
  const { status, businessType, search, page, limit } = req.query;
  const result = await listPlatformOrganizations({ status, businessType, search, page, limit });
  return sendSuccess(res, {
    message: 'Organizations fetched',
    data: { organizations: result.organizations },
    meta: result.meta,
  });
});

export const getOrganization = asyncHandler(async (req, res) => {
  const organization = await getPlatformOrganizationById(req.params.id);
  return sendSuccess(res, { message: 'Organization details fetched', data: { organization } });
});

export const manualOnboard = asyncHandler(async (req, res) => {
  const result = await manualOnboardService({
    data: req.body,
    adminUserId: req.user.id,
    ipAddress: req.ip,
  });
  return sendSuccess(res, {
    statusCode: 201,
    message: `Organization "${result.organization.name}" onboarded`,
    data: result,
  });
});

export const approveOrganization = asyncHandler(async (req, res) => {
  const organization = await approveOrgService({
    organizationId: req.params.id,
    adminUserId: req.user.id,
    ipAddress: req.ip,
  });
  return sendSuccess(res, { message: `"${organization.name}" approved`, data: { organization } });
});

export const rejectOrganization = asyncHandler(async (req, res) => {
  const organization = await rejectOrgService({
    organizationId: req.params.id,
    reason: req.body.reason,
    adminUserId: req.user.id,
    ipAddress: req.ip,
  });
  return sendSuccess(res, { message: `"${organization.name}" rejected`, data: { organization } });
});

export const suspendOrganization = asyncHandler(async (req, res) => {
  const organization = await suspendOrgService({
    organizationId: req.params.id,
    reason: req.body.reason,
    adminUserId: req.user.id,
    ipAddress: req.ip,
  });
  return sendSuccess(res, { message: `"${organization.name}" suspended`, data: { organization } });
});

export const reactivateOrganization = asyncHandler(async (req, res) => {
  const organization = await reactivateOrgService({
    organizationId: req.params.id,
    adminUserId: req.user.id,
    ipAddress: req.ip,
  });
  return sendSuccess(res, {
    message: `"${organization.name}" reactivated`,
    data: { organization },
  });
});

export const getUsers = asyncHandler(async (req, res) => {
  const result = await listPlatformUsers(req.query);
  return sendSuccess(res, {
    message: 'Platform users fetched',
    data: { users: result.users },
    meta: result.meta,
  });
});

export const toggleUserStatus = asyncHandler(async (req, res) => {
  const user = await togglePlatformUserStatus({
    targetUserId: req.params.id,
    isActive: req.body.isActive,
    adminUserId: req.user.id,
    ipAddress: req.ip,
  });
  return sendSuccess(res, {
    message: `User ${user.email} marked ${user.isActive ? 'active' : 'inactive'}`,
    data: { user },
  });
});

export const getSubscriptions = asyncHandler(async (req, res) => {
  const data = await listPlatformSubscriptions({ status: req.query.status || undefined });
  return sendSuccess(res, { message: 'Subscriptions fetched', data });
});

export const updateSubscription = asyncHandler(async (req, res) => {
  const subscription = await updateOrganizationSubscription({
    organizationId: req.params.organizationId,
    data: req.body,
    adminUserId: req.user.id,
    ipAddress: req.ip,
  });
  return sendSuccess(res, { message: 'Subscription updated', data: { subscription } });
});

export const getAuditLogs = asyncHandler(async (req, res) => {
  const result = await listPlatformAuditLogs(req.query);
  return sendSuccess(res, {
    message: 'Audit logs fetched',
    data: { logs: result.logs },
    meta: result.meta,
  });
});
