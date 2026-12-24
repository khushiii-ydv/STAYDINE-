import bcrypt from 'bcryptjs';
import { RoleKey, UserRole } from '@prisma/client';
import { prisma } from '../config/database.js';
import { env } from '../config/env.js';
import { AppError } from '../utils/apiResponse.js';
import { recordAuditLog } from '../utils/audit.js';
import { generateOpaqueToken, hashToken } from '../utils/tokens.js';
import { sendEmail } from '../utils/email.js';

const SALT_ROUNDS = 12;
const INVITATION_TTL_DAYS = 7;

const mapLegacyRoleToRoleKey = (legacyRole) => {
  if (legacyRole === 'ADMIN') return RoleKey.BUSINESS_OWNER;
  if (legacyRole === 'RECEPTIONIST') return RoleKey.RECEPTIONIST;
  return RoleKey.WAITER;
};

const mapRoleKeyToLegacyRole = (roleKey) => {
  if (roleKey === RoleKey.BUSINESS_OWNER || roleKey === RoleKey.BUSINESS_MANAGER) {
    return UserRole.ADMIN;
  }
  if (roleKey === RoleKey.RECEPTIONIST || roleKey === RoleKey.CASHIER) {
    return UserRole.RECEPTIONIST;
  }
  return UserRole.WAITER;
};

const enforcePlanStaffLimit = async (tx, organizationId) => {
  const activeSub = await tx.subscription.findFirst({
    where: { organizationId, status: { in: ['TRIALING', 'ACTIVE'] } },
    orderBy: { createdAt: 'desc' },
    include: { plan: true },
  });

  if (activeSub?.plan?.maxStaff) {
    const [activeMembers, pendingInvites] = await Promise.all([
      tx.membership.count({ where: { organizationId, isActive: true } }),
      tx.invitation.count({
        where: { organizationId, status: 'PENDING', expiresAt: { gt: new Date() } },
      }),
    ]);

    if (activeMembers + pendingInvites >= activeSub.plan.maxStaff) {
      throw new AppError(
        `Your ${activeSub.plan.name} plan allows up to ${activeSub.plan.maxStaff} active staff & pending invitations.`,
        403
      );
    }
  }
};

const validateOrgBranches = async (tx, organizationId, branchIds = [], allBranches = false) => {
  if (allBranches) return [];
  if (!branchIds.length) {
    const def = await tx.branch.findFirst({
      where: { organizationId, isActive: true },
      orderBy: [{ isDefault: 'desc' }, { createdAt: 'asc' }],
      select: { id: true },
    });
    return def ? [def.id] : [];
  }

  const valid = await tx.branch.findMany({
    where: { organizationId, id: { in: branchIds }, isActive: true },
    select: { id: true },
  });
  if (valid.length !== new Set(branchIds).size) {
    throw new AppError('One or more selected branches do not belong to your organization.', 400);
  }
  return valid.map((b) => b.id);
};

const formatMemberRow = (membership) => ({
  id: membership.user.id,
  membershipId: membership.id,
  fullName: membership.user.fullName,
  email: membership.user.email,
  phone: membership.user.phone,
  role: membership.user.role,
  roleKey: membership.role.key,
  roleName: membership.role.name,
  allBranches: membership.allBranches,
  branches: membership.branches.map((mb) => mb.branch),
  isActive: membership.isActive && membership.user.isActive,
  membershipActive: membership.isActive,
  emailVerified: membership.user.emailVerified,
  joinedAt: membership.joinedAt,
  createdAt: membership.user.createdAt,
});

export const listRoles = async () => {
  return prisma.role.findMany({
    orderBy: { name: 'asc' },
    select: { id: true, key: true, name: true, description: true },
  });
};

