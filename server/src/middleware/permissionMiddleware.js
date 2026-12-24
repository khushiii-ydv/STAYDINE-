import { AppError } from '../utils/apiResponse.js';

export const requireActiveTenant = (req, _res, next) => {
  if (!req.user) {
    return next(new AppError('Authentication required.', 401));
  }

  if (!req.activeMembership || !req.activeOrganization) {
    return next(
      new AppError(
        'No active organization membership found. Register your business or accept a staff invitation.',
        403
      )
    );
  }

  if (!req.activeOrganization.isActive || req.activeOrganization.status !== 'APPROVED') {
    return next(
      new AppError(
        `Organization access is currently ${req.activeOrganization.status}. Protected operations are unavailable.`,
        403,
        { organizationStatus: req.activeOrganization.status }
      )
    );
  }

  return next();
};

export const requirePermission = (...allowedPermissions) => (req, _res, next) => {
  if (!req.user) {
    return next(new AppError('Authentication required.', 401));
  }

  if (!req.activeMembership || !req.activeOrganization) {
    return next(new AppError('Active organization membership is required.', 403));
  }

  if (!req.activeOrganization.isActive || req.activeOrganization.status !== 'APPROVED') {
    return next(
      new AppError(
        `Organization access is ${req.activeOrganization.status}.`,
        403,
        { organizationStatus: req.activeOrganization.status }
      )
    );
  }

  // Business Owner always holds all org permissions
  if (req.activeMembership.roleKey === 'BUSINESS_OWNER') {
    return next();
  }

  const userPerms = req.permissions || new Set();
  const hasAccess = allowedPermissions.some((perm) => userPerms.has(perm));

  if (!hasAccess) {
    return next(
      new AppError('You do not have permission to perform this action.', 403, {
        requiredPermissions: allowedPermissions,
        currentRole: req.activeMembership.roleKey,
      })
    );
  }

  return next();
};

export const assertBranchAccess = (req, branchId) => {
  if (!req.activeMembership) {
    throw new AppError('Active organization membership is required.', 403);
  }
  const match = req.activeMembership.branches.find((b) => b.id === branchId);
  if (!match) {
    throw new AppError('You do not have access to this branch.', 403);
  }
  return match;
};

/**
 * Returns a Prisma `where` filter for branch-scoped models.
 * Ensures users only ever query their active organization AND allowed branch(es).
 */
export const getBranchScopeWhere = (req) => {
  const organizationId = req.activeOrganization.id;
  if (req.activeBranch?.id) {
    return { organizationId, branchId: req.activeBranch.id };
  }
  if (req.activeMembership.allBranches) {
    return { organizationId };
  }
  return {
    organizationId,
    branchId: { in: req.activeMembership.branches.map((b) => b.id) },
  };
};

/**
 * Builds a verified tenant context object from the authenticated request.
 * Never reads organizationId or branchId from request bodies/queries.
 */
export const buildTenantScope = (req) => {
  if (!req.activeOrganization || !req.activeMembership) {
    throw new AppError('Active organization context is required.', 403);
  }
  const allowedBranchIds = req.activeMembership.allBranches
    ? null
    : req.activeMembership.branches.map((b) => b.id);

  return {
    organizationId: req.activeOrganization.id,
    branchId: req.activeBranch?.id || null,
    allowedBranchIds,
    allBranches: Boolean(req.activeMembership.allBranches),
    roleKey: req.activeMembership.roleKey,
    permissions: req.permissions || new Set(),
    userId: req.user.id,
    ipAddress: req.ip,
  };
};

export const getOrgWhere = (scope) => ({
  organizationId: scope.organizationId,
});

export const getBranchWhere = (scope) => {
  if (scope.branchId) {
    return { organizationId: scope.organizationId, branchId: scope.branchId };
  }
  if (scope.allBranches) {
    return { organizationId: scope.organizationId };
  }
  return {
    organizationId: scope.organizationId,
    branchId: { in: scope.allowedBranchIds || [] },
  };
};

export const requireBranchIdForWrite = (scope) => {
  if (!scope?.branchId) {
    throw new AppError('Please select an active branch before creating or modifying records.', 400);
  }
  if (!scope.allBranches && !(scope.allowedBranchIds || []).includes(scope.branchId)) {
    throw new AppError('You do not have write access to the selected branch.', 403);
  }
  return scope.branchId;
};

export const isEntityInScope = (scope, entity, { branchScoped = true } = {}) => {
  if (!entity || entity.organizationId !== scope.organizationId) return false;
  if (!branchScoped) return true;
  if (scope.branchId) return entity.branchId === scope.branchId;
  if (scope.allBranches) return true;
  return (scope.allowedBranchIds || []).includes(entity.branchId);
};
