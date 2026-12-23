import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Plus, Pencil, Users } from 'lucide-react';
import { toast } from 'sonner';
import { tableService } from '../../services/tableService.js';
import { getErrorMessage } from '../../services/api.js';
import { Loader } from '../../components/common/Loader.jsx';
import { Modal } from '../../components/common/Modal.jsx';
import { StatusBadge } from '../../components/common/StatusBadge.jsx';

export function TableConfiguration() {
  const [tables, setTables] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    tableNumber: '',
    capacity: 4,
    section: 'Main Dining',
    notes: '',
    isActive: true,
  });

  const loadTables = useCallback(async () => {
    setLoading(true);
    try {
      const data = await tableService.getTables({ includeInactive: true });
      setTables(data);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Failed to load tables'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTables();
  }, [loadTables]);

  const openCreate = () => {
    setEditing(null);
    setForm({ tableNumber: '', capacity: 4, section: 'Main Dining', notes: '', isActive: true });
    setModalOpen(true);
  };

  const openEdit = (table) => {
    setEditing(table);
    setForm({
      tableNumber: table.tableNumber,
      capacity: table.capacity,
      section: table.section,
      notes: table.notes || '',
      isActive: table.isActive,
    });
    setModalOpen(true);
  };

  const handleSave = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await tableService.updateTable(editing.id, {
          ...form,
          capacity: Number(form.capacity),
        });
        toast.success(`Table ${form.tableNumber} updated`);
      } else {
        await tableService.createTable({
          tableNumber: form.tableNumber,
          capacity: Number(form.capacity),
          section: form.section,
          notes: form.notes || null,
        });
        toast.success(`Table ${form.tableNumber} created`);
      }
      setModalOpen(false);
      loadTables();
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not save table'));
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <Loader label="Loading table configuration..." />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <Link
            to="/restaurant/tables"
            className="mt-1 flex h-9 w-9 items-center justify-center rounded-xl border border-beige-border bg-white text-espresso hover:bg-beige/60"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <h2 className="font-display text-3xl text-espresso">Table Configuration</h2>
            <p className="mt-1 text-sm text-espresso-muted">
              Add, edit, or deactivate dining tables, capacities, and seating sections.
            </p>
          </div>
        </div>
        <button type="button" onClick={openCreate} className="sd-btn-primary">
          <Plus className="h-4 w-4" />
          Add Table
        </button>
      </div>

      <div className="sd-card overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-beige-border bg-beige/45 text-xs uppercase tracking-wider text-espresso-muted">
            <tr>
              <th className="px-5 py-3.5">Table</th>
              <th className="px-5 py-3.5">Section</th>
              <th className="px-5 py-3.5">Capacity</th>
              <th className="px-5 py-3.5">Status</th>
              <th className="px-5 py-3.5">Active</th>
              <th className="px-5 py-3.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-beige-border/70">
            {tables.map((table) => (
              <tr key={table.id} className="hover:bg-ivory-soft">
                <td className="px-5 py-3.5 font-semibold text-espresso">{table.tableNumber}</td>
                <td className="px-5 py-3.5 text-espresso-muted">{table.section}</td>
                <td className="px-5 py-3.5 text-espresso">
                  <span className="inline-flex items-center gap-1">
                    <Users className="h-3.5 w-3.5 text-espresso-light" />
                    {table.capacity}
                  </span>
                </td>
                <td className="px-5 py-3.5">
                  <StatusBadge status={table.status} />
                </td>
                <td className="px-5 py-3.5">
                  <span
                    className={`text-xs font-medium ${
                      table.isActive ? 'text-sage' : 'text-status-maintenance'
                    }`}
                  >
                    {table.isActive ? 'Active' : 'Inactive'}
                  </span>
                </td>
                <td className="px-5 py-3.5 text-right">
                  <button
                    type="button"
                    onClick={() => openEdit(table)}
                    className="inline-flex items-center gap-1 rounded-lg border border-beige-border bg-white px-2.5 py-1.5 text-xs font-medium text-espresso hover:bg-beige/60"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Edit
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal
        open={modalOpen}
        onClose={() => !saving && setModalOpen(false)}
        title={editing ? `Edit Table ${editing.tableNumber}` : 'Add Restaurant Table'}
        size="sm"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-espresso">Table Number</label>
            <input
              type="text"
              required
              value={form.tableNumber}
              onChange={(e) => setForm((p) => ({ ...p, tableNumber: e.target.value }))}
              placeholder="e.g., T16"
              className="sd-input"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-espresso">Capacity</label>
              <input
                type="number"
                min={1}
                max={30}
                required
                value={form.capacity}
                onChange={(e) => setForm((p) => ({ ...p, capacity: e.target.value }))}
                className="sd-input"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-espresso">Section</label>
              <input
                type="text"
                required
                value={form.section}
                onChange={(e) => setForm((p) => ({ ...p, section: e.target.value }))}
                placeholder="Main Dining"
                className="sd-input"
              />
            </div>
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-espresso">Notes</label>
            <input
              type="text"
              value={form.notes}
              onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
              placeholder="Window seat, booth, etc."
              className="sd-input"
            />
          </div>
          {editing && (
            <label className="flex items-center gap-2 text-sm text-espresso">
              <input
                type="checkbox"
                checked={form.isActive}
                onChange={(e) => setForm((p) => ({ ...p, isActive: e.target.checked }))}
                className="h-4 w-4 rounded border-beige-border text-terracotta focus:ring-terracotta"
              />
              Table is active on floor map
            </label>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="sd-btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="sd-btn-primary">
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Table'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export default TableConfiguration;
