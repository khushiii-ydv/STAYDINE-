import bcrypt from 'bcryptjs';
import {
  RoleKey,
  SubscriptionPlanCode,
  SubscriptionStatus,
  UserRole,
} from '@prisma/client';
import { prisma } from '../config/database.js';
import { AppError } from '../utils/apiResponse.js';
import { recordAuditLog } from '../utils/audit.js';
import { sendEmail } from '../utils/email.js';
import { env } from '../config/env.js';
import { provisionOrganizationDefaults, slugifyBusinessName } from './onboardingService.js';

const SALT_ROUNDS = 12;

export const getPlatformOverview = async () => {
  const [
    orgGroups,
    typeGroups,
    totalUsers,
    activeBranches,
    subGroups,
    recentOrganizations,
    recentAudits,
  ] = await Promise.all([
    prisma.organization.groupBy({
      by: ['status'],
      _count: { _all: true },
    }),
    prisma.organization.groupBy({
      by: ['businessType'],
      _count: { _all: true },
    }),
    prisma.user.count(),
    prisma.branch.count({ where: { isActive: true } }),
    prisma.subscription.groupBy({
      by: ['status'],
      _count: { _all: true },
    }),
    prisma.organization.findMany({
      take: 6,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        name: true,
        businessType: true,
        email: true,
        status: true,
        createdAt: true,
        owner: { select: { fullName: true, email: true } },
      },
    }),
    prisma.auditLog.findMany({
      take: 8,
      orderBy: { createdAt: 'desc' },
      include: {
        user: { select: { fullName: true, email: true } },
        organization: { select: { name: true } },
      },
    }),
  ]);

  const organizations = {
    total: 0,
    pending: 0,
    approved: 0,
    rejected: 0,
    suspended: 0,
  };
  for (const row of orgGroups) {
    const count = row._count._all;
    organizations.total += count;
    if (row.status === 'PENDING') organizations.pending = count;
    if (row.status === 'APPROVED') organizations.approved = count;
    if (row.status === 'REJECTED') organizations.rejected = count;
    if (row.status === 'SUSPENDED') organizations.suspended = count;
  }

  const byBusinessType = typeGroups.map((row) => ({
    businessType: row.businessType,
    count: row._count._all,
  }));

  const subscriptions = { total: 0, trialing: 0, active: 0, expired: 0, cancelled: 0, pastDue: 0 };
  for (const row of subGroups) {
    const count = row._count._all;
    subscriptions.total += count;
    if (row.status === 'TRIALING') subscriptions.trialing = count;
    if (row.status === 'ACTIVE') subscriptions.active = count;
    if (row.status === 'EXPIRED') subscriptions.expired = count;
    if (row.status === 'CANCELLED') subscriptions.cancelled = count;
    if (row.status === 'PAST_DUE') subscriptions.pastDue = count;
  }

  return {
    organizations,
    byBusinessType,
    totalUsers,
    activeBranches,
    subscriptions,
    recentOrganizations,
    recentAudits,
  };
};

export const listPlatformOrganizations = async ({
  status,
  businessType,
  search,
  page = 1,
  limit = 25,
} = {}) => {
  const where = {};
  if (status) where.status = status;
  if (businessType) where.businessType = businessType;
  if (search && search.trim()) {
    const q = search.trim();
    where.OR = [
      { name: { contains: q, mode: 'insensitive' } },
      { email: { contains: q, mode: 'insensitive' } },
      { slug: { contains: q, mode: 'insensitive' } },
      { phone: { contains: q, mode: 'insensitive' } },
    ];
  }

  const safePage = Math.max(1, Number(page) || 1);
  const safeLimit = Math.min(100, Math.max(1, Number(limit) || 25));
  const skip = (safePage - 1) * safeLimit;

  const [organizations, total] = await Promise.all([
    prisma.organization.findMany({
      where,
      include: {
        owner: { select: { id: true, fullName: true, email: true, emailVerified: true } },
        subscriptions: {
          orderBy: { createdAt: 'desc' },
          take: 1,
          include: { plan: { select: { code: true, name: true } } },
        },
        _count: {
          select: {
            branches: true,
            memberships: true,
            restaurantTables: true,
            rooms: true,
          },
        },
      },
      orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
      skip,
      take: safeLimit,
    }),
    prisma.organization.count({ where }),
  ]);

  return {
    organizations: organizations.map((org) => ({
      ...org,
      currentSubscription: org.subscriptions[0] || null,
      subscriptions: undefined,
    })),
    meta: {
      page: safePage,
      limit: safeLimit,
      total,
      totalPages: Math.ceil(total / safeLimit),
    },
  };
};

