import { prisma } from '../config/database.js';
import { AppError } from '../utils/apiResponse.js';
import { roundMoney } from '../utils/money.js';
import { recordAuditLog } from '../utils/audit.js';

export const listTaxConfigurations = async (scope, { appliesTo, activeOnly = false } = {}) => {
  const where = { organizationId: scope.organizationId };
  if (activeOnly) where.isActive = true;
  if (appliesTo) {
    where.OR = [{ appliesTo }, { appliesTo: 'ALL' }];
  }

  return prisma.taxConfiguration.findMany({
    where,
    orderBy: [{ isDefault: 'desc' }, { appliesTo: 'asc' }, { name: 'asc' }],
  });
};

export const getDefaultTaxForScope = async (organizationId, taxScope, tx = prisma) => {
  const specific = await tx.taxConfiguration.findFirst({
    where: {
      organizationId,
      isActive: true,
      isDefault: true,
      appliesTo: taxScope,
    },
  });
  if (specific) return specific;

  return tx.taxConfiguration.findFirst({
    where: {
      organizationId,
      isActive: true,
      isDefault: true,
      appliesTo: 'ALL',
    },
  });
};

export const createTaxConfiguration = async (scope, data) => {
  return prisma.$transaction(async (tx) => {
    if (data.isDefault) {
      await tx.taxConfiguration.updateMany({
        where: {
          organizationId: scope.organizationId,
          appliesTo: data.appliesTo,
          isDefault: true,
        },
        data: { isDefault: false },
      });
    }

    const tax = await tx.taxConfiguration.create({
      data: {
        organizationId: scope.organizationId,
        name: data.name,
        rate: roundMoney(data.rate),
        appliesTo: data.appliesTo,
        isDefault: data.isDefault,
        isActive: data.isActive,
        description: data.description || null,
      },
    });

    await recordAuditLog({
      tx,
      organizationId: scope.organizationId,
      userId: scope.userId,
      action: 'TAX_CONFIG_CREATED',
      entityType: 'TaxConfiguration',
      entityId: tax.id,
      metadata: { name: tax.name, rate: tax.rate.toString(), appliesTo: tax.appliesTo },
      ipAddress: scope.ipAddress,
    });

    return tax;
  });
};

export const updateTaxConfiguration = async (scope, id, data) => {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.taxConfiguration.findFirst({
      where: { id, organizationId: scope.organizationId },
    });
    if (!existing) {
      throw new AppError('Tax configuration not found.', 404);
    }

    const targetScope = data.appliesTo || existing.appliesTo;
    if (data.isDefault) {
      await tx.taxConfiguration.updateMany({
        where: {
          organizationId: scope.organizationId,
          appliesTo: targetScope,
          isDefault: true,
          id: { not: id },
        },
        data: { isDefault: false },
      });
    }

    const tax = await tx.taxConfiguration.update({
      where: { id },
      data: {
        ...(data.name !== undefined ? { name: data.name } : {}),
        ...(data.rate !== undefined ? { rate: roundMoney(data.rate) } : {}),
        ...(data.appliesTo !== undefined ? { appliesTo: data.appliesTo } : {}),
        ...(data.isDefault !== undefined ? { isDefault: data.isDefault } : {}),
        ...(data.isActive !== undefined ? { isActive: data.isActive } : {}),
        ...(data.description !== undefined ? { description: data.description } : {}),
      },
    });

    await recordAuditLog({
      tx,
      organizationId: scope.organizationId,
      userId: scope.userId,
      action: 'TAX_CONFIG_UPDATED',
      entityType: 'TaxConfiguration',
      entityId: id,
      metadata: data,
      ipAddress: scope.ipAddress,
    });

    return tax;
  });
};

export const getAppSettingsMap = async (organizationId, tx = prisma) => {
  const rows = await tx.appSetting.findMany({
    where: { organizationId },
  });
  const defaults = {
    business_name: 'StayDine Hospitality',
    business_address: '',
    business_phone: '',
    business_gstin: '',
    currency_code: 'INR',
    currency_symbol: '₹',
    invoice_prefix: 'SD',
  };

  for (const row of rows) {
    defaults[row.key] = row.value;
  }

  return defaults;
};

export const updateAppSettings = async (scope, updates) => {
  return prisma.$transaction(async (tx) => {
    for (const [key, value] of Object.entries(updates)) {
      if (value === undefined) continue;
      await tx.appSetting.upsert({
        where: {
          organizationId_key: {
            organizationId: scope.organizationId,
            key,
          },
        },
        update: { value: String(value) },
        create: {
          organizationId: scope.organizationId,
          key,
          value: String(value),
        },
      });
    }

    await recordAuditLog({
      tx,
      organizationId: scope.organizationId,
      userId: scope.userId,
      action: 'APP_SETTINGS_UPDATED',
      entityType: 'AppSetting',
      metadata: updates,
      ipAddress: scope.ipAddress,
    });

    return getAppSettingsMap(scope.organizationId, tx);
  });
};
