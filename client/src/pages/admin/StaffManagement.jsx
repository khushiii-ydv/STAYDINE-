import { useCallback, useEffect, useState } from 'react';
import { UserPlus, Pencil, Search, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { staffService } from '../../services/staffService.js';
import { getErrorMessage } from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { ROLE_LABELS } from '../../utils/roles.js';
import { formatDate } from '../../utils/dateUtils.js';
import { Loader } from '../../components/common/Loader.jsx';
import { Modal } from '../../components/common/Modal.jsx';

export function StaffManagement() {
  const { user: currentUser } = useAuth();
  const [staff, setStaff] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    role: 'WAITER',
    password: '',
    isActive: true,
  });

  const loadStaff = useCallback(async () => {
    setLoading(true);
    try {
      const data = await staffService.getStaff({
        search: search.trim() || undefined,
        role: roleFilter || undefined,
      });
      setStaff(data);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Failed to load staff accounts'));
    } finally {
      setLoading(false);
    }
  }, [search, roleFilter]);

  useEffect(() => {
    const timer = setTimeout(loadStaff, 200);
    return () => clearTimeout(timer);
  }, [loadStaff]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      fullName: '',
      email: '',
      phone: '',
      role: 'WAITER',
      password: '',
      isActive: true,
    });
    setModalOpen(true);
  };

  const openEdit = (member) => {
    setEditing(member);
    setForm({
      fullName: member.fullName,
      email: member.email,
      phone: member.phone || '',
      role: member.role,
      password: '',
      isActive: member.isActive,
    });
    setModalOpen(true);
  };

  const handleSave = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        const payload = {
          fullName: form.fullName,
          phone: form.phone.trim() || null,
          role: form.role,
          isActive: form.isActive,
        };
        if (form.password.trim()) {
          payload.password = form.password.trim();
        }
        await staffService.updateStaff(editing.id, payload);
        toast.success(`Updated ${form.fullName}`);
      } else {
        await staffService.createStaff({
          fullName: form.fullName,
          email: form.email,
          phone: form.phone.trim() || null,
          role: form.role,
          password: form.password,
        });
        toast.success(`Created account for ${form.fullName}`);
      }
      setModalOpen(false);
      loadStaff();
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not save staff account'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-3xl text-espresso">Staff Management</h2>
          <p className="mt-1 text-sm text-espresso-muted">
            Create staff accounts, assign RBAC roles, reset passwords, or deactivate access.
          </p>
        </div>
        <button type="button" onClick={openCreate} className="sd-btn-primary">
          <UserPlus className="h-4 w-4" />
          Add Staff Member
        </button>
      </div>

      <div className="sd-panel flex flex-col gap-3 p-3.5 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-espresso-light" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, email, or phone..."
            className="sd-input pl-9"
          />
        </div>
        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          className="sd-input sm:w-52"
        >
          <option value="">All Roles</option>
          <option value="ADMIN">Administrator</option>
          <option value="RECEPTIONIST">Receptionist / Manager</option>
          <option value="WAITER">Waiter / Steward</option>
        </select>
      </div>

      <div className="sd-card overflow-x-auto">
        {loading ? (
          <Loader label="Loading staff directory..." />
        ) : staff.length === 0 ? (
          <div className="p-10 text-center text-sm text-espresso-muted">
            No staff accounts match your filters.
          </div>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="border-b border-beige-border bg-beige/45 text-xs uppercase tracking-wider text-espresso-muted">
              <tr>
                <th className="px-5 py-3.5">Staff Member</th>
                <th className="px-5 py-3.5">Role</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5">Joined</th>
                <th className="px-5 py-3.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-beige-border/70">
              {staff.map((member) => (
                <tr key={member.id} className="hover:bg-ivory-soft">
                  <td className="px-5 py-3.5">
                    <p className="font-semibold text-espresso">
                      {member.fullName}
                      {member.id === currentUser?.id && (
                        <span className="ml-2 rounded-full bg-beige/80 px-2 py-0.5 text-[10px] font-medium text-espresso">
                          You
                        </span>
                      )}
                    </p>
                    <p className="text-xs text-espresso-muted">
                      {member.email}
                      {member.phone ? ` · ${member.phone}` : ''}
                    </p>
                  </td>
                  <td className="px-5 py-3.5">
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-espresso">
                      <ShieldCheck className="h-3.5 w-3.5 text-terracotta" />
                      {ROLE_LABELS[member.role] || member.role}
                    </span>
                  </td>
                  <td className="px-5 py-3.5">
                    <span
                      className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${
                        member.isActive
                          ? 'bg-sage-soft text-sage'
                          : 'bg-[#ECEAE7] text-status-maintenance'
                      }`}
                    >
                      {member.isActive ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td className="px-5 py-3.5 text-xs text-espresso-muted">
                    {formatDate(member.createdAt)}
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <button
                      type="button"
                      onClick={() => openEdit(member)}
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
        )}
      </div>

      <Modal
        open={modalOpen}
        onClose={() => !saving && setModalOpen(false)}
        title={editing ? `Edit ${editing.fullName}` : 'Add Staff Member'}
        size="md"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-espresso">Full Name</label>
              <input
                type="text"
                required
                value={form.fullName}
                onChange={(e) => setForm((p) => ({ ...p, fullName: e.target.value }))}
                className="sd-input"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-espresso">Phone</label>
              <input
                type="tel"
                value={form.phone}
                onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
                className="sd-input"
              />
            </div>
          </div>

          {!editing && (
            <div>
              <label className="mb-1.5 block text-sm font-medium text-espresso">Email</label>
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                className="sd-input"
              />
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-espresso">Role</label>
              <select
                value={form.role}
                onChange={(e) => setForm((p) => ({ ...p, role: e.target.value }))}
                className="sd-input"
              >
                <option value="ADMIN">Administrator</option>
                <option value="RECEPTIONIST">Receptionist / Manager</option>
                <option value="WAITER">Waiter / Steward</option>
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-espresso">
                {editing ? 'New Password (Optional)' : 'Password'}
              </label>
              <input
                type="password"
                required={!editing}
                minLength={editing ? 0 : 6}
                value={form.password}
                onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))}
                placeholder={editing ? 'Leave blank to keep current' : 'Min 6 characters'}
                className="sd-input"
              />
            </div>
          </div>

          {editing && editing.id !== currentUser?.id && (
            <label className="inline-flex items-center gap-2 text-sm text-espresso">
              <input
                type="checkbox"
                checked={form.isActive}
                onChange={(e) => setForm((p) => ({ ...p, isActive: e.target.checked }))}
                className="h-4 w-4 rounded border-beige-border text-sage focus:ring-sage"
              />
              Account is active (can sign in)
            </label>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="sd-btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="sd-btn-primary">
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Account'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export default StaffManagement;