export const getPlatformOrganizationById = async (organizationId) => {
  const organization = await prisma.organization.findUnique({
    where: { id: organizationId },
    include: {
      owner: { select: { id: true, fullName: true, email: true, phone: true, emailVerified: true } },
      approvedBy: { select: { id: true, fullName: true, email: true } },
      branches: {
        orderBy: [{ isDefault: 'desc' }, { name: 'asc' }],
        include: {
          _count: { select: { restaurantTables: true, rooms: true } },
        },
      },
      memberships: {
        include: {
          user: { select: { id: true, fullName: true, email: true, isActive: true } },
          role: { select: { key: true, name: true } },
        },
        orderBy: { joinedAt: 'asc' },
      },
      subscriptions: {
        orderBy: { createdAt: 'desc' },
        include: { plan: true },
      },
      auditLogs: {
        take: 25,
        orderBy: { createdAt: 'desc' },
        include: { user: { select: { fullName: true, email: true } } },
      },
    },
  });

  if (!organization) {
    throw new AppError('Organization not found.', 404);
  }

  return organization;
};

export const approveOrganization = async ({ organizationId, adminUserId, ipAddress }) => {
  const existing = await prisma.organization.findUnique({
    where: { id: organizationId },
    include: { owner: { select: { fullName: true, email: true } } },
  });
  if (!existing) throw new AppError('Organization not found.', 404);
  if (existing.status === 'APPROVED') {
    throw new AppError('Organization is already approved.', 409);
  }

  const updated = await prisma.organization.update({
    where: { id: organizationId },
    data: {
      status: 'APPROVED',
      approvedAt: new Date(),
      approvedById: adminUserId,
      rejectionReason: null,
      suspendedAt: null,
      suspendedReason: null,
      isActive: true,
    },
  });

  await recordAuditLog({
    organizationId,
    userId: adminUserId,
    action: 'PLATFORM_ORG_APPROVED',
    entityType: 'Organization',
    entityId: organizationId,
    metadata: { from: existing.status, to: 'APPROVED', name: existing.name },
    ipAddress,
  });

  if (existing.owner?.email) {
    const loginUrl = `${env.CLIENT_URL}/login`;
    await sendEmail({
      to: existing.owner.email,
      subject: `Your StayDine business "${existing.name}" has been approved!`,
      text: `Hello ${existing.owner.fullName}, great news! "${existing.name}" is now approved on StayDine. Sign in here to start managing your operations: ${loginUrl}`,
      html: `<p>Hello ${existing.owner.fullName},</p><p>Great news! Your business <strong>${existing.name}</strong> has been approved on StayDine.</p><p><a href="${loginUrl}">Sign in to your StayDine Dashboard</a></p>`,
      devActionUrl: loginUrl,
    }).catch((err) => {
      console.error(
        `[platform] Failed to send approval email to ${existing.owner.email}:`,
        err.message
      );
    });
  }

  return updated;
};

