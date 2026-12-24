import { useCallback, useEffect, useState } from 'react';
import {
  UserPlus,
  MailPlus,
  Pencil,
  Search,
  ShieldCheck,
  RefreshCw,
  Trash2,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { staffService } from '../../services/staffService.js';
import { orgService } from '../../services/orgService.js';
import { getErrorMessage } from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { formatDate } from '../../utils/dateUtils.js';
import { Loader } from '../../components/common/Loader.jsx';
import { Modal } from '../../components/common/Modal.jsx';
import { ConfirmDialog } from '../../components/common/ConfirmDialog.jsx';
import { StatusBadge } from '../../components/common/StatusBadge.jsx';

export function StaffManagement() {
  const { user: currentUser } = useAuth();
  const [tab, setTab] = useState('MEMBERS'); // 'MEMBERS' | 'INVITATIONS'

  const [staff, setStaff] = useState([]);
  const [invitations, setInvitations] = useState([]);
  const [roles, setRoles] = useState([]);
  const [branches, setBranches] = useState([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');

  const [staffModal, setStaffModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [staffForm, setStaffForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    roleKey: 'WAITER',
    allBranches: false,
    branchIds: [],
    password: '',
    isActive: true,
  });

  const [inviteModal, setInviteModal] = useState(false);
  const [inviteForm, setInviteForm] = useState({
    fullName: '',
    email: '',
    roleKey: 'WAITER',
    allBranches: false,
    branchIds: [],
  });

  const [removeTarget, setRemoveTarget] = useState(null);
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [staffData, inviteData, roleData, branchData] = await Promise.all([
        staffService.getStaff({
          search: search.trim() || undefined,
          roleKey: roleFilter || undefined,
        }),
        staffService.getInvitations(),
        staffService.getRoles(),
        orgService.getBranches(),
      ]);
      setStaff(staffData);
      setInvitations(inviteData);
      setRoles(roleData);
      setBranches(branchData);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Failed to load staff data'));
    } finally {
      setLoading(false);
    }
  }, [search, roleFilter]);

  useEffect(() => {
    const timer = setTimeout(loadData, 200);
    return () => clearTimeout(timer);
  }, [loadData]);

  const toggleBranch = (setter, branchId) => {
    setter((prev) => {
      const exists = prev.branchIds.includes(branchId);
      return {
        ...prev,
        branchIds: exists
          ? prev.branchIds.filter((id) => id !== branchId)
          : [...prev.branchIds, branchId],
      };
    });
  };

  const openCreateStaff = () => {
    setEditing(null);
    setStaffForm({
      fullName: '',
      email: '',
      phone: '',
      roleKey: 'WAITER',
      allBranches: false,
      branchIds: branches[0] ? [branches[0].id] : [],
      password: '',
      isActive: true,
    });
    setStaffModal(true);
  };

  const openEditStaff = (member) => {
    setEditing(member);
    setStaffForm({
      fullName: member.fullName,
      email: member.email,
      phone: member.phone || '',
      roleKey: member.roleKey || 'WAITER',
      allBranches: Boolean(member.allBranches),
      branchIds: (member.branches || []).map((b) => b.id),
      password: '',
      isActive: member.membershipActive ?? member.isActive,
    });
    setStaffModal(true);
  };

  const handleSaveStaff = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        const payload = {
          fullName: staffForm.fullName,
          phone: staffForm.phone.trim() || null,
          roleKey: staffForm.roleKey,
          allBranches: staffForm.allBranches,
          branchIds: staffForm.branchIds,
          isActive: staffForm.isActive,
        };
        if (staffForm.password.trim()) {
          payload.password = staffForm.password.trim();
        }
        await staffService.updateStaff(editing.membershipId || editing.id, payload);
        toast.success(`Updated ${staffForm.fullName}`);
      } else {
        await staffService.createStaff({
          fullName: staffForm.fullName,
          email: staffForm.email,
          phone: staffForm.phone.trim() || null,
          roleKey: staffForm.roleKey,
          allBranches: staffForm.allBranches,
          branchIds: staffForm.branchIds,
          password: staffForm.password,
        });
        toast.success(`Added ${staffForm.fullName}`);
      }
      setStaffModal(false);
      loadData();
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not save staff member'));
    } finally {
      setSaving(false);
    }
  };

  const openInviteModal = () => {
    setInviteForm({
      fullName: '',
      email: '',
      roleKey: 'WAITER',
      allBranches: false,
      branchIds: branches[0] ? [branches[0].id] : [],
    });
    setInviteModal(true);
  };

  const handleSendInvite = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      await staffService.inviteStaff(inviteForm);
      toast.success(`Invitation sent to ${inviteForm.email}`);
      setInviteModal(false);
      setTab('INVITATIONS');
      loadData();
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not send invitation'));
    } finally {
      setSaving(false);
    }
  };

  const handleResendInvite = async (inv) => {
    try {
      await staffService.resendInvitation(inv.id);
      toast.success(`Invitation resent to ${inv.email}`);
      loadData();
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not resend invitation'));
    }
  };

  const handleRevokeInvite = async (inv) => {
    try {
      await staffService.revokeInvitation(inv.id);
      toast.success(`Invitation revoked for ${inv.email}`);
      loadData();
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not revoke invitation'));
    }
  };

  const handleRemoveMember = async () => {
    if (!removeTarget) return;
    setSaving(true);
    try {
      await staffService.removeMember(removeTarget.membershipId || removeTarget.id);
      toast.success(`Removed ${removeTarget.fullName} from organization`);
      setRemoveTarget(null);
      loadData();
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not remove member'));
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
            Add employees directly or send secure email invitations with role and branch-level
            access.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={openInviteModal} className="sd-btn-secondary">
            <MailPlus className="h-4 w-4" />
            Invite Staff
          </button>
          <button type="button" onClick={openCreateStaff} className="sd-btn-primary">
            <UserPlus className="h-4 w-4" />
            Add Staff
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setTab('MEMBERS')}
          className={`rounded-xl px-4 py-2 text-xs font-semibold transition-colors ${
            tab === 'MEMBERS'
              ? 'bg-terracotta text-ivory shadow-soft'
              : 'border border-beige-border bg-white text-espresso-muted hover:text-espresso'
          }`}
        >
          Team Members ({staff.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('INVITATIONS')}
          className={`rounded-xl px-4 py-2 text-xs font-semibold transition-colors ${
            tab === 'INVITATIONS'
              ? 'bg-terracotta text-ivory shadow-soft'
              : 'border border-beige-border bg-white text-espresso-muted hover:text-espresso'
          }`}
        >
          Invitations ({invitations.length})
        </button>
      </div>

      {tab === 'MEMBERS' ? (
        <>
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
              {roles.map((r) => (
                <option key={r.key} value={r.key}>
                  {r.name}
                </option>
              ))}
            </select>
          </div>

          <div className="sd-card overflow-x-auto">
            {loading ? (
              <Loader label="Loading staff directory..." />
            ) : staff.length === 0 ? (
              <div className="p-10 text-center text-sm text-espresso-muted">
                No staff members match your filters.
              </div>
            ) : (
              <table className="w-full text-left text-sm">
                <thead className="border-b border-beige-border bg-beige/45 text-xs uppercase tracking-wider text-espresso-muted">
                  <tr>
                    <th className="px-5 py-3.5">Staff Member</th>
                    <th className="px-5 py-3.5">Role</th>
                    <th className="px-5 py-3.5">Branch Access</th>
                    <th className="px-5 py-3.5">Status</th>
                    <th className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-beige-border/70">
                  {staff.map((member) => (
                    <tr key={member.membershipId || member.id} className="hover:bg-ivory-soft">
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
                          {member.roleName || member.roleKey}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-xs text-espresso-muted">
                        {member.allBranches
                          ? 'All Branches'
                          : (member.branches || []).map((b) => b.name).join(', ') || '—'}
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
                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditStaff(member)}
                            className="inline-flex items-center gap-1 rounded-lg border border-beige-border bg-white px-2.5 py-1.5 text-xs font-medium text-espresso hover:bg-beige/60"
                          >
                            <Pencil className="h-3.5 w-3.5" /> Edit
                          </button>
                          {member.id !== currentUser?.id && (
                            <button
                              type="button"
                              onClick={() => setRemoveTarget(member)}
                              className="rounded-lg border border-beige-border bg-white p-1.5 text-status-cancelled hover:bg-[#F5E4E4]"
                              title="Remove from organization"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </>
      ) : (
        <div className="sd-card overflow-x-auto">
          {invitations.length === 0 ? (
            <div className="p-10 text-center text-sm text-espresso-muted">
              No invitations sent yet. Click <strong>Invite Staff</strong> to invite team members by
              email.
            </div>
          ) : (
            <table className="w-full text-left text-sm">
              <thead className="border-b border-beige-border bg-beige/45 text-xs uppercase tracking-wider text-espresso-muted">
                <tr>
                  <th className="px-5 py-3.5">Invitee</th>
                  <th className="px-5 py-3.5">Role</th>
                  <th className="px-5 py-3.5">Branches</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5">Expires</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-beige-border/70">
                {invitations.map((inv) => (
                  <tr key={inv.id} className="hover:bg-ivory-soft">
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-espresso">{inv.fullName}</p>
                      <p className="text-xs text-espresso-muted">{inv.email}</p>
                    </td>
                    <td className="px-5 py-3.5 text-xs font-medium text-espresso">
                      {inv.role?.name}
                    </td>
                    <td className="px-5 py-3.5 text-xs text-espresso-muted">
                      {inv.allBranches
                        ? 'All Branches'
                        : (inv.branches || []).map((b) => b.name).join(', ') || '—'}
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusBadge status={inv.status} />
                    </td>
                    <td className="px-5 py-3.5 text-xs text-espresso-muted">
                      {formatDate(inv.expiresAt)}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      {inv.status === 'PENDING' || inv.status === 'EXPIRED' ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleResendInvite(inv)}
                            className="inline-flex items-center gap-1 rounded-lg border border-beige-border bg-white px-2.5 py-1.5 text-xs font-medium text-espresso hover:bg-beige/60"
                          >
                            <RefreshCw className="h-3 w-3" /> Resend
                          </button>
                          {inv.status === 'PENDING' && (
                            <button
                              type="button"
                              onClick={() => handleRevokeInvite(inv)}
                              className="inline-flex items-center gap-1 rounded-lg border border-beige-border bg-white px-2.5 py-1.5 text-xs font-medium text-status-cancelled hover:bg-[#F5E4E4]"
                            >
                              <XCircle className="h-3 w-3" /> Revoke
                            </button>
                          )}
                        </div>
                      ) : (
                        <span className="text-xs text-espresso-light">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* Add / Edit Staff Modal */}
      <Modal
        open={staffModal}
        onClose={() => !saving && setStaffModal(false)}
        title={editing ? `Edit ${editing.fullName}` : 'Add Staff Member'}
        size="md"
      >
        <form onSubmit={handleSaveStaff} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-espresso">Full Name</label>
              <input
                type="text"
                required
                value={staffForm.fullName}
                onChange={(e) => setStaffForm((p) => ({ ...p, fullName: e.target.value }))}
                className="sd-input"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-espresso">Phone</label>
              <input
                type="tel"
                value={staffForm.phone}
                onChange={(e) => setStaffForm((p) => ({ ...p, phone: e.target.value }))}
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
                value={staffForm.email}
                onChange={(e) => setStaffForm((p) => ({ ...p, email: e.target.value }))}
                className="sd-input"
              />
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-espresso">Role</label>
              <select
                value={staffForm.roleKey}
                onChange={(e) => setStaffForm((p) => ({ ...p, roleKey: e.target.value }))}
                className="sd-input"
              >
                {roles.map((r) => (
                  <option key={r.key} value={r.key}>
                    {r.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-espresso">
                {editing ? 'New Password (Optional)' : 'Password'}
              </label>
              <input
                type="password"
                required={!editing}
                minLength={editing ? 0 : 8}
                value={staffForm.password}
                onChange={(e) => setStaffForm((p) => ({ ...p, password: e.target.value }))}
                placeholder={editing ? 'Leave blank to keep' : 'Min 8 characters'}
                className="sd-input"
              />
            </div>
          </div>

          <div className="sd-panel p-3.5 space-y-2">
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-espresso">
              <input
                type="checkbox"
                checked={staffForm.allBranches}
                onChange={(e) => setStaffForm((p) => ({ ...p, allBranches: e.target.checked }))}
                className="h-4 w-4 rounded border-beige-border text-terracotta"
              />
              Grant access to all organization branches
            </label>
            {!staffForm.allBranches && branches.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-1">
                {branches.map((b) => (
                  <label
                    key={b.id}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-beige-border bg-white px-2.5 py-1.5 text-xs text-espresso"
                  >
                    <input
                      type="checkbox"
                      checked={staffForm.branchIds.includes(b.id)}
                      onChange={() => toggleBranch(setStaffForm, b.id)}
                      className="h-3.5 w-3.5 rounded text-terracotta"
                    />
                    {b.name}
                  </label>
                ))}
              </div>
            )}
          </div>

          {editing && editing.id !== currentUser?.id && (
            <label className="inline-flex items-center gap-2 text-sm text-espresso">
              <input
                type="checkbox"
                checked={staffForm.isActive}
                onChange={(e) => setStaffForm((p) => ({ ...p, isActive: e.target.checked }))}
                className="h-4 w-4 rounded border-beige-border text-sage"
              />
              Active membership
            </label>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setStaffModal(false)} className="sd-btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="sd-btn-primary">
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Add Staff'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Invite Staff Modal */}
      <Modal
        open={inviteModal}
        onClose={() => !saving && setInviteModal(false)}
        title="Invite Staff Member"
        subtitle="Sends a secure, single-use invitation link valid for 7 days"
        size="md"
      >
        <form onSubmit={handleSendInvite} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-espresso">Full Name</label>
              <input
                type="text"
                required
                value={inviteForm.fullName}
                onChange={(e) => setInviteForm((p) => ({ ...p, fullName: e.target.value }))}
                className="sd-input"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-espresso">Email</label>
              <input
                type="email"
                required
                value={inviteForm.email}
                onChange={(e) => setInviteForm((p) => ({ ...p, email: e.target.value }))}
                className="sd-input"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-espresso">Assigned Role</label>
            <select
              value={inviteForm.roleKey}
              onChange={(e) => setInviteForm((p) => ({ ...p, roleKey: e.target.value }))}
              className="sd-input"
            >
              {roles.map((r) => (
                <option key={r.key} value={r.key}>
                  {r.name}
                </option>
              ))}
            </select>
          </div>

          <div className="sd-panel p-3.5 space-y-2">
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-espresso">
              <input
                type="checkbox"
                checked={inviteForm.allBranches}
                onChange={(e) => setInviteForm((p) => ({ ...p, allBranches: e.target.checked }))}
                className="h-4 w-4 rounded border-beige-border text-terracotta"
              />
              All organization branches
            </label>
            {!inviteForm.allBranches && branches.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-1">
                {branches.map((b) => (
                  <label
                    key={b.id}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-beige-border bg-white px-2.5 py-1.5 text-xs text-espresso"
                  >
                    <input
                      type="checkbox"
                      checked={inviteForm.branchIds.includes(b.id)}
                      onChange={() => toggleBranch(setInviteForm, b.id)}
                      className="h-3.5 w-3.5 rounded text-terracotta"
                    />
                    {b.name}
                  </label>
                ))}
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setInviteModal(false)} className="sd-btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="sd-btn-primary">
              <MailPlus className="h-4 w-4" />
              {saving ? 'Sending...' : 'Send Invitation'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(removeTarget)}
        onClose={() => setRemoveTarget(null)}
        onConfirm={handleRemoveMember}
        loading={saving}
        variant="danger"
        title={`Remove ${removeTarget?.fullName || ''}?`}
        message="This removes the user's membership from your organization without deleting their global account or historical audit records."
        confirmLabel="Remove Member"
      />
    </div>
  );
}

export default StaffManagement;