export const listStaff = async ({ organizationId, role, roleKey, search } = {}) => {
  const where = { organizationId };
  if (roleKey) where.role = { key: roleKey };
  else if (role) where.user = { role };

  if (search && search.trim()) {
    const q = search.trim();
    where.user = {
      ...(where.user || {}),
      OR: [
        { fullName: { contains: q, mode: 'insensitive' } },
        { email: { contains: q, mode: 'insensitive' } },
        { phone: { contains: q, mode: 'insensitive' } },
      ],
    };
  }

  const memberships = await prisma.membership.findMany({
    where,
    include: {
      user: {
        select: {
          id: true,
          fullName: true,
          email: true,
          phone: true,
          role: true,
          emailVerified: true,
          isActive: true,
          createdAt: true,
        },
      },
      role: { select: { id: true, key: true, name: true } },
      branches: {
        include: {
          branch: { select: { id: true, name: true, code: true, isDefault: true } },
        },
      },
    },
    orderBy: [{ isActive: 'desc' }, { joinedAt: 'asc' }],
  });

  return memberships.map(formatMemberRow);
};

export const createStaff = async ({ organizationId, data, actorUserId, actorRoleKey, ipAddress }) => {
  const targetRoleKey = data.roleKey || mapLegacyRoleToRoleKey(data.role);

  if (targetRoleKey === RoleKey.BUSINESS_OWNER && actorRoleKey !== RoleKey.BUSINESS_OWNER) {
    throw new AppError('Only a Business Owner can assign the Business Owner role.', 403);
  }

  const normalizedEmail = data.email.trim().toLowerCase();

  const member = await prisma.$transaction(async (tx) => {
    await enforcePlanStaffLimit(tx, organizationId);

    const role = await tx.role.findUnique({ where: { key: targetRoleKey } });
    if (!role) throw new AppError('Selected role not found.', 400);

    const existingUser = await tx.user.findUnique({ where: { email: normalizedEmail } });
    let user = existingUser;

    if (existingUser) {
      const existingMembership = await tx.membership.findUnique({
        where: { userId_organizationId: { userId: existingUser.id, organizationId } },
      });
      if (existingMembership) {
        throw new AppError('This user is already a member of your organization.', 409);
      }
      // For existing accounts belonging to other tenants, require invitation acceptance for security
      throw new AppError(
        'An account with this email already exists on StayDine. Use "Invite Staff" so the user can securely accept and link their account.',
        409
      );
    }

    const passwordHash = await bcrypt.hash(data.password, SALT_ROUNDS);
    user = await tx.user.create({
      data: {
        fullName: data.fullName,
        email: normalizedEmail,
        phone: data.phone || null,
        passwordHash,
        role: mapRoleKeyToLegacyRole(targetRoleKey),
        emailVerified: true,
        emailVerifiedAt: new Date(),
        isActive: true,
      },
    });

    const validBranchIds = await validateOrgBranches(
      tx,
      organizationId,
      data.branchIds,
      Boolean(data.allBranches)
    );

    const membership = await tx.membership.create({
      data: {
        userId: user.id,
        organizationId,
        roleId: role.id,
        allBranches: Boolean(data.allBranches),
        isActive: true,
        branches: {
          create: validBranchIds.map((branchId) => ({ branchId })),
        },
      },
      include: {
        user: {
          select: {
            id: true,
            fullName: true,
            email: true,
            phone: true,
            role: true,
            emailVerified: true,
            isActive: true,
            createdAt: true,
          },
        },
        role: { select: { id: true, key: true, name: true } },
        branches: {
          include: { branch: { select: { id: true, name: true, code: true, isDefault: true } } },
        },
      },
    });

    await recordAuditLog({
      tx,
      organizationId,
      userId: actorUserId,
      action: 'STAFF_CREATED',
      entityType: 'Membership',
      entityId: membership.id,
      metadata: { email: user.email, roleKey: targetRoleKey },
      ipAddress,
    });

    return formatMemberRow(membership);
  });

  return member;
};

