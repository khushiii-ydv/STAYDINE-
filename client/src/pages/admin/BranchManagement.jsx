import { useCallback, useEffect, useState } from 'react';
import { Building2, Plus, Pencil, GitBranch, Star } from 'lucide-react';
import { toast } from 'sonner';
import { orgService } from '../../services/orgService.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { getErrorMessage } from '../../services/api.js';
import { Loader } from '../../components/common/Loader.jsx';
import { Modal } from '../../components/common/Modal.jsx';
import { StatusBadge } from '../../components/common/StatusBadge.jsx';

export function BranchManagement() {
  const { refreshUser, hasPermission } = useAuth();
  const canManageBranches = hasPermission('branches.manage');
  const canManageOrg = hasPermission('organization.manage');

  const [overview, setOverview] = useState(null);
  const [branches, setBranches] = useState([]);
  const [loading, setLoading] = useState(true);

  const [orgForm, setOrgForm] = useState({ name: '', phone: '', address: '', businessType: 'BOTH' });
  const [savingOrg, setSavingOrg] = useState(false);

  const [branchModal, setBranchModal] = useState(false);
  const [editingBranch, setEditingBranch] = useState(null);
  const [branchForm, setBranchForm] = useState({
    name: '',
    code: '',
    phone: '',
    address: '',
    isDefault: false,
    isActive: true,
  });
  const [savingBranch, setSavingBranch] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [orgData, branchList] = await Promise.all([
        orgService.getOrganization(),
        orgService.getBranches({ includeInactive: true }),
      ]);
      setOverview(orgData);
      setBranches(branchList);
      setOrgForm({
        name: orgData.organization.name || '',
        phone: orgData.organization.phone || '',
        address: orgData.organization.address || '',
        businessType: orgData.organization.businessType || 'BOTH',
      });
    } catch (error) {
      toast.error(getErrorMessage(error, 'Failed to load organization & branches'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSaveOrg = async (event) => {
    event.preventDefault();
    setSavingOrg(true);
    try {
      await orgService.updateOrganization(orgForm);
      toast.success('Organization details updated');
      await refreshUser();
      loadData();
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not update organization'));
    } finally {
      setSavingOrg(false);
    }
  };

  const openCreateBranch = () => {
    setEditingBranch(null);
    setBranchForm({ name: '', code: '', phone: '', address: '', isDefault: false, isActive: true });
    setBranchModal(true);
  };

  const openEditBranch = (branch) => {
    setEditingBranch(branch);
    setBranchForm({
      name: branch.name,
      code: branch.code,
      phone: branch.phone || '',
      address: branch.address || '',
      isDefault: branch.isDefault,
      isActive: branch.isActive,
    });
    setBranchModal(true);
  };

  const handleSaveBranch = async (event) => {
    event.preventDefault();
    setSavingBranch(true);
    try {
      const payload = {
        name: branchForm.name,
        code: branchForm.code,
        phone: branchForm.phone.trim() || null,
        address: branchForm.address.trim() || null,
        isDefault: branchForm.isDefault,
        ...(editingBranch ? { isActive: branchForm.isActive } : {}),
      };
      if (editingBranch) {
        await orgService.updateBranch(editingBranch.id, payload);
        toast.success(`Branch "${branchForm.name}" updated`);
      } else {
        await orgService.createBranch(payload);
        toast.success(`Branch "${branchForm.name}" created`);
      }
      setBranchModal(false);
      await refreshUser();
      loadData();
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not save branch'));
    } finally {
      setSavingBranch(false);
    }
  };

  if (loading) return <Loader label="Loading organization & branches..." />;

  const plan = overview?.subscription?.plan;
  const usage = overview?.usage || {};

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-3xl text-espresso">Organization &amp; Branches</h2>
          <p className="mt-1 text-sm text-espresso-muted">
            Manage your business profile, subscription limits, and branch locations.
          </p>
        </div>
        {canManageBranches && (
          <button type="button" onClick={openCreateBranch} className="sd-btn-primary">
            <Plus className="h-4 w-4" />
            Add Branch
          </button>
        )}
      </div>

      {/* Subscription Plan & Usage */}
      {plan && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="sd-card px-5 py-4">
            <p className="text-xs text-espresso-muted">Current Plan</p>
            <div className="mt-1 flex items-center gap-2">
              <p className="text-lg font-semibold text-espresso">{plan.name}</p>
              <StatusBadge status={overview.subscription.status} />
            </div>
          </div>
          <div className="sd-card px-5 py-4">
            <p className="text-xs text-espresso-muted">Branches Used</p>
            <p className="mt-1 text-2xl font-semibold text-espresso">
              {usage.branches} <span className="text-sm font-normal text-espresso-muted">/ {plan.maxBranches}</span>
            </p>
          </div>
          <div className="sd-card px-5 py-4">
            <p className="text-xs text-espresso-muted">Active Staff</p>
            <p className="mt-1 text-2xl font-semibold text-espresso">
              {usage.staff} <span className="text-sm font-normal text-espresso-muted">/ {plan.maxStaff}</span>
            </p>
          </div>
          <div className="sd-card px-5 py-4">
            <p className="text-xs text-espresso-muted">Tables / Rooms</p>
            <p className="mt-1 text-2xl font-semibold text-espresso">
              {usage.tables} / {usage.rooms}
            </p>
          </div>
        </div>
      )}

      {/* Organization Profile */}
      {canManageOrg && (
        <form onSubmit={handleSaveOrg} className="sd-card p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-beige-border pb-3">
            <div className="flex items-center gap-2.5">
              <Building2 className="h-5 w-5 text-terracotta" />
              <h3 className="text-base font-semibold text-espresso">Business Profile</h3>
            </div>
            <StatusBadge status={overview?.organization?.status} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-espresso">Business Name</label>
              <input
                type="text"
                required
                value={orgForm.name}
                onChange={(e) => setOrgForm((p) => ({ ...p, name: e.target.value }))}
                className="sd-input"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-espresso">Business Type</label>
              <select
                value={orgForm.businessType}
                onChange={(e) => setOrgForm((p) => ({ ...p, businessType: e.target.value }))}
                className="sd-input"
              >
                <option value="RESTAURANT">Restaurant</option>
                <option value="HOTEL">Hotel / Lodging</option>
                <option value="BOTH">Both</option>
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-espresso">Phone</label>
              <input
                type="text"
                required
                value={orgForm.phone}
                onChange={(e) => setOrgForm((p) => ({ ...p, phone: e.target.value }))}
                className="sd-input"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-espresso">Address</label>
              <input
                type="text"
                required
                value={orgForm.address}
                onChange={(e) => setOrgForm((p) => ({ ...p, address: e.target.value }))}
                className="sd-input"
              />
            </div>
          </div>
          <div className="flex justify-end">
            <button type="submit" disabled={savingOrg} className="sd-btn-primary">
              {savingOrg ? 'Saving...' : 'Save Business Profile'}
            </button>
          </div>
        </form>
      )}

      {/* Branches Grid */}
      <section className="space-y-3">
        <h3 className="text-sm font-semibold uppercase tracking-wider text-espresso-muted flex items-center gap-2">
          <GitBranch className="h-4 w-4 text-terracotta" />
          Branches ({branches.length})
        </h3>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {branches.map((branch) => (
            <div key={branch.id} className="sd-card p-5 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-semibold text-espresso flex items-center gap-1.5">
                    {branch.name}
                    {branch.isDefault && (
                      <Star className="h-3.5 w-3.5 fill-terracotta text-terracotta" title="Default branch" />
                    )}
                  </p>
                  <p className="text-xs font-mono text-espresso-muted">{branch.code}</p>
                </div>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                    branch.isActive ? 'bg-sage-soft text-sage' : 'bg-[#ECEAE7] text-status-maintenance'
                  }`}
                >
                  {branch.isActive ? 'Active' : 'Inactive'}
                </span>
              </div>
              <div className="text-xs text-espresso-muted space-y-0.5">
                {branch.phone && <p>{branch.phone}</p>}
                {branch.address && <p>{branch.address}</p>}
              </div>
              <div className="flex items-center justify-between border-t border-beige-border pt-3 text-xs text-espresso-muted">
                <span>
                  {branch._count?.restaurantTables ?? 0} tables · {branch._count?.rooms ?? 0} rooms
                </span>
                {canManageBranches && (
                  <button
                    type="button"
                    onClick={() => openEditBranch(branch)}
                    className="inline-flex items-center gap-1 rounded-lg border border-beige-border bg-white px-2.5 py-1 text-xs font-medium text-espresso hover:bg-beige/60"
                  >
                    <Pencil className="h-3 w-3" /> Edit
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      <Modal
        open={branchModal}
        onClose={() => !savingBranch && setBranchModal(false)}
        title={editingBranch ? `Edit ${editingBranch.name}` : 'Create Branch'}
        size="sm"
      >
        <form onSubmit={handleSaveBranch} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-espresso">Branch Name</label>
            <input
              type="text"
              required
              value={branchForm.name}
              onChange={(e) => setBranchForm((p) => ({ ...p, name: e.target.value }))}
              placeholder="Downtown Bistro"
              className="sd-input"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-espresso">Branch Code</label>
              <input
                type="text"
                required
                value={branchForm.code}
                onChange={(e) => setBranchForm((p) => ({ ...p, code: e.target.value }))}
                placeholder="DTWN"
                className="sd-input font-mono uppercase"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-espresso">Phone</label>
              <input
                type="text"
                value={branchForm.phone}
                onChange={(e) => setBranchForm((p) => ({ ...p, phone: e.target.value }))}
                className="sd-input"
              />
            </div>
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-espresso">Address</label>
            <input
              type="text"
              value={branchForm.address}
              onChange={(e) => setBranchForm((p) => ({ ...p, address: e.target.value }))}
              className="sd-input"
            />
          </div>
          <div className="flex flex-wrap gap-4">
            <label className="inline-flex items-center gap-2 text-sm text-espresso">
              <input
                type="checkbox"
                checked={branchForm.isDefault}
                onChange={(e) => setBranchForm((p) => ({ ...p, isDefault: e.target.checked }))}
                className="h-4 w-4 rounded border-beige-border text-terracotta"
              />
              Default branch
            </label>
            {editingBranch && (
              <label className="inline-flex items-center gap-2 text-sm text-espresso">
                <input
                  type="checkbox"
                  checked={branchForm.isActive}
                  onChange={(e) => setBranchForm((p) => ({ ...p, isActive: e.target.checked }))}
                  className="h-4 w-4 rounded border-beige-border text-sage"
                />
                Active
              </label>
            )}
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setBranchModal(false)} className="sd-btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={savingBranch} className="sd-btn-primary">
              {savingBranch ? 'Saving...' : editingBranch ? 'Save Changes' : 'Create Branch'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export default BranchManagement;