export const rejectOrganization = async ({ organizationId, reason, adminUserId, ipAddress }) => {
  const existing = await prisma.organization.findUnique({
    where: { id: organizationId },
    include: { owner: { select: { fullName: true, email: true } } },
  });
  if (!existing) throw new AppError('Organization not found.', 404);

  const updated = await prisma.organization.update({
    where: { id: organizationId },
    data: {
      status: 'REJECTED',
      rejectionReason: reason,
      isActive: false,
    },
  });

  await recordAuditLog({
    organizationId,
    userId: adminUserId,
    action: 'PLATFORM_ORG_REJECTED',
    entityType: 'Organization',
    entityId: organizationId,
    metadata: { from: existing.status, to: 'REJECTED', reason },
    ipAddress,
  });

  if (existing.owner?.email) {
    await sendEmail({
      to: existing.owner.email,
      subject: `Update on your StayDine registration: ${existing.name}`,
      text: `Hello ${existing.owner.fullName}, your registration for "${existing.name}" could not be approved. Reason: ${reason}`,
      html: `<p>Hello ${existing.owner.fullName},</p><p>Your registration for <strong>${existing.name}</strong> could not be approved at this time.</p><p><strong>Reason:</strong> ${reason}</p>`,
    }).catch((err) => {
      console.error(
        `[platform] Failed to send rejection email to ${existing.owner.email}:`,
        err.message
      );
    });
  }

  return updated;
};

export const suspendOrganization = async ({ organizationId, reason, adminUserId, ipAddress }) => {
  const existing = await prisma.organization.findUnique({ where: { id: organizationId } });
  if (!existing) throw new AppError('Organization not found.', 404);

  const updated = await prisma.organization.update({
    where: { id: organizationId },
    data: {
      status: 'SUSPENDED',
      suspendedAt: new Date(),
      suspendedReason: reason,
      isActive: false,
    },
  });

  await recordAuditLog({
    organizationId,
    userId: adminUserId,
    action: 'PLATFORM_ORG_SUSPENDED',
    entityType: 'Organization',
    entityId: organizationId,
    metadata: { from: existing.status, to: 'SUSPENDED', reason },
    ipAddress,
  });

  return updated;
};

export const reactivateOrganization = async ({ organizationId, adminUserId, ipAddress }) => {
  const existing = await prisma.organization.findUnique({ where: { id: organizationId } });
  if (!existing) throw new AppError('Organization not found.', 404);

  const updated = await prisma.organization.update({
    where: { id: organizationId },
    data: {
      status: 'APPROVED',
      suspendedAt: null,
      suspendedReason: null,
      rejectionReason: null,
      approvedAt: existing.approvedAt || new Date(),
      approvedById: existing.approvedById || adminUserId,
      isActive: true,
    },
  });

  await recordAuditLog({
    organizationId,
    userId: adminUserId,
    action: 'PLATFORM_ORG_REACTIVATED',
    entityType: 'Organization',
    entityId: organizationId,
    metadata: { from: existing.status, to: 'APPROVED' },
    ipAddress,
  });

  return updated;
};