export const updateStaff = async ({
  organizationId,
  targetId, // accepts either userId or membershipId
  data,
  actorUserId,
  actorRoleKey,
  ipAddress,
}) => {
  const updated = await prisma.$transaction(async (tx) => {
    const membership = await tx.membership.findFirst({
      where: {
        organizationId,
        OR: [{ id: targetId }, { userId: targetId }],
      },
      include: { user: true, role: true },
    });

    if (!membership) {
      throw new AppError('Staff member not found in your organization.', 404);
    }

    const nextRoleKey =
      data.roleKey || (data.role ? mapLegacyRoleToRoleKey(data.role) : membership.role.key);

    if (
      (nextRoleKey === RoleKey.BUSINESS_OWNER || membership.role.key === RoleKey.BUSINESS_OWNER) &&
      actorRoleKey !== RoleKey.BUSINESS_OWNER
    ) {
      throw new AppError('Only a Business Owner can modify a Business Owner account.', 403);
    }

    // Prevent removing/deactivating the last active BUSINESS_OWNER
    const demotingOrDeactivatingOwner =
      membership.role.key === RoleKey.BUSINESS_OWNER &&
      (nextRoleKey !== RoleKey.BUSINESS_OWNER || data.isActive === false);

    if (demotingOrDeactivatingOwner) {
      const ownerCount = await tx.membership.count({
        where: {
          organizationId,
          isActive: true,
          role: { key: RoleKey.BUSINESS_OWNER },
        },
      });
      if (ownerCount <= 1) {
        throw new AppError(
          'Cannot deactivate or demote the last active Business Owner of this organization.',
          409
        );
      }
    }

    if (membership.userId === actorUserId && data.isActive === false) {
      throw new AppError('You cannot deactivate your own membership.', 409);
    }

    const nextRole = await tx.role.findUnique({ where: { key: nextRoleKey } });
    if (!nextRole) throw new AppError('Invalid role selected.', 400);

    // Update user profile fields only if explicitly allowed (password reset only when single-org)
    const userUpdate = {};
    if (data.fullName !== undefined) userUpdate.fullName = data.fullName;
    if (data.phone !== undefined) userUpdate.phone = data.phone || null;
    if (data.roleKey || data.role) userUpdate.role = mapRoleKeyToLegacyRole(nextRoleKey);

    if (data.password) {
      const totalMemberships = await tx.membership.count({
        where: { userId: membership.userId, isActive: true },
      });
      if (totalMemberships > 1) {
        throw new AppError(
          'This user belongs to multiple organizations. They must reset their own password via Forgot Password.',
          409
        );
      }
      userUpdate.passwordHash = await bcrypt.hash(data.password, SALT_ROUNDS);
      userUpdate.tokenVersion = { increment: 1 };
    }

    if (Object.keys(userUpdate).length > 0) {
      await tx.user.update({ where: { id: membership.userId }, data: userUpdate });
    }

    const membershipUpdate = {
      roleId: nextRole.id,
      ...(data.isActive !== undefined ? { isActive: data.isActive } : {}),
      ...(data.allBranches !== undefined ? { allBranches: data.allBranches } : {}),
    };

    if (data.branchIds !== undefined || data.allBranches !== undefined) {
      const nextAll = data.allBranches ?? membership.allBranches;
      const validBranchIds = await validateOrgBranches(
        tx,
        organizationId,
        data.branchIds || [],
        nextAll
      );
      await tx.membershipBranch.deleteMany({ where: { membershipId: membership.id } });
      if (validBranchIds.length > 0) {
        await tx.membershipBranch.createMany({
          data: validBranchIds.map((branchId) => ({ membershipId: membership.id, branchId })),
        });
      }
    }

    const saved = await tx.membership.update({
      where: { id: membership.id },
      data: membershipUpdate,
      include: {
        user: {
          select: {
            id: true,
            fullName: true,
            email: true,
            phone: true,
            role: true,
            emailVerified: true,
            isActive: true,
            createdAt: true,
          },
        },
        role: { select: { id: true, key: true, name: true } },
        branches: {
          include: { branch: { select: { id: true, name: true, code: true, isDefault: true } } },
        },
      },
    });

    await recordAuditLog({
      tx,
      organizationId,
      userId: actorUserId,
      action: 'STAFF_UPDATED',
      entityType: 'Membership',
      entityId: membership.id,
      metadata: {
        roleKey: nextRoleKey,
        isActive: saved.isActive,
        allBranches: saved.allBranches,
        passwordReset: Boolean(data.password),
      },
      ipAddress,
    });

    return formatMemberRow(saved);
  });

  return updated;
};

