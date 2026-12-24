import { prisma } from '../config/database.js';
import { AppError } from '../utils/apiResponse.js';
import { roundMoney } from '../utils/money.js';
import { recordAuditLog } from '../utils/audit.js';

// Categories (organization-scoped)
export const listCategories = async (scope, { includeInactive = false } = {}) => {
  return prisma.menuCategory.findMany({
    where: {
      organizationId: scope.organizationId,
      ...(includeInactive ? {} : { isActive: true }),
    },
    include: {
      _count: {
        select: {
          items: { where: { isActive: true, organizationId: scope.organizationId } },
        },
      },
    },
    orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
  });
};

export const createCategory = async (scope, data) => {
  const category = await prisma.menuCategory.create({
    data: {
      organizationId: scope.organizationId,
      name: data.name,
      description: data.description || null,
      sortOrder: data.sortOrder ?? 0,
    },
  });

  await recordAuditLog({
    organizationId: scope.organizationId,
    userId: scope.userId,
    action: 'MENU_CATEGORY_CREATED',
    entityType: 'MenuCategory',
    entityId: category.id,
    metadata: { name: category.name },
    ipAddress: scope.ipAddress,
  });

  return category;
};

export const updateCategory = async (scope, id, data) => {
  const existing = await prisma.menuCategory.findFirst({
    where: { id, organizationId: scope.organizationId },
  });
  if (!existing) {
    throw new AppError('Menu category not found.', 404);
  }

  const category = await prisma.menuCategory.update({
    where: { id },
    data: {
      ...(data.name !== undefined ? { name: data.name } : {}),
      ...(data.description !== undefined ? { description: data.description } : {}),
      ...(data.sortOrder !== undefined ? { sortOrder: data.sortOrder } : {}),
      ...(data.isActive !== undefined ? { isActive: data.isActive } : {}),
    },
  });

  await recordAuditLog({
    organizationId: scope.organizationId,
    userId: scope.userId,
    action: 'MENU_CATEGORY_UPDATED',
    entityType: 'MenuCategory',
    entityId: id,
    metadata: data,
    ipAddress: scope.ipAddress,
  });

  return category;
};

export const deleteCategory = async (scope, id) => {
  const existing = await prisma.menuCategory.findFirst({
    where: { id, organizationId: scope.organizationId },
    include: { _count: { select: { items: true } } },
  });

  if (!existing) {
    throw new AppError('Menu category not found.', 404);
  }

  if (existing._count.items > 0) {
    throw new AppError(
      'Cannot delete a category that still has menu items. Reassign or remove its items first.',
      409
    );
  }

  await prisma.menuCategory.delete({ where: { id } });

  await recordAuditLog({
    organizationId: scope.organizationId,
    userId: scope.userId,
    action: 'MENU_CATEGORY_DELETED',
    entityType: 'MenuCategory',
    entityId: id,
    metadata: { name: existing.name },
    ipAddress: scope.ipAddress,
  });
};

// Menu Items (organization-scoped)
export const listMenuItems = async (
  scope,
  { categoryId, search, availableOnly = false, vegOnly = false, includeInactive = false } = {}
) => {
  const where = { organizationId: scope.organizationId };

  if (!includeInactive) where.isActive = true;
  if (categoryId) where.categoryId = categoryId;
  if (availableOnly) where.isAvailable = true;
  if (vegOnly) where.isVeg = true;

  if (search && search.trim()) {
    where.OR = [
      { name: { contains: search.trim(), mode: 'insensitive' } },
      { description: { contains: search.trim(), mode: 'insensitive' } },
    ];
  }

  return prisma.menuItem.findMany({
    where,
    include: {
      category: {
        select: { id: true, name: true, isActive: true },
      },
    },
    orderBy: [{ category: { sortOrder: 'asc' } }, { name: 'asc' }],
  });
};

