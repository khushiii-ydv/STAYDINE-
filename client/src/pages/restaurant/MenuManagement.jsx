import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  FolderPlus,
  Leaf,
  RefreshCw,
} from 'lucide-react';
import { toast } from 'sonner';
import { menuService } from '../../services/menuService.js';
import { getErrorMessage } from '../../services/api.js';
import { formatCurrency } from '../../utils/formatCurrency.js';
import { Loader } from '../../components/common/Loader.jsx';
import { Modal } from '../../components/common/Modal.jsx';
import { ConfirmDialog } from '../../components/common/ConfirmDialog.jsx';

export function MenuManagement() {
  const [categories, setCategories] = useState([]);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  const [activeCategory, setActiveCategory] = useState('ALL');
  const [search, setSearch] = useState('');
  const [stockFilter, setStockFilter] = useState('ALL');

  const [catModal, setCatModal] = useState(false);
  const [editingCat, setEditingCat] = useState(null);
  const [catForm, setCatForm] = useState({ name: '', description: '', sortOrder: 0 });

  const [itemModal, setItemModal] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [itemForm, setItemForm] = useState({
    categoryId: '',
    name: '',
    description: '',
    price: '',
    isVeg: true,
    isAvailable: true,
    imageUrl: '',
  });

  const [deleteTarget, setDeleteTarget] = useState(null); // { type: 'item'|'category', data }
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [catData, itemData] = await Promise.all([
        menuService.getCategories({ includeInactive: true }),
        menuService.getMenuItems({ includeInactive: true }),
      ]);
      setCategories(catData);
      setItems(itemData);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Failed to load menu data'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      if (activeCategory !== 'ALL' && item.categoryId !== activeCategory) return false;
      if (stockFilter === 'IN_STOCK' && (!item.isAvailable || !item.isActive)) return false;
      if (stockFilter === 'OUT_OF_STOCK' && item.isAvailable && item.isActive) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        if (
          !item.name.toLowerCase().includes(q) &&
          !(item.description || '').toLowerCase().includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [items, activeCategory, stockFilter, search]);

  const openCategoryCreate = () => {
    setEditingCat(null);
    setCatForm({ name: '', description: '', sortOrder: categories.length + 1 });
    setCatModal(true);
  };

  const openCategoryEdit = (cat) => {
    setEditingCat(cat);
    setCatForm({
      name: cat.name,
      description: cat.description || '',
      sortOrder: cat.sortOrder ?? 0,
    });
    setCatModal(true);
  };

  const handleSaveCategory = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      if (editingCat) {
        await menuService.updateCategory(editingCat.id, {
          name: catForm.name,
          description: catForm.description || null,
          sortOrder: Number(catForm.sortOrder) || 0,
        });
        toast.success(`Category "${catForm.name}" updated`);
      } else {
        await menuService.createCategory({
          name: catForm.name,
          description: catForm.description || null,
          sortOrder: Number(catForm.sortOrder) || 0,
        });
        toast.success(`Category "${catForm.name}" created`);
      }
      setCatModal(false);
      loadData();
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not save category'));
    } finally {
      setSaving(false);
    }
  };

  const openItemCreate = () => {
    setEditingItem(null);
    setItemForm({
      categoryId: activeCategory !== 'ALL' ? activeCategory : categories[0]?.id || '',
      name: '',
      description: '',
      price: '',
      isVeg: true,
      isAvailable: true,
      imageUrl: '',
    });
    setItemModal(true);
  };

  const openItemEdit = (item) => {
    setEditingItem(item);
    setItemForm({
      categoryId: item.categoryId,
      name: item.name,
      description: item.description || '',
      price: String(Number(item.price)),
      isVeg: item.isVeg,
      isAvailable: item.isAvailable,
      imageUrl: item.imageUrl || '',
    });
    setItemModal(true);
  };

  const handleSaveItem = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      const payload = {
        categoryId: itemForm.categoryId,
        name: itemForm.name,
        description: itemForm.description || null,
        price: Number(itemForm.price),
        isVeg: itemForm.isVeg,
        isAvailable: itemForm.isAvailable,
        imageUrl: itemForm.imageUrl.trim() || null,
      };
      if (editingItem) {
        await menuService.updateMenuItem(editingItem.id, payload);
        toast.success(`"${itemForm.name}" updated`);
      } else {
        await menuService.createMenuItem(payload);
        toast.success(`"${itemForm.name}" added to menu`);
      }
      setItemModal(false);
      loadData();
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not save menu item'));
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStock = async (item) => {
    try {
      const updated = await menuService.toggleAvailability(item.id, !item.isAvailable);
      setItems((prev) => prev.map((entry) => (entry.id === item.id ? updated : entry)));
      toast.success(
        `${item.name} marked ${updated.isAvailable ? 'In Stock' : 'Out of Stock'}`
      );
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not update availability'));
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      if (deleteTarget.type === 'category') {
        await menuService.deleteCategory(deleteTarget.data.id);
        toast.success(`Category "${deleteTarget.data.name}" deleted`);
        if (activeCategory === deleteTarget.data.id) setActiveCategory('ALL');
      } else {
        const res = await menuService.deleteMenuItem(deleteTarget.data.id);
        toast.success(res.message || 'Menu item removed');
      }
      setDeleteTarget(null);
      loadData();
    } catch (error) {
      toast.error(getErrorMessage(error, 'Delete failed'));
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <Loader label="Loading menu catalog..." />;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-3xl text-espresso">Menu Management</h2>
          <p className="mt-1 text-sm text-espresso-muted">
            Manage categories, dishes, pricing, and stock availability. Historical orders always
            preserve original price snapshots.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={loadData} className="sd-btn-secondary">
            <RefreshCw className="h-4 w-4" />
          </button>
          <button type="button" onClick={openCategoryCreate} className="sd-btn-secondary">
            <FolderPlus className="h-4 w-4" />
            New Category
          </button>
          <button
            type="button"
            onClick={openItemCreate}
            disabled={categories.length === 0}
            className="sd-btn-primary"
          >
            <Plus className="h-4 w-4" />
            Add Menu Item
          </button>
        </div>
      </div>

      {/* Category Strip */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setActiveCategory('ALL')}
          className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
            activeCategory === 'ALL'
              ? 'bg-espresso text-ivory'
              : 'bg-white border border-beige-border text-espresso-muted hover:text-espresso'
          }`}
        >
          All ({items.length})
        </button>
        {categories.map((cat) => (
          <div
            key={cat.id}
            className={`inline-flex items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors ${
              activeCategory === cat.id
                ? 'border-terracotta bg-terracotta text-ivory'
                : 'border-beige-border bg-white text-espresso hover:bg-beige/40'
            }`}
          >
            <button type="button" onClick={() => setActiveCategory(cat.id)}>
              {cat.name} ({cat._count?.items ?? 0})
            </button>
            <button
              type="button"
              onClick={() => openCategoryEdit(cat)}
              className="ml-1 opacity-75 hover:opacity-100"
              title="Edit category"
            >
              <Pencil className="h-3 w-3" />
            </button>
            <button
              type="button"
              onClick={() => setDeleteTarget({ type: 'category', data: cat })}
              className="opacity-75 hover:opacity-100"
              title="Delete category"
            >
              <Trash2 className="h-3 w-3" />
            </button>
          </div>
        ))}
      </div>

      {/* Search & Stock Filters */}
      <div className="sd-panel flex flex-col gap-3 p-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-espresso-light" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search dishes..."
            className="sd-input pl-9"
          />
        </div>
        <select
          value={stockFilter}
          onChange={(e) => setStockFilter(e.target.value)}
          className="sd-input sm:w-48"
        >
          <option value="ALL">All Availability</option>
          <option value="IN_STOCK">In Stock</option>
          <option value="OUT_OF_STOCK">Out of Stock / Inactive</option>
        </select>
      </div>

      {/* Items Table */}
      <div className="sd-card overflow-x-auto">
        {filteredItems.length === 0 ? (
          <div className="p-10 text-center text-sm text-espresso-muted">
            No menu items found. Add a dish or adjust your filters.
          </div>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="border-b border-beige-border bg-beige/45 text-xs uppercase tracking-wider text-espresso-muted">
              <tr>
                <th className="px-5 py-3.5">Dish</th>
                <th className="px-5 py-3.5">Category</th>
                <th className="px-5 py-3.5">Price</th>
                <th className="px-5 py-3.5">Availability</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-beige-border/70">
              {filteredItems.map((item) => (
                <tr
                  key={item.id}
                  className={`hover:bg-ivory-soft ${!item.isActive ? 'opacity-60' : ''}`}
                >
                  <td className="px-5 py-3.5">
                    <div className="flex items-start gap-2.5">
                      <span
                        className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${
                          item.isVeg ? 'bg-sage' : 'bg-status-occupied'
                        }`}
                        title={item.isVeg ? 'Vegetarian' : 'Non-Vegetarian'}
                      />
                      <div>
                        <p className="font-semibold text-espresso">
                          {item.name}
                          {!item.isActive && (
                            <span className="ml-2 rounded bg-[#ECEAE7] px-1.5 py-0.5 text-[10px] font-medium text-status-maintenance">
                              Inactive
                            </span>
                          )}
                        </p>
                        {item.description && (
                          <p className="max-w-md truncate text-xs text-espresso-muted">
                            {item.description}
                          </p>
                        )}
                      </div>
                    </div>
                  </td>
                  <td className="px-5 py-3.5 text-espresso-muted">{item.category?.name}</td>
                  <td className="px-5 py-3.5 font-semibold text-espresso">
                    {formatCurrency(item.price)}
                  </td>
                  <td className="px-5 py-3.5">
                    <button
                      type="button"
                      disabled={!item.isActive}
                      onClick={() => handleToggleStock(item)}
                      className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-medium transition-colors disabled:opacity-50 ${
                        item.isAvailable
                          ? 'border-sage/30 bg-sage-soft text-sage hover:bg-sage hover:text-ivory'
                          : 'border-status-occupied/25 bg-terracotta-soft text-status-occupied hover:bg-status-occupied hover:text-ivory'
                      }`}
                    >
                      {item.isAvailable ? 'In Stock' : 'Out of Stock'}
                    </button>
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openItemEdit(item)}
                        className="rounded-lg border border-beige-border bg-white p-1.5 text-espresso hover:bg-beige/60"
                        title="Edit item"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget({ type: 'item', data: item })}
                        className="rounded-lg border border-beige-border bg-white p-1.5 text-status-cancelled hover:bg-[#F5E4E4]"
                        title="Delete or deactivate item"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Category Modal */}
      <Modal
        open={catModal}
        onClose={() => !saving && setCatModal(false)}
        title={editingCat ? 'Edit Category' : 'New Menu Category'}
        size="sm"
      >
        <form onSubmit={handleSaveCategory} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-espresso">Category Name</label>
            <input
              type="text"
              required
              value={catForm.name}
              onChange={(e) => setCatForm((p) => ({ ...p, name: e.target.value }))}
              placeholder="e.g., Starters"
              className="sd-input"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-espresso">Description</label>
            <input
              type="text"
              value={catForm.description}
              onChange={(e) => setCatForm((p) => ({ ...p, description: e.target.value }))}
              className="sd-input"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-espresso">Sort Order</label>
            <input
              type="number"
              min={0}
              value={catForm.sortOrder}
              onChange={(e) => setCatForm((p) => ({ ...p, sortOrder: e.target.value }))}
              className="sd-input"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setCatModal(false)} className="sd-btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="sd-btn-primary">
              {saving ? 'Saving...' : editingCat ? 'Update Category' : 'Create Category'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Menu Item Modal */}
      <Modal
        open={itemModal}
        onClose={() => !saving && setItemModal(false)}
        title={editingItem ? `Edit ${editingItem.name}` : 'Add Menu Item'}
        size="md"
      >
        <form onSubmit={handleSaveItem} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-espresso">Item Name</label>
              <input
                type="text"
                required
                value={itemForm.name}
                onChange={(e) => setItemForm((p) => ({ ...p, name: e.target.value }))}
                className="sd-input"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-espresso">Category</label>
              <select
                required
                value={itemForm.categoryId}
                onChange={(e) => setItemForm((p) => ({ ...p, categoryId: e.target.value }))}
                className="sd-input"
              >
                <option value="">Select category</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-espresso">Description</label>
            <textarea
              rows={2}
              value={itemForm.description}
              onChange={(e) => setItemForm((p) => ({ ...p, description: e.target.value }))}
              className="sd-input"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-espresso">Price (₹)</label>
              <input
                type="number"
                step="0.01"
                min="1"
                required
                value={itemForm.price}
                onChange={(e) => setItemForm((p) => ({ ...p, price: e.target.value }))}
                className="sd-input"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-espresso">
                Image URL (Optional)
              </label>
              <input
                type="url"
                value={itemForm.imageUrl}
                onChange={(e) => setItemForm((p) => ({ ...p, imageUrl: e.target.value }))}
                placeholder="https://..."
                className="sd-input"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-5 pt-1">
            <label className="inline-flex items-center gap-2 text-sm text-espresso">
              <input
                type="checkbox"
                checked={itemForm.isVeg}
                onChange={(e) => setItemForm((p) => ({ ...p, isVeg: e.target.checked }))}
                className="h-4 w-4 rounded border-beige-border text-sage focus:ring-sage"
              />
              <Leaf className="h-4 w-4 text-sage" />
              Vegetarian
            </label>
            <label className="inline-flex items-center gap-2 text-sm text-espresso">
              <input
                type="checkbox"
                checked={itemForm.isAvailable}
                onChange={(e) => setItemForm((p) => ({ ...p, isAvailable: e.target.checked }))}
                className="h-4 w-4 rounded border-beige-border text-terracotta focus:ring-terracotta"
              />
              In Stock &amp; Available
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setItemModal(false)} className="sd-btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="sd-btn-primary">
              {saving ? 'Saving...' : editingItem ? 'Save Changes' : 'Add Dish'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        loading={saving}
        variant="danger"
        title={
          deleteTarget?.type === 'category'
            ? `Delete Category "${deleteTarget?.data?.name}"?`
            : `Remove "${deleteTarget?.data?.name}"?`
        }
        message={
          deleteTarget?.type === 'category'
            ? 'Categories can only be deleted when no menu items belong to them.'
            : 'If this dish appears in historical orders, StayDine will deactivate it automatically to preserve billing history.'
        }
        confirmLabel={deleteTarget?.type === 'category' ? 'Delete Category' : 'Remove Item'}
      />
    </div>
  );
}

export default MenuManagement;