export const removeMembership = async ({
  organizationId,
  membershipId,
  actorUserId,
  actorRoleKey,
  ipAddress,
}) => {
  await prisma.$transaction(async (tx) => {
    const membership = await tx.membership.findFirst({
      where: {
        organizationId,
        OR: [{ id: membershipId }, { userId: membershipId }],
      },
      include: { role: true, user: { select: { email: true } } },
    });

    if (!membership) {
      throw new AppError('Organization member not found.', 404);
    }

    if (membership.userId === actorUserId) {
      throw new AppError('You cannot remove your own organization membership.', 409);
    }

    if (membership.role.key === RoleKey.BUSINESS_OWNER) {
      if (actorRoleKey !== RoleKey.BUSINESS_OWNER) {
        throw new AppError('Only a Business Owner can remove another Business Owner.', 403);
      }
      const ownerCount = await tx.membership.count({
        where: { organizationId, isActive: true, role: { key: RoleKey.BUSINESS_OWNER } },
      });
      if (ownerCount <= 1) {
        throw new AppError('Cannot remove the last Business Owner.', 409);
      }
    }

    await tx.membership.delete({ where: { id: membership.id } });

    await recordAuditLog({
      tx,
      organizationId,
      userId: actorUserId,
      action: 'STAFF_MEMBERSHIP_REMOVED',
      entityType: 'Membership',
      entityId: membership.id,
      metadata: { email: membership.user.email, roleKey: membership.role.key },
      ipAddress,
    });
  });
};

// ---------------------------------------------------------------------------
// Invitation Workflow (Hashed, Single-Use, Time-Limited Tokens)
// ---------------------------------------------------------------------------

const sendInvitationEmail = async ({ invitation, organizationName, roleName, rawToken }) => {
  const inviteUrl = `${env.CLIENT_URL}/accept-invitation?token=${encodeURIComponent(rawToken)}`;
  await sendEmail({
    to: invitation.email,
    subject: `You are invited to join ${organizationName} on StayDine`,
    text: `Hello ${invitation.fullName}, you have been invited to join ${organizationName} as ${roleName}. Accept your invitation here (expires in ${INVITATION_TTL_DAYS} days): ${inviteUrl}`,
    devActionUrl: inviteUrl,
  });
};

export const createInvitation = async ({
  organizationId,
  organizationName,
  data,
  actorUserId,
  actorRoleKey,
  ipAddress,
}) => {
  if (data.roleKey === RoleKey.BUSINESS_OWNER && actorRoleKey !== RoleKey.BUSINESS_OWNER) {
    throw new AppError('Only a Business Owner can invite another Business Owner.', 403);
  }

  const normalizedEmail = data.email.trim().toLowerCase();
  const rawToken = generateOpaqueToken(32);
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + INVITATION_TTL_DAYS * 24 * 60 * 60 * 1000);

  const invitation = await prisma.$transaction(async (tx) => {
    await enforcePlanStaffLimit(tx, organizationId);

    const role = await tx.role.findUnique({ where: { key: data.roleKey } });
    if (!role) throw new AppError('Selected role not found.', 400);

    const existingUser = await tx.user.findUnique({ where: { email: normalizedEmail } });
    if (existingUser) {
      const alreadyMember = await tx.membership.findUnique({
        where: { userId_organizationId: { userId: existingUser.id, organizationId } },
      });
      if (alreadyMember) {
        throw new AppError('This user is already a member of your organization.', 409);
      }
    }

    // Revoke any prior pending invite for the same email in this org
    await tx.invitation.updateMany({
      where: { organizationId, email: normalizedEmail, status: 'PENDING' },
      data: { status: 'REVOKED', revokedAt: new Date() },
    });

    const validBranchIds = await validateOrgBranches(
      tx,
      organizationId,
      data.branchIds,
      Boolean(data.allBranches)
    );

    const created = await tx.invitation.create({
      data: {
        organizationId,
        roleId: role.id,
        invitedById: actorUserId,
        email: normalizedEmail,
        fullName: data.fullName,
        tokenHash,
        allBranches: Boolean(data.allBranches),
        status: 'PENDING',
        expiresAt,
        branches: {
          create: validBranchIds.map((branchId) => ({ branchId })),
        },
      },
      include: {
        role: { select: { id: true, key: true, name: true } },
        invitedBy: { select: { id: true, fullName: true } },
        branches: {
          include: { branch: { select: { id: true, name: true, code: true } } },
        },
      },
    });

    await recordAuditLog({
      tx,
      organizationId,
      userId: actorUserId,
      action: 'STAFF_INVITED',
      entityType: 'Invitation',
      entityId: created.id,
      metadata: { email: normalizedEmail, roleKey: data.roleKey },
      ipAddress,
    });

    return created;
  });

  await sendInvitationEmail({
    invitation,
    organizationName,
    roleName: invitation.role.name,
    rawToken,
  }).catch(() => {});

  const { tokenHash: _omit, ...safeInvite } = invitation;
  return {
    ...safeInvite,
    branches: invitation.branches.map((b) => b.branch),
  };
};

