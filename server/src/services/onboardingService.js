import crypto from 'crypto';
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
import { createAndSendVerificationToken } from './authService.js';

const SALT_ROUNDS = 12;

export const slugifyBusinessName = (name) => {
  const base = String(name || 'business')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48) || 'business';
  return `${base}-${crypto.randomBytes(3).toString('hex')}`;
};

export const buildInvoicePrefix = (name) => {
  const letters = String(name || 'SD')
    .toUpperCase()
    .replace(/[^A-Z]/g, '')
    .slice(0, 3);
  return letters.length >= 2 ? letters : 'SD';
};

export const provisionOrganizationDefaults = async ({ tx, organization }) => {
  const prefix = buildInvoicePrefix(organization.name);

  await tx.appSetting.createMany({
    data: [
      { organizationId: organization.id, key: 'business_name', value: organization.name, description: 'Business name displayed on invoices' },
      { organizationId: organization.id, key: 'business_address', value: organization.address, description: 'Business address' },
      { organizationId: organization.id, key: 'business_phone', value: organization.phone, description: 'Business phone' },
      { organizationId: organization.id, key: 'currency_code', value: 'INR', description: 'ISO currency code' },
      { organizationId: organization.id, key: 'currency_symbol', value: '₹', description: 'Currency symbol' },
      { organizationId: organization.id, key: 'invoice_prefix', value: prefix, description: 'Prefix for invoice numbers' },
    ],
    skipDuplicates: true,
  });

  const taxRows = [];
  if (organization.businessType === 'RESTAURANT' || organization.businessType === 'BOTH') {
    taxRows.push({
      organizationId: organization.id,
      name: 'Restaurant GST (5%)',
      rate: '5.00',
      appliesTo: 'RESTAURANT',
      isDefault: true,
      isActive: true,
      description: 'Default GST for dine-in and room-service food orders',
    });
  }
  if (organization.businessType === 'HOTEL' || organization.businessType === 'BOTH') {
    taxRows.push({
      organizationId: organization.id,
      name: 'Lodging GST (12%)',
      rate: '12.00',
      appliesTo: 'LODGING',
      isDefault: true,
      isActive: true,
      description: 'Default GST for hotel room tariffs',
    });
  }
  if (taxRows.length > 0) {
    await tx.taxConfiguration.createMany({ data: taxRows, skipDuplicates: true });
  }
};