export const manualOnboardOrganization = async ({ data, adminUserId, ipAddress }) => {
  const normalizedEmail = data.businessEmail.trim().toLowerCase();
  const existingUser = await prisma.user.findUnique({ where: { email: normalizedEmail } });
  if (existingUser) {
    throw new AppError('A user account with this email already exists.', 409);
  }

  const ownerRole = await prisma.role.findUnique({ where: { key: RoleKey.BUSINESS_OWNER } });
  const plan = await prisma.subscriptionPlan.findUnique({
    where: { code: data.planCode || SubscriptionPlanCode.FREE_TRIAL },
  });
  if (!ownerRole || !plan) {
    throw new AppError('RBAC roles or subscription plans are not seeded.', 500);
  }

  const passwordHash = await bcrypt.hash(data.password, SALT_ROUNDS);

  const result = await prisma.$transaction(async (tx) => {
    const owner = await tx.user.create({
      data: {
        fullName: data.ownerFullName,
        email: normalizedEmail,
        phone: data.phone,
        passwordHash,
        role: UserRole.ADMIN,
        emailVerified: true,
        emailVerifiedAt: new Date(),
        isActive: true,
      },
    });

    const isApproved = data.status === 'APPROVED';
    const organization = await tx.organization.create({
      data: {
        name: data.businessName,
        slug: slugifyBusinessName(data.businessName),
        businessType: data.businessType,
        email: normalizedEmail,
        phone: data.phone,
        address: data.address,
        status: data.status,
        approvedAt: isApproved ? new Date() : null,
        approvedById: isApproved ? adminUserId : null,
        ownerId: owner.id,
        isActive: isApproved,
      },
    });

    const branch = await tx.branch.create({
      data: {
        organizationId: organization.id,
        name: 'Main Branch',
        code: 'MAIN',
        phone: data.phone,
        address: data.address,
        isDefault: true,
        isActive: true,
      },
    });

    const membership = await tx.membership.create({
      data: {
        userId: owner.id,
        organizationId: organization.id,
        roleId: ownerRole.id,
        allBranches: true,
        isActive: true,
      },
    });

    await tx.membershipBranch.create({
      data: { membershipId: membership.id, branchId: branch.id },
    });

    await provisionOrganizationDefaults({ tx, organization });

    await tx.subscription.create({
      data: {
        organizationId: organization.id,
        planId: plan.id,
        status:
          plan.code === SubscriptionPlanCode.FREE_TRIAL
            ? SubscriptionStatus.TRIALING
            : SubscriptionStatus.ACTIVE,
        trialEndsAt:
          plan.code === SubscriptionPlanCode.FREE_TRIAL
            ? new Date(Date.now() + 14 * 24 * 60 * 60 * 1000)
            : null,
        notes: 'Manually onboarded by Platform Super Admin',
      },
    });

    await recordAuditLog({
      tx,
      organizationId: organization.id,
      branchId: branch.id,
      userId: adminUserId,
      action: 'PLATFORM_ORG_MANUAL_ONBOARDED',
      entityType: 'Organization',
      entityId: organization.id,
      metadata: {
        name: organization.name,
        status: organization.status,
        planCode: plan.code,
      },
      ipAddress,
    });

    return { organization, owner: { id: owner.id, email: owner.email, fullName: owner.fullName } };
  });

  return result;
};

export const listPlatformUsers = async ({ search, page = 1, limit = 30 } = {}) => {
  const where = {};
  if (search && search.trim()) {
    const q = search.trim();
    where.OR = [
      { fullName: { contains: q, mode: 'insensitive' } },
      { email: { contains: q, mode: 'insensitive' } },
    ];
  }

  const safePage = Math.max(1, Number(page) || 1);
  const safeLimit = Math.min(100, Math.max(1, Number(limit) || 30));
  const skip = (safePage - 1) * safeLimit;

  const [users, total] = await Promise.all([
    prisma.user.findMany({
      where,
      select: {
        id: true,
        fullName: true,
        email: true,
        phone: true,
        isPlatformAdmin: true,
        emailVerified: true,
        mfaEnabled: true,
        isActive: true,
        lastLoginAt: true,
        createdAt: true,
        memberships: {
          include: {
            organization: { select: { id: true, name: true, status: true } },
            role: { select: { key: true, name: true } },
          },
        },
      },
      orderBy: [{ isPlatformAdmin: 'desc' }, { createdAt: 'desc' }],
      skip,
      take: safeLimit,
    }),
    prisma.user.count({ where }),
  ]);

  return {
    users,
    meta: { page: safePage, limit: safeLimit, total, totalPages: Math.ceil(total / safeLimit) },
  };
};