export const listInvitations = async ({ organizationId }) => {
  const rows = await prisma.invitation.findMany({
    where: { organizationId },
    select: {
      id: true,
      email: true,
      fullName: true,
      allBranches: true,
      status: true,
      expiresAt: true,
      acceptedAt: true,
      revokedAt: true,
      createdAt: true,
      role: { select: { id: true, key: true, name: true } },
      invitedBy: { select: { id: true, fullName: true } },
      branches: {
        include: { branch: { select: { id: true, name: true, code: true } } },
      },
    },
    orderBy: { createdAt: 'desc' },
  });

  return rows.map((inv) => ({
    ...inv,
    status: inv.status === 'PENDING' && inv.expiresAt < new Date() ? 'EXPIRED' : inv.status,
    branches: inv.branches.map((b) => b.branch),
  }));
};

export const resendInvitation = async ({ organizationId, organizationName, invitationId, actorUserId, ipAddress }) => {
  const existing = await prisma.invitation.findFirst({
    where: { id: invitationId, organizationId },
    include: { role: true },
  });

  if (!existing) throw new AppError('Invitation not found.', 404);
  if (existing.status === 'ACCEPTED') {
    throw new AppError('This invitation has already been accepted.', 409);
  }
  if (existing.status === 'REVOKED') {
    throw new AppError('Revoked invitations cannot be resent. Create a new invitation.', 409);
  }

  const rawToken = generateOpaqueToken(32);
  const expiresAt = new Date(Date.now() + INVITATION_TTL_DAYS * 24 * 60 * 60 * 1000);

  const updated = await prisma.invitation.update({
    where: { id: invitationId },
    data: { tokenHash: hashToken(rawToken), expiresAt, status: 'PENDING' },
    select: {
      id: true,
      email: true,
      fullName: true,
      status: true,
      expiresAt: true,
      role: { select: { key: true, name: true } },
    },
  });

  await sendInvitationEmail({
    invitation: updated,
    organizationName,
    roleName: updated.role.name,
    rawToken,
  }).catch(() => {});

  await recordAuditLog({
    organizationId,
    userId: actorUserId,
    action: 'STAFF_INVITE_RESENT',
    entityType: 'Invitation',
    entityId: invitationId,
    metadata: { email: existing.email },
    ipAddress,
  });

  return updated;
};

export const revokeInvitation = async ({ organizationId, invitationId, actorUserId, ipAddress }) => {
  const existing = await prisma.invitation.findFirst({
    where: { id: invitationId, organizationId },
  });
  if (!existing) throw new AppError('Invitation not found.', 404);
  if (existing.status !== 'PENDING') {
    throw new AppError('Only pending invitations can be revoked.', 409);
  }

  const updated = await prisma.invitation.update({
    where: { id: invitationId },
    data: { status: 'REVOKED', revokedAt: new Date() },
    select: { id: true, email: true, status: true, revokedAt: true },
  });

  await recordAuditLog({
    organizationId,
    userId: actorUserId,
    action: 'STAFF_INVITE_REVOKED',
    entityType: 'Invitation',
    entityId: invitationId,
    metadata: { email: existing.email },
    ipAddress,
  });

  return updated;
};

