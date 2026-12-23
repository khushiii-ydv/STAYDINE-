import { asyncHandler, sendSuccess } from '../utils/apiResponse.js';
import {
  createCategory as createCategoryService,
  createMenuItem as createMenuItemService,
  deleteCategory as deleteCategoryService,
  deleteMenuItem as deleteMenuItemService,
  listCategories,
  listMenuItems,
  setMenuItemAvailability,
  updateCategory as updateCategoryService,
  updateMenuItem as updateMenuItemService,
} from '../services/menuService.js';

// Categories
export const getCategories = asyncHandler(async (req, res) => {
  const includeInactive = req.user.role === 'ADMIN' && req.query.includeInactive === 'true';
  const categories = await listCategories({ includeInactive });
  return sendSuccess(res, {
    message: 'Menu categories fetched',
    data: { categories },
  });
});

export const createCategory = asyncHandler(async (req, res) => {
  const category = await createCategoryService(req.body, req.user.id, req.ip);
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Menu category created',
    data: { category },
  });
});

export const updateCategory = asyncHandler(async (req, res) => {
  const category = await updateCategoryService(req.params.id, req.body, req.user.id, req.ip);
  return sendSuccess(res, {
    message: 'Menu category updated',
    data: { category },
  });
});

export const deleteCategory = asyncHandler(async (req, res) => {
  await deleteCategoryService(req.params.id, req.user.id, req.ip);
  return sendSuccess(res, {
    message: 'Menu category deleted',
  });
});

// Items
export const getMenu = asyncHandler(async (req, res) => {
  const { categoryId, search, availableOnly, vegOnly, includeInactive } = req.query;
  const allowInactive = req.user.role === 'ADMIN' && includeInactive === 'true';

  const items = await listMenuItems({
    categoryId: categoryId || undefined,
    search: search || undefined,
    availableOnly: availableOnly === 'true',
    vegOnly: vegOnly === 'true',
    includeInactive: allowInactive,
  });

  return sendSuccess(res, {
    message: 'Menu items fetched',
    data: { items },
  });
});

export const createMenuItem = asyncHandler(async (req, res) => {
  const item = await createMenuItemService(req.body, req.user.id, req.ip);
  return sendSuccess(res, {
    statusCode: 201,
    message: `${item.name} added to menu`,
    data: { item },
  });
});

export const updateMenuItem = asyncHandler(async (req, res) => {
  const item = await updateMenuItemService(req.params.id, req.body, req.user.id, req.ip);
  return sendSuccess(res, {
    message: `${item.name} updated`,
    data: { item },
  });
});

export const toggleAvailability = asyncHandler(async (req, res) => {
  const item = await setMenuItemAvailability(
    req.params.id,
    req.body.isAvailable,
    req.user.id,
    req.ip
  );
  return sendSuccess(res, {
    message: `${item.name} marked as ${item.isAvailable ? 'In Stock' : 'Out of Stock'}`,
    data: { item },
  });
});

export const deleteMenuItem = asyncHandler(async (req, res) => {
  const result = await deleteMenuItemService(req.params.id, req.user.id, req.ip);
  return sendSuccess(res, {
    message: result.message,
    data: { deactivated: result.deactivated },
  });
});
