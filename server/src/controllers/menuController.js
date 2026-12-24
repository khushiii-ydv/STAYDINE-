import { asyncHandler, sendSuccess } from '../utils/apiResponse.js';
import { buildTenantScope } from '../middleware/permissionMiddleware.js';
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

export const getCategories = asyncHandler(async (req, res) => {
  const scope = buildTenantScope(req);
  const includeInactive =
    (scope.roleKey === 'BUSINESS_OWNER' || scope.permissions.has('menu.manage')) &&
    req.query.includeInactive === 'true';
  const categories = await listCategories(scope, { includeInactive });
  return sendSuccess(res, {
    message: 'Menu categories fetched',
    data: { categories },
  });
});

export const createCategory = asyncHandler(async (req, res) => {
  const category = await createCategoryService(buildTenantScope(req), req.body);
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Menu category created',
    data: { category },
  });
});

export const updateCategory = asyncHandler(async (req, res) => {
  const category = await updateCategoryService(buildTenantScope(req), req.params.id, req.body);
  return sendSuccess(res, {
    message: 'Menu category updated',
    data: { category },
  });
});

export const deleteCategory = asyncHandler(async (req, res) => {
  await deleteCategoryService(buildTenantScope(req), req.params.id);
  return sendSuccess(res, {
    message: 'Menu category deleted',
  });
});

export const getMenu = asyncHandler(async (req, res) => {
  const scope = buildTenantScope(req);
  const { categoryId, search, availableOnly, vegOnly, includeInactive } = req.query;
  const allowInactive =
    (scope.roleKey === 'BUSINESS_OWNER' || scope.permissions.has('menu.manage')) &&
    includeInactive === 'true';

  const items = await listMenuItems(scope, {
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
  const item = await createMenuItemService(buildTenantScope(req), req.body);
  return sendSuccess(res, {
    statusCode: 201,
    message: `${item.name} added to menu`,
    data: { item },
  });
});

export const updateMenuItem = asyncHandler(async (req, res) => {
  const item = await updateMenuItemService(buildTenantScope(req), req.params.id, req.body);
  return sendSuccess(res, {
    message: `${item.name} updated`,
    data: { item },
  });
});

export const toggleAvailability = asyncHandler(async (req, res) => {
  const item = await setMenuItemAvailability(
    buildTenantScope(req),
    req.params.id,
    req.body.isAvailable
  );
  return sendSuccess(res, {
    message: `${item.name} marked as ${item.isAvailable ? 'In Stock' : 'Out of Stock'}`,
    data: { item },
  });
});

export const deleteMenuItem = asyncHandler(async (req, res) => {
  const result = await deleteMenuItemService(buildTenantScope(req), req.params.id);
  return sendSuccess(res, {
    message: result.message,
    data: { deactivated: result.deactivated },
  });
});