export const registerBusiness = async (data, ipAddress) => {
  const normalizedEmail = data.businessEmail.trim().toLowerCase();

  const existingUser = await prisma.user.findUnique({ where: { email: normalizedEmail } });
  if (existingUser) {
    throw new AppError(
      'An account with this email address already exists. Please sign in or use a different email.',
      409
    );
  }

  const ownerRole = await prisma.role.findUnique({ where: { key: RoleKey.BUSINESS_OWNER } });
  if (!ownerRole) {
    throw new AppError('System RBAC roles are not initialized. Contact platform support.', 500);
  }

  const freeTrialPlan = await prisma.subscriptionPlan.findUnique({
    where: { code: SubscriptionPlanCode.FREE_TRIAL },
  });

  const passwordHash = await bcrypt.hash(data.password, SALT_ROUNDS);
  const slug = slugifyBusinessName(data.businessName);

  const created = await prisma.$transaction(async (tx) => {
    const owner = await tx.user.create({
      data: {
        fullName: data.ownerFullName,
        email: normalizedEmail,
        phone: data.phone,
        passwordHash,
        role: UserRole.ADMIN,
        isPlatformAdmin: false,
        emailVerified: false,
        isActive: true,
      },
    });

    const organization = await tx.organization.create({
      data: {
        name: data.businessName,
        slug,
        businessType: data.businessType,
        email: normalizedEmail,
        phone: data.phone,
        address: data.address,
        status: 'PENDING',
        ownerId: owner.id,
        isActive: true,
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
      data: {
        membershipId: membership.id,
        branchId: branch.id,
      },
    });

    await provisionOrganizationDefaults({ tx, organization });

    let subscription = null;
    if (freeTrialPlan) {
      subscription = await tx.subscription.create({
        data: {
          organizationId: organization.id,
          planId: freeTrialPlan.id,
          status: SubscriptionStatus.TRIALING,
          trialEndsAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
          notes: '14-day Free Trial initiated upon business registration',
        },
      });
    }

    await recordAuditLog({
      tx,
      organizationId: organization.id,
      branchId: branch.id,
      userId: owner.id,
      action: 'BUSINESS_REGISTERED',
      entityType: 'Organization',
      entityId: organization.id,
      metadata: {
        businessName: organization.name,
        businessType: organization.businessType,
        email: normalizedEmail,
        status: organization.status,
      },
      ipAddress,
    });

    return { owner, organization, branch, subscription };
  });

  // Send owner email verification link (24h expiry)
  await createAndSendVerificationToken({
    user: created.owner,
    type: 'EMAIL_VERIFICATION',
    ttlMinutes: 60 * 24,
  }).catch((err) => {
    console.warn('[onboarding] Failed to send verification email:', err.message);
  });

  // Notify Platform Super Admin(s) (with env fallback if none provisioned yet)
  const superAdmins = await prisma.user.findMany({
    where: { isPlatformAdmin: true, isActive: true },
    select: { email: true, fullName: true },
  });

  const reviewUrl = `${env.CLIENT_URL}/platform/organizations/${created.organization.id}`;
  const adminRecipients =
    superAdmins.length > 0
      ? superAdmins
      : env.SEED_SUPER_ADMIN_EMAIL
      ? [{ email: env.SEED_SUPER_ADMIN_EMAIL, fullName: 'Platform Admin' }]
      : [];

  if (adminRecipients.length === 0) {
    console.warn(
      '[onboarding] No Platform Super Admin found to notify about new registration:',
      created.organization.name
    );
  }

  for (const admin of adminRecipients) {
    await sendEmail({
      to: admin.email,
      subject: `New StayDine Business Registration: ${created.organization.name}`,
      text: `Hello ${admin.fullName}, ${created.owner.fullName} (${created.owner.email}) registered "${created.organization.name}" (${created.organization.businessType}). Review and approve it here: ${reviewUrl}`,
      html: `<p>Hello ${admin.fullName},</p><p><strong>${created.owner.fullName}</strong> (${created.owner.email}) has registered a new business on StayDine:</p><ul><li><strong>Business:</strong> ${created.organization.name}</li><li><strong>Type:</strong> ${created.organization.businessType}</li><li><strong>Status:</strong> PENDING</li></ul><p><a href="${reviewUrl}">Review &amp; Approve in Platform Admin Dashboard</a></p>`,
      devActionUrl: reviewUrl,
    }).catch((err) => {
      console.error(
        `[onboarding] Failed to send admin registration alert to ${admin.email}:`,
        err.message
      );
    });
  }

  // Send owner a clear registration-received email explaining approval status
  const statusUrl = `${env.CLIENT_URL}/registration-status`;
  await sendEmail({
    to: created.owner.email,
    subject: `StayDine registration received: ${created.organization.name} (Pending Approval)`,
    text: `Hello ${created.owner.fullName}, we received your registration for "${created.organization.name}". Please verify your email address. Your application is currently PENDING Platform Admin approval — you will receive another email once it is approved. Check status: ${statusUrl}`,
    html: `<p>Hello ${created.owner.fullName},</p><p>We received your registration for <strong>${created.organization.name}</strong>.</p><p>Please verify your email address using the verification email we sent separately. Your business status is currently <strong>PENDING</strong> review by a StayDine Platform Admin.</p><p>You will receive an approval email as soon as your workspace is activated.</p><p><a href="${statusUrl}">Check Registration Status</a></p>`,
    devActionUrl: statusUrl,
  }).catch((err) => {
    console.error(
      `[onboarding] Failed to send registration confirmation to ${created.owner.email}:`,
      err.message
    );
  });

  return {
    organization: {
      id: created.organization.id,
      name: created.organization.name,
      slug: created.organization.slug,
      businessType: created.organization.businessType,
      email: created.organization.email,
      status: created.organization.status,
      createdAt: created.organization.createdAt,
    },
    owner: {
      id: created.owner.id,
      fullName: created.owner.fullName,
      email: created.owner.email,
      emailVerified: created.owner.emailVerified,
    },
    branch: {
      id: created.branch.id,
      name: created.branch.name,
      code: created.branch.code,
    },
  };
};

export const getMyRegistrationStatus = async (userId, activeOrgId = null) => {
  const memberships = await prisma.membership.findMany({
    where: { userId, isActive: true },
    include: {
      organization: {
        select: {
          id: true,
          name: true,
          slug: true,
          businessType: true,
          email: true,
          phone: true,
          address: true,
          status: true,
          rejectionReason: true,
          suspendedReason: true,
          approvedAt: true,
          suspendedAt: true,
          createdAt: true,
        },
      },
      role: { select: { key: true, name: true } },
    },
    orderBy: { createdAt: 'desc' },
  });

  const current =
    (activeOrgId ? memberships.find((m) => m.organization.id === activeOrgId) : null) ||
    memberships[0] ||
    null;

  return {
    currentOrganization: current?.organization || null,
    currentRole: current?.role || null,
    allOrganizations: memberships.map((m) => ({
      ...m.organization,
      role: m.role,
    })),
  };
};