export const togglePlatformUserStatus = async ({ targetUserId, isActive, adminUserId, ipAddress }) => {
  if (targetUserId === adminUserId && !isActive) {
    throw new AppError('You cannot deactivate your own Platform Admin account.', 409);
  }
  const existing = await prisma.user.findUnique({ where: { id: targetUserId } });
  if (!existing) throw new AppError('User not found.', 404);

  const updated = await prisma.user.update({
    where: { id: targetUserId },
    data: {
      isActive,
      ...(!isActive ? { tokenVersion: { increment: 1 } } : {}),
    },
    select: { id: true, fullName: true, email: true, isActive: true },
  });

  if (!isActive) {
    await prisma.authSession.updateMany({
      where: { userId: targetUserId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  await recordAuditLog({
    userId: adminUserId,
    action: isActive ? 'PLATFORM_USER_ACTIVATED' : 'PLATFORM_USER_DEACTIVATED',
    entityType: 'User',
    entityId: targetUserId,
    metadata: { email: existing.email },
    ipAddress,
  });

  return updated;
};

export const listPlatformSubscriptions = async ({ status } = {}) => {
  const where = {};
  if (status) where.status = status;

  const [plans, subscriptions] = await Promise.all([
    prisma.subscriptionPlan.findMany({ orderBy: { monthlyPrice: 'asc' } }),
    prisma.subscription.findMany({
      where,
      include: {
        plan: true,
        organization: { select: { id: true, name: true, businessType: true, status: true, email: true } },
      },
      orderBy: { createdAt: 'desc' },
    }),
  ]);

  return { plans, subscriptions };
};

export const updateOrganizationSubscription = async ({ organizationId, data, adminUserId, ipAddress }) => {
  const plan = await prisma.subscriptionPlan.findUnique({ where: { code: data.planCode } });
  if (!plan) throw new AppError('Subscription plan not found.', 404);

  const org = await prisma.organization.findUnique({ where: { id: organizationId } });
  if (!org) throw new AppError('Organization not found.', 404);

  const existing = await prisma.subscription.findFirst({
    where: { organizationId },
    orderBy: { createdAt: 'desc' },
  });

  const subscription = existing
    ? await prisma.subscription.update({
        where: { id: existing.id },
        data: {
          planId: plan.id,
          status: data.status,
          endDate: data.endDate ? new Date(data.endDate) : existing.endDate,
          notes: data.notes !== undefined ? data.notes : existing.notes,
        },
        include: { plan: true },
      })
    : await prisma.subscription.create({
        data: {
          organizationId,
          planId: plan.id,
          status: data.status,
          endDate: data.endDate ? new Date(data.endDate) : null,
          notes: data.notes || null,
        },
        include: { plan: true },
      });

  await recordAuditLog({
    organizationId,
    userId: adminUserId,
    action: 'PLATFORM_SUBSCRIPTION_UPDATED',
    entityType: 'Subscription',
    entityId: subscription.id,
    metadata: { planCode: data.planCode, status: data.status },
    ipAddress,
  });

  return subscription;
};

export const listPlatformAuditLogs = async ({
  organizationId,
  action,
  entityType,
  search,
  page = 1,
  limit = 40,
} = {}) => {
  const where = {};
  if (organizationId) where.organizationId = organizationId;
  if (action) where.action = { contains: action.trim(), mode: 'insensitive' };
  if (entityType) where.entityType = entityType;
  if (search && search.trim()) {
    const q = search.trim();
    where.OR = [
      { action: { contains: q, mode: 'insensitive' } },
      { entityType: { contains: q, mode: 'insensitive' } },
      { user: { email: { contains: q, mode: 'insensitive' } } },
      { organization: { name: { contains: q, mode: 'insensitive' } } },
    ];
  }

  const safePage = Math.max(1, Number(page) || 1);
  const safeLimit = Math.min(100, Math.max(1, Number(limit) || 40));
  const skip = (safePage - 1) * safeLimit;

  const [logs, total] = await Promise.all([
    prisma.auditLog.findMany({
      where,
      include: {
        user: { select: { id: true, fullName: true, email: true } },
        organization: { select: { id: true, name: true } },
        branch: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: 'desc' },
      skip,
      take: safeLimit,
    }),
    prisma.auditLog.count({ where }),
  ]);

  return {
    logs,
    meta: { page: safePage, limit: safeLimit, total, totalPages: Math.ceil(total / safeLimit) },
  };
};
