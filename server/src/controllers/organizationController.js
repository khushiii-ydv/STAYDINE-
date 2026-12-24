import { asyncHandler, sendSuccess } from '../utils/apiResponse.js';
import {
  createBranch as createBranchService,
  getOrganizationOverview,
  listBranches,
  updateBranch as updateBranchService,
  updateOrganization as updateOrganizationService,
} from '../services/organizationService.js';

export const getOrganization = asyncHandler(async (req, res) => {
  const data = await getOrganizationOverview(req.activeOrganization.id);
  return sendSuccess(res, {
    message: 'Organization details fetched',
    data,
  });
});

export const updateOrganization = asyncHandler(async (req, res) => {
  const organization = await updateOrganizationService(
    req.activeOrganization.id,
    req.body,
    req.user.id,
    req.ip
  );
  return sendSuccess(res, {
    message: 'Organization updated',
    data: { organization },
  });
});

export const getBranches = asyncHandler(async (req, res) => {
  const includeInactive =
    req.query.includeInactive === 'true' &&
    (req.activeMembership.roleKey === 'BUSINESS_OWNER' || req.permissions.has('branches.manage'));

  const allowedBranchIds = req.activeMembership.allBranches
    ? null
    : req.activeMembership.branches.map((b) => b.id);

  const branches = await listBranches({
    organizationId: req.activeOrganization.id,
    allowedBranchIds,
    includeInactive,
  });

  return sendSuccess(res, {
    message: 'Branches fetched',
    data: { branches },
  });
});

export const createBranch = asyncHandler(async (req, res) => {
  const branch = await createBranchService({
    organizationId: req.activeOrganization.id,
    data: req.body,
    userId: req.user.id,
    ipAddress: req.ip,
  });
  return sendSuccess(res, {
    statusCode: 201,
    message: `Branch "${branch.name}" created`,
    data: { branch },
  });
});

export const updateBranch = asyncHandler(async (req, res) => {
  const branch = await updateBranchService({
    organizationId: req.activeOrganization.id,
    branchId: req.params.id,
    data: req.body,
    userId: req.user.id,
    ipAddress: req.ip,
  });
  return sendSuccess(res, {
    message: `Branch "${branch.name}" updated`,
    data: { branch },
  });
});
