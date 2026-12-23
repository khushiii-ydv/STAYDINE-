import { prisma } from '../config/database.js';
import { AppError } from '../utils/apiResponse.js';
import { roundMoney } from '../utils/money.js';
import { recordAuditLog } from '../utils/audit.js';

export const listTaxConfigurations = async ({ appliesTo, activeOnly = false } = {}) => {
  const where = {};
  if (activeOnly) where.isActive = true;
  if (appliesTo) {
    where.OR = [{ appliesTo }, { appliesTo: 'ALL' }];
  }

  return prisma.taxConfiguration.findMany({
    where,
    orderBy: [{ isDefault: 'desc' }, { appliesTo: 'asc' }, { name: 'asc' }],
  });
};

export const getDefaultTaxForScope = async (scope, tx = prisma) => {
  const specific = await tx.taxConfiguration.findFirst({
    where: {
      isActive: true,
      isDefault: true,
      appliesTo: scope,
    },
  });
  if (specific) return specific;

  const fallbackAll = await tx.taxConfiguration.findFirst({
    where: {
      isActive: true,
      isDefault: true,
      appliesTo: 'ALL',
    },
  });
  return fallbackAll;
};

export const createTaxConfiguration = async (data, userId, ipAddress) => {
  const created = await prisma.$transaction(async (tx) => {
    if (data.isDefault) {
      await tx.taxConfiguration.updateMany({
        where: { appliesTo: data.appliesTo, isDefault: true },
        data: { isDefault: false },
      });
    }

    const tax = await tx.taxConfiguration.create({
      data: {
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
      userId,
      action: 'TAX_CONFIG_CREATED',
      entityType: 'TaxConfiguration',
      entityId: tax.id,
      metadata: { name: tax.name, rate: tax.rate.toString(), appliesTo: tax.appliesTo },
      ipAddress,
    });

    return tax;
  });

  return created;
};

export const updateTaxConfiguration = async (id, data, userId, ipAddress) => {
  const updated = await prisma.$transaction(async (tx) => {
    const existing = await tx.taxConfiguration.findUnique({ where: { id } });
    if (!existing) {
      throw new AppError('Tax configuration not found.', 404);
    }

    const targetScope = data.appliesTo || existing.appliesTo;
    if (data.isDefault) {
      await tx.taxConfiguration.updateMany({
        where: { appliesTo: targetScope, isDefault: true, id: { not: id } },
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
      userId,
      action: 'TAX_CONFIG_UPDATED',
      entityType: 'TaxConfiguration',
      entityId: id,
      metadata: data,
      ipAddress,
    });

    return tax;
  });

  return updated;
};

export const getAppSettingsMap = async (tx = prisma) => {
  const rows = await tx.appSetting.findMany();
  const defaults = {
    business_name: 'StayDine Boutique Hotel & Kitchen',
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

export const updateAppSettings = async (updates, userId, ipAddress) => {
  const result = await prisma.$transaction(async (tx) => {
    for (const [key, value] of Object.entries(updates)) {
      if (value === undefined) continue;
      await tx.appSetting.upsert({
        where: { key },
        update: { value: String(value) },
        create: { key, value: String(value) },
      });
    }

    await recordAuditLog({
      tx,
      userId,
      action: 'APP_SETTINGS_UPDATED',
      entityType: 'AppSetting',
      metadata: updates,
      ipAddress,
    });

    return getAppSettingsMap(tx);
  });

  return result;
};