// Public invitation preview & acceptance
export const previewInvitationToken = async (rawToken) => {
  if (!rawToken || rawToken.length < 16) {
    throw new AppError('Invalid invitation token.', 400);
  }
  const invitation = await prisma.invitation.findUnique({
    where: { tokenHash: hashToken(rawToken) },
    include: {
      organization: { select: { id: true, name: true, businessType: true, status: true } },
      role: { select: { key: true, name: true } },
      branches: { include: { branch: { select: { id: true, name: true, code: true } } } },
    },
  });

  if (!invitation || invitation.status !== 'PENDING' || invitation.expiresAt < new Date()) {
    throw new AppError('This invitation link is invalid, revoked, or has expired.', 400);
  }

  const existingUser = await prisma.user.findUnique({
    where: { email: invitation.email },
    select: { id: true },
  });

  return {
    email: invitation.email,
    fullName: invitation.fullName,
    organization: invitation.organization,
    role: invitation.role,
    allBranches: invitation.allBranches,
    branches: invitation.branches.map((b) => b.branch),
    expiresAt: invitation.expiresAt,
    existingAccount: Boolean(existingUser),
  };
};

export const acceptInvitation = async ({ token, fullName, password, authenticatedUser, ipAddress }) => {
  const tokenHash = hashToken(token);

  const result = await prisma.$transaction(async (tx) => {
    const invitation = await tx.invitation.findUnique({
      where: { tokenHash },
      include: {
        role: true,
        organization: { select: { id: true, name: true } },
        branches: true,
      },
    });

    if (!invitation || invitation.status !== 'PENDING' || invitation.expiresAt < new Date()) {
      throw new AppError('This invitation link is invalid, revoked, or has expired.', 400);
    }

    let user = await tx.user.findUnique({ where: { email: invitation.email } });

    if (user) {
      // Secure account linking: must either be signed in as that exact email OR supply matching password
      const sameSignedInUser = authenticatedUser && authenticatedUser.email === invitation.email;
      if (!sameSignedInUser) {
        if (!password || !user.passwordHash) {
          throw new AppError(
            'An account with this email already exists. Please enter your existing password (or sign in first) to accept this invitation.',
            401
          );
        }
        const ok = await bcrypt.compare(password, user.passwordHash);
        if (!ok) {
          throw new AppError('Incorrect password for your existing account.', 401);
        }
      }
      if (!user.emailVerified) {
        user = await tx.user.update({
          where: { id: user.id },
          data: { emailVerified: true, emailVerifiedAt: new Date() },
        });
      }
    } else {
      if (!password || password.length < 8) {
        throw new AppError('Please set a password of at least 8 characters.', 400);
      }
      const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
      user = await tx.user.create({
        data: {
          fullName: fullName?.trim() || invitation.fullName,
          email: invitation.email,
          passwordHash,
          role: mapRoleKeyToLegacyRole(invitation.role.key),
          emailVerified: true,
          emailVerifiedAt: new Date(),
          isPlatformAdmin: false,
          isActive: true,
        },
      });
    }

    const existingMembership = await tx.membership.findUnique({
      where: {
        userId_organizationId: {
          userId: user.id,
          organizationId: invitation.organizationId,
        },
      },
    });

    if (!existingMembership) {
      const membership = await tx.membership.create({
        data: {
          userId: user.id,
          organizationId: invitation.organizationId,
          roleId: invitation.roleId,
          allBranches: invitation.allBranches,
          isActive: true,
          branches: {
            create: invitation.branches.map((b) => ({ branchId: b.branchId })),
          },
        },
      });

      await recordAuditLog({
        tx,
        organizationId: invitation.organizationId,
        userId: user.id,
        action: 'STAFF_INVITE_ACCEPTED',
        entityType: 'Membership',
        entityId: membership.id,
        metadata: { email: user.email, roleKey: invitation.role.key },
        ipAddress,
      });
    }

    await tx.invitation.update({
      where: { id: invitation.id },
      data: {
        status: 'ACCEPTED',
        acceptedById: user.id,
        acceptedAt: new Date(),
      },
    });

    return {
      organizationName: invitation.organization.name,
      roleName: invitation.role.name,
      email: user.email,
    };
  });

  return result;
};