export const createMenuItem = async (scope, data) => {
  const category = await prisma.menuCategory.findFirst({
    where: { id: data.categoryId, organizationId: scope.organizationId },
  });
  if (!category || !category.isActive) {
    throw new AppError('Selected menu category was not found or is inactive.', 400);
  }

  const item = await prisma.menuItem.create({
    data: {
      organizationId: scope.organizationId,
      categoryId: data.categoryId,
      name: data.name,
      description: data.description || null,
      price: roundMoney(data.price),
      isVeg: data.isVeg ?? true,
      isAvailable: data.isAvailable ?? true,
      imageUrl: data.imageUrl ? data.imageUrl : null,
    },
    include: {
      category: { select: { id: true, name: true } },
    },
  });

  await recordAuditLog({
    organizationId: scope.organizationId,
    userId: scope.userId,
    action: 'MENU_ITEM_CREATED',
    entityType: 'MenuItem',
    entityId: item.id,
    metadata: { name: item.name, price: item.price.toString() },
    ipAddress: scope.ipAddress,
  });

  return item;
};

export const updateMenuItem = async (scope, id, data) => {
  const existing = await prisma.menuItem.findFirst({
    where: { id, organizationId: scope.organizationId },
  });
  if (!existing) {
    throw new AppError('Menu item not found.', 404);
  }

  if (data.categoryId) {
    const category = await prisma.menuCategory.findFirst({
      where: { id: data.categoryId, organizationId: scope.organizationId },
    });
    if (!category) {
      throw new AppError('Selected menu category was not found.', 400);
    }
  }

  const item = await prisma.menuItem.update({
    where: { id },
    data: {
      ...(data.categoryId !== undefined ? { categoryId: data.categoryId } : {}),
      ...(data.name !== undefined ? { name: data.name } : {}),
      ...(data.description !== undefined ? { description: data.description } : {}),
      ...(data.price !== undefined ? { price: roundMoney(data.price) } : {}),
      ...(data.isVeg !== undefined ? { isVeg: data.isVeg } : {}),
      ...(data.isAvailable !== undefined ? { isAvailable: data.isAvailable } : {}),
      ...(data.isActive !== undefined ? { isActive: data.isActive } : {}),
      ...(data.imageUrl !== undefined ? { imageUrl: data.imageUrl || null } : {}),
    },
    include: {
      category: { select: { id: true, name: true } },
    },
  });

  await recordAuditLog({
    organizationId: scope.organizationId,
    userId: scope.userId,
    action: 'MENU_ITEM_UPDATED',
    entityType: 'MenuItem',
    entityId: id,
    metadata: data,
    ipAddress: scope.ipAddress,
  });

  return item;
};

export const setMenuItemAvailability = async (scope, id, isAvailable) => {
  const existing = await prisma.menuItem.findFirst({
    where: { id, organizationId: scope.organizationId },
  });
  if (!existing) {
    throw new AppError('Menu item not found.', 404);
  }

  const item = await prisma.menuItem.update({
    where: { id },
    data: { isAvailable },
    include: {
      category: { select: { id: true, name: true } },
    },
  });

  await recordAuditLog({
    organizationId: scope.organizationId,
    userId: scope.userId,
    action: 'MENU_ITEM_AVAILABILITY_CHANGED',
    entityType: 'MenuItem',
    entityId: id,
    metadata: { name: item.name, isAvailable },
    ipAddress: scope.ipAddress,
  });

  return item;
};

export const deleteMenuItem = async (scope, id) => {
  const existing = await prisma.menuItem.findFirst({
    where: { id, organizationId: scope.organizationId },
    include: { _count: { select: { orderItems: true } } },
  });

  if (!existing) {
    throw new AppError('Menu item not found.', 404);
  }

  if (existing._count.orderItems > 0) {
    const updated = await prisma.menuItem.update({
      where: { id },
      data: { isActive: false, isAvailable: false },
    });

    await recordAuditLog({
      organizationId: scope.organizationId,
      userId: scope.userId,
      action: 'MENU_ITEM_DEACTIVATED',
      entityType: 'MenuItem',
      entityId: id,
      metadata: { name: existing.name, reason: 'Referenced in historical orders' },
      ipAddress: scope.ipAddress,
    });

    return {
      deactivated: true,
      item: updated,
      message: `${existing.name} has order history, so it was deactivated instead of permanently deleted.`,
    };
  }

  await prisma.menuItem.delete({ where: { id } });

  await recordAuditLog({
    organizationId: scope.organizationId,
    userId: scope.userId,
    action: 'MENU_ITEM_DELETED',
    entityType: 'MenuItem',
    entityId: id,
    metadata: { name: existing.name },
    ipAddress: scope.ipAddress,
  });

  return {
    deactivated: false,
    message: `${existing.name} deleted permanently.`,
  };
};
