import { prisma } from '../config/database.js';
import { AppError } from '../utils/apiResponse.js';
import { recordAuditLog } from '../utils/audit.js';

export const getOrganizationOverview = async (organizationId) => {
  const [organization, activeSubscription, branchesCount, staffCount, tablesCount, roomsCount] =
    await Promise.all([
      prisma.organization.findUnique({
        where: { id: organizationId },
        include: {
          owner: { select: { id: true, fullName: true, email: true } },
        },
      }),
      prisma.subscription.findFirst({
        where: { organizationId },
        orderBy: { createdAt: 'desc' },
        include: { plan: true },
      }),
      prisma.branch.count({ where: { organizationId, isActive: true } }),
      prisma.membership.count({ where: { organizationId, isActive: true } }),
      prisma.restaurantTable.count({ where: { organizationId, isActive: true } }),
      prisma.room.count({ where: { organizationId, isActive: true } }),
    ]);

  if (!organization) {
    throw new AppError('Organization not found.', 404);
  }

  return {
    organization,
    subscription: activeSubscription,
    usage: {
      branches: branchesCount,
      staff: staffCount,
      tables: tablesCount,
      rooms: roomsCount,
    },
  };
};

export const updateOrganization = async (organizationId, data, userId, ipAddress) => {
  const updated = await prisma.organization.update({
    where: { id: organizationId },
    data: {
      ...(data.name !== undefined ? { name: data.name } : {}),
      ...(data.phone !== undefined ? { phone: data.phone } : {}),
      ...(data.address !== undefined ? { address: data.address } : {}),
      ...(data.businessType !== undefined ? { businessType: data.businessType } : {}),
    },
  });

  await recordAuditLog({
    organizationId,
    userId,
    action: 'ORGANIZATION_UPDATED',
    entityType: 'Organization',
    entityId: organizationId,
    metadata: data,
    ipAddress,
  });

  return updated;
};

export const listBranches = async ({ organizationId, allowedBranchIds = null, includeInactive = false }) => {
  const where = { organizationId };
  if (!includeInactive) where.isActive = true;
  if (Array.isArray(allowedBranchIds)) {
    where.id = { in: allowedBranchIds };
  }

  return prisma.branch.findMany({
    where,
    include: {
      _count: {
        select: {
          restaurantTables: { where: { isActive: true } },
          rooms: { where: { isActive: true } },
          membershipBranches: true,
        },
      },
    },
    orderBy: [{ isDefault: 'desc' }, { name: 'asc' }],
  });
};

export const createBranch = async ({ organizationId, data, userId, ipAddress }) => {
  const branch = await prisma.$transaction(async (tx) => {
    // Enforce subscription plan branch limit
    const activeSub = await tx.subscription.findFirst({
      where: { organizationId, status: { in: ['TRIALING', 'ACTIVE'] } },
      orderBy: { createdAt: 'desc' },
      include: { plan: true },
    });

    if (activeSub?.plan?.maxBranches) {
      const currentCount = await tx.branch.count({ where: { organizationId, isActive: true } });
      if (currentCount >= activeSub.plan.maxBranches) {
        throw new AppError(
          `Your ${activeSub.plan.name} plan supports up to ${activeSub.plan.maxBranches} active branch(es). Upgrade your plan to add more branches.`,
          403
        );
      }
    }

    if (data.isDefault) {
      await tx.branch.updateMany({
        where: { organizationId, isDefault: true },
        data: { isDefault: false },
      });
    }

    const created = await tx.branch.create({
      data: {
        organizationId,
        name: data.name,
        code: data.code.toUpperCase(),
        phone: data.phone || null,
        address: data.address || null,
        isDefault: Boolean(data.isDefault),
        isActive: true,
      },
    });

    await recordAuditLog({
      tx,
      organizationId,
      branchId: created.id,
      userId,
      action: 'BRANCH_CREATED',
      entityType: 'Branch',
      entityId: created.id,
      metadata: { name: created.name, code: created.code },
      ipAddress,
    });

    return created;
  });

  return branch;
};

export const updateBranch = async ({ organizationId, branchId, data, userId, ipAddress }) => {
  const updated = await prisma.$transaction(async (tx) => {
    const existing = await tx.branch.findFirst({
      where: { id: branchId, organizationId },
    });

    if (!existing) {
      throw new AppError('Branch not found in your organization.', 404);
    }

    if (data.isActive === false) {
      if (existing.isDefault) {
        throw new AppError('Cannot deactivate the default branch. Set another branch as default first.', 409);
      }
      const activeCount = await tx.branch.count({ where: { organizationId, isActive: true } });
      if (activeCount <= 1) {
        throw new AppError('An organization must keep at least one active branch.', 409);
      }
    }

    if (data.isDefault) {
      await tx.branch.updateMany({
        where: { organizationId, isDefault: true, id: { not: branchId } },
        data: { isDefault: false },
      });
    }

    const branch = await tx.branch.update({
      where: { id: branchId },
      data: {
        ...(data.name !== undefined ? { name: data.name } : {}),
        ...(data.code !== undefined ? { code: data.code.toUpperCase() } : {}),
        ...(data.phone !== undefined ? { phone: data.phone || null } : {}),
        ...(data.address !== undefined ? { address: data.address || null } : {}),
        ...(data.isDefault !== undefined ? { isDefault: data.isDefault } : {}),
        ...(data.isActive !== undefined ? { isActive: data.isActive } : {}),
      },
    });

    await recordAuditLog({
      tx,
      organizationId,
      branchId,
      userId,
      action: 'BRANCH_UPDATED',
      entityType: 'Branch',
      entityId: branchId,
      metadata: data,
      ipAddress,
    });

    return branch;
  });

  return updated;
};
