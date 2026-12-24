import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Search,
  Plus,
  CheckCircle2,
  XCircle,
  Ban,
  RotateCcw,
  Eye,
  RefreshCw,
} from 'lucide-react';
import { toast } from 'sonner';
import { platformService } from '../../services/platformService.js';
import { getErrorMessage } from '../../services/api.js';
import { formatDate } from '../../utils/dateUtils.js';
import { Loader } from '../../components/common/Loader.jsx';
import { Modal } from '../../components/common/Modal.jsx';
import { StatusBadge } from '../../components/common/StatusBadge.jsx';

export function PlatformOrganizations() {
  const [organizations, setOrganizations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');

  const [reasonModal, setReasonModal] = useState(null); // { mode: 'reject'|'suspend', org }
  const [reason, setReason] = useState('');

  const [onboardModal, setOnboardModal] = useState(false);
  const [onboardForm, setOnboardForm] = useState({
    ownerFullName: '',
    businessName: '',
    businessType: 'BOTH',
    businessEmail: '',
    phone: '',
    address: '',
    password: '',
    status: 'APPROVED',
    planCode: 'FREE_TRIAL',
  });
  const [submitting, setSubmitting] = useState(false);

  const loadOrganizations = useCallback(async () => {
    setLoading(true);
    try {
      const { organizations: data } = await platformService.getOrganizations({
        search: search.trim() || undefined,
        status: statusFilter || undefined,
        businessType: typeFilter || undefined,
        limit: 50,
      });
      setOrganizations(data);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Failed to load organizations'));
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, typeFilter]);

  useEffect(() => {
    const timer = setTimeout(loadOrganizations, 200);
    return () => clearTimeout(timer);
  }, [loadOrganizations]);

  const handleApprove = async (org) => {
    setSubmitting(true);
    try {
      await platformService.approveOrganization(org.id);
      toast.success(`"${org.name}" approved!`);
      loadOrganizations();
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not approve organization'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleReactivate = async (org) => {
    setSubmitting(true);
    try {
      await platformService.reactivateOrganization(org.id);
      toast.success(`"${org.name}" reactivated!`);
      loadOrganizations();
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not reactivate organization'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleReasonSubmit = async (event) => {
    event.preventDefault();
    if (!reasonModal) return;
    setSubmitting(true);
    try {
      if (reasonModal.mode === 'reject') {
        await platformService.rejectOrganization(reasonModal.org.id, reason.trim());
        toast.success(`"${reasonModal.org.name}" rejected`);
      } else {
        await platformService.suspendOrganization(reasonModal.org.id, reason.trim());
        toast.success(`"${reasonModal.org.name}" suspended`);
      }
      setReasonModal(null);
      setReason('');
      loadOrganizations();
    } catch (error) {
      toast.error(getErrorMessage(error, 'Action failed'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleManualOnboard = async (event) => {
    event.preventDefault();
    setSubmitting(true);
    try {
      await platformService.manualOnboard(onboardForm);
      toast.success(`Onboarded "${onboardForm.businessName}"`);
      setOnboardModal(false);
      setOnboardForm({
        ownerFullName: '',
        businessName: '',
        businessType: 'BOTH',
        businessEmail: '',
        phone: '',
        address: '',
        password: '',
        status: 'APPROVED',
        planCode: 'FREE_TRIAL',
      });
      loadOrganizations();
    } catch (error) {
      toast.error(getErrorMessage(error, 'Manual onboarding failed'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-3xl text-espresso">Organizations</h2>
          <p className="mt-1 text-sm text-espresso-muted">
            Review registrations, approve or reject applications, suspend/reactivate tenants, or
            manually onboard a business.
          </p>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={loadOrganizations} className="sd-btn-secondary">
            <RefreshCw className="h-4 w-4" />
          </button>
          <button type="button" onClick={() => setOnboardModal(true)} className="sd-btn-primary">
            <Plus className="h-4 w-4" />
            Onboard Business
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="sd-panel grid gap-3 p-3.5 md:grid-cols-4">
        <div className="relative md:col-span-2">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-espresso-light" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search business name, email, phone..."
            className="sd-input pl-9"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="sd-input"
        >
          <option value="">All Statuses</option>
          <option value="PENDING">Pending</option>
          <option value="APPROVED">Approved</option>
          <option value="REJECTED">Rejected</option>
          <option value="SUSPENDED">Suspended</option>
        </select>
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="sd-input"
        >
          <option value="">All Business Types</option>
          <option value="RESTAURANT">Restaurant</option>
          <option value="HOTEL">Hotel</option>
          <option value="BOTH">Both</option>
        </select>
      </div>

      {/* Table */}
      <div className="sd-card overflow-x-auto">
        {loading ? (
          <Loader label="Loading organizations..." />
        ) : organizations.length === 0 ? (
          <div className="p-10 text-center text-sm text-espresso-muted">
            No organizations match the current filters.
          </div>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="border-b border-beige-border bg-beige/45 text-xs uppercase tracking-wider text-espresso-muted">
              <tr>
                <th className="px-5 py-3.5">Organization</th>
                <th className="px-5 py-3.5">Type</th>
                <th className="px-5 py-3.5">Plan</th>
                <th className="px-5 py-3.5 text-center">Branches / Staff</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5">Created</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-beige-border/70">
              {organizations.map((org) => (
                <tr key={org.id} className="hover:bg-ivory-soft">
                  <td className="px-5 py-3.5">
                    <Link
                      to={`/platform/organizations/${org.id}`}
                      className="font-semibold text-espresso hover:text-terracotta"
                    >
                      {org.name}
                    </Link>
                    <p className="text-xs text-espresso-muted">{org.email}</p>
                  </td>
                  <td className="px-5 py-3.5 text-xs font-medium text-espresso">
                    {org.businessType}
                  </td>
                  <td className="px-5 py-3.5 text-xs text-espresso-muted">
                    {org.currentSubscription?.plan?.name || '—'}
                  </td>
                  <td className="px-5 py-3.5 text-center text-xs text-espresso-muted">
                    {org._count?.branches ?? 0} / {org._count?.memberships ?? 0}
                  </td>
                  <td className="px-5 py-3.5">
                    <StatusBadge status={org.status} />
                  </td>
                  <td className="px-5 py-3.5 text-xs text-espresso-muted">
                    {formatDate(org.createdAt)}
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      {org.status === 'PENDING' && (
                        <>
                          <button
                            type="button"
                            disabled={submitting}
                            onClick={() => handleApprove(org)}
                            className="inline-flex items-center gap-1 rounded-lg bg-sage-soft px-2.5 py-1.5 text-xs font-medium text-sage hover:bg-sage hover:text-ivory"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setReason('');
                              setReasonModal({ mode: 'reject', org });
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-beige-border bg-white px-2 py-1.5 text-xs text-status-cancelled hover:bg-[#F5E4E4]"
                          >
                            <XCircle className="h-3.5 w-3.5" /> Reject
                          </button>
                        </>
                      )}
                      {org.status === 'APPROVED' && (
                        <button
                          type="button"
                          onClick={() => {
                            setReason('');
                            setReasonModal({ mode: 'suspend', org });
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-beige-border bg-white px-2 py-1.5 text-xs text-status-occupied hover:bg-terracotta-soft"
                        >
                          <Ban className="h-3.5 w-3.5" /> Suspend
                        </button>
                      )}
                      {(org.status === 'SUSPENDED' || org.status === 'REJECTED') && (
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={() => handleReactivate(org)}
                          className="inline-flex items-center gap-1 rounded-lg bg-sage-soft px-2.5 py-1.5 text-xs font-medium text-sage hover:bg-sage hover:text-ivory"
                        >
                          <RotateCcw className="h-3.5 w-3.5" /> Reactivate
                        </button>
                      )}
                      <Link
                        to={`/platform/organizations/${org.id}`}
                        className="rounded-lg border border-beige-border bg-white p-1.5 text-espresso hover:bg-beige/60"
                        title="View details"
                      >
                        <Eye className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Reject / Suspend Modal */}
      <Modal
        open={Boolean(reasonModal)}
        onClose={() => !submitting && setReasonModal(null)}
        title={
          reasonModal?.mode === 'reject'
            ? `Reject "${reasonModal?.org?.name}"`
            : `Suspend "${reasonModal?.org?.name}"`
        }
        size="sm"
      >
        <form onSubmit={handleReasonSubmit} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-espresso">Reason</label>
            <textarea
              rows={3}
              required
              minLength={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Explain clearly for the business owner and audit log..."
              className="sd-input"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setReasonModal(null)} className="sd-btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={submitting} className="sd-btn-primary">
              {submitting
                ? 'Saving...'
                : reasonModal?.mode === 'reject'
                ? 'Confirm Rejection'
                : 'Confirm Suspension'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Manual Onboard Modal */}
      <Modal
        open={onboardModal}
        onClose={() => !submitting && setOnboardModal(false)}
        title="Manually Onboard Business"
        size="lg"
      >
        <form onSubmit={handleManualOnboard} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-espresso">Owner Name</label>
              <input
                type="text"
                required
                value={onboardForm.ownerFullName}
                onChange={(e) => setOnboardForm((p) => ({ ...p, ownerFullName: e.target.value }))}
                className="sd-input"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-espresso">Business Name</label>
              <input
                type="text"
                required
                value={onboardForm.businessName}
                onChange={(e) => setOnboardForm((p) => ({ ...p, businessName: e.target.value }))}
                className="sd-input"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-espresso">Business Email</label>
              <input
                type="email"
                required
                value={onboardForm.businessEmail}
                onChange={(e) => setOnboardForm((p) => ({ ...p, businessEmail: e.target.value }))}
                className="sd-input"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-espresso">Phone</label>
              <input
                type="tel"
                required
                value={onboardForm.phone}
                onChange={(e) => setOnboardForm((p) => ({ ...p, phone: e.target.value }))}
                className="sd-input"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-espresso">Address</label>
            <input
              type="text"
              required
              value={onboardForm.address}
              onChange={(e) => setOnboardForm((p) => ({ ...p, address: e.target.value }))}
              className="sd-input"
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-espresso">Business Type</label>
              <select
                value={onboardForm.businessType}
                onChange={(e) => setOnboardForm((p) => ({ ...p, businessType: e.target.value }))}
                className="sd-input"
              >
                <option value="BOTH">Both</option>
                <option value="RESTAURANT">Restaurant</option>
                <option value="HOTEL">Hotel</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-espresso">Plan</label>
              <select
                value={onboardForm.planCode}
                onChange={(e) => setOnboardForm((p) => ({ ...p, planCode: e.target.value }))}
                className="sd-input"
              >
                <option value="FREE_TRIAL">Free Trial</option>
                <option value="BASIC">Basic</option>
                <option value="PROFESSIONAL">Professional</option>
                <option value="ENTERPRISE">Enterprise</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-espresso">Initial Status</label>
              <select
                value={onboardForm.status}
                onChange={(e) => setOnboardForm((p) => ({ ...p, status: e.target.value }))}
                className="sd-input"
              >
                <option value="APPROVED">Approved</option>
                <option value="PENDING">Pending</option>
              </select>
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-espresso">
              Temporary Owner Password
            </label>
            <input
              type="password"
              required
              minLength={8}
              value={onboardForm.password}
              onChange={(e) => setOnboardForm((p) => ({ ...p, password: e.target.value }))}
              className="sd-input"
              placeholder="Min 8 characters"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setOnboardModal(false)} className="sd-btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={submitting} className="sd-btn-primary">
              {submitting ? 'Onboarding...' : 'Create Organization'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export default PlatformOrganizations;
