import { useCallback, useEffect, useState } from 'react';
import { Pencil } from 'lucide-react';
import { toast } from 'sonner';
import { platformService } from '../../services/platformService.js';
import { getErrorMessage } from '../../services/api.js';
import { formatCurrency } from '../../utils/formatCurrency.js';
import { formatDate } from '../../utils/dateUtils.js';
import { Loader } from '../../components/common/Loader.jsx';
import { Modal } from '../../components/common/Modal.jsx';
import { StatusBadge } from '../../components/common/StatusBadge.jsx';

export function PlatformSubscriptions() {
  const [data, setData] = useState({ plans: [], subscriptions: [] });
  const [loading, setLoading] = useState(true);
  const [editTarget, setEditTarget] = useState(null);
  const [form, setForm] = useState({ planCode: 'BASIC', status: 'ACTIVE', notes: '' });
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const result = await platformService.getSubscriptions();
      setData(result);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Failed to load subscriptions'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSave = async (event) => {
    event.preventDefault();
    if (!editTarget) return;
    setSaving(true);
    try {
      await platformService.updateSubscription(editTarget.organizationId, {
        planCode: form.planCode,
        status: form.status,
        notes: form.notes.trim() || null,
      });
      toast.success(`Updated subscription for ${editTarget.organization?.name}`);
      setEditTarget(null);
      loadData();
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not update subscription'));
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <Loader label="Loading subscription plans..." />;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-3xl text-espresso">Subscriptions &amp; Plans</h2>
        <p className="mt-1 text-sm text-espresso-muted">
          Manage SaaS tiers and organization subscription assignments (payment gateway ready for
          future integration).
        </p>
      </div>

      {/* Plans Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {data.plans.map((plan) => (
          <div key={plan.id} className="sd-card p-5 space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-terracotta">
              {plan.code.replace('_', ' ')}
            </p>
            <h3 className="font-display text-2xl text-espresso">{plan.name}</h3>
            <p className="text-lg font-semibold text-espresso">
              {formatCurrency(plan.monthlyPrice)}
              <span className="text-xs font-normal text-espresso-muted"> / month</span>
            </p>
            <p className="text-xs text-espresso-muted">{plan.description}</p>
            <div className="border-t border-beige-border pt-2 text-xs text-espresso-muted space-y-0.5">
              <p>Branches: up to {plan.maxBranches}</p>
              <p>Staff: up to {plan.maxStaff}</p>
              <p>Tables / Rooms: {plan.maxTables} / {plan.maxRooms}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Organization Subscriptions Table */}
      <div className="sd-card overflow-x-auto">
        <div className="border-b border-beige-border px-5 py-3.5">
          <h3 className="text-sm font-semibold text-espresso">Organization Subscriptions</h3>
        </div>
        <table className="w-full text-left text-sm">
          <thead className="border-b border-beige-border bg-beige/45 text-xs uppercase tracking-wider text-espresso-muted">
            <tr>
              <th className="px-5 py-3">Organization</th>
              <th className="px-5 py-3">Plan</th>
              <th className="px-5 py-3">Status</th>
              <th className="px-5 py-3">Started</th>
              <th className="px-5 py-3">Trial Ends</th>
              <th className="px-5 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-beige-border/70">
            {data.subscriptions.map((sub) => (
              <tr key={sub.id} className="hover:bg-ivory-soft">
                <td className="px-5 py-3.5">
                  <p className="font-semibold text-espresso">{sub.organization?.name}</p>
                  <p className="text-xs text-espresso-muted">{sub.organization?.email}</p>
                </td>
                <td className="px-5 py-3.5 font-medium text-espresso">{sub.plan?.name}</td>
                <td className="px-5 py-3.5">
                  <StatusBadge status={sub.status} />
                </td>
                <td className="px-5 py-3.5 text-xs text-espresso-muted">
                  {formatDate(sub.startDate)}
                </td>
                <td className="px-5 py-3.5 text-xs text-espresso-muted">
                  {formatDate(sub.trialEndsAt)}
                </td>
                <td className="px-5 py-3.5 text-right">
                  <button
                    type="button"
                    onClick={() => {
                      setEditTarget(sub);
                      setForm({
                        planCode: sub.plan?.code || 'BASIC',
                        status: sub.status,
                        notes: sub.notes || '',
                      });
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-beige-border bg-white px-2.5 py-1.5 text-xs font-medium text-espresso hover:bg-beige/60"
                  >
                    <Pencil className="h-3.5 w-3.5" /> Update
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal
        open={Boolean(editTarget)}
        onClose={() => !saving && setEditTarget(null)}
        title={`Update Plan · ${editTarget?.organization?.name || ''}`}
        size="sm"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-espresso">Plan</label>
            <select
              value={form.planCode}
              onChange={(e) => setForm((p) => ({ ...p, planCode: e.target.value }))}
              className="sd-input"
            >
              {data.plans.map((p) => (
                <option key={p.code} value={p.code}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-espresso">Status</label>
            <select
              value={form.status}
              onChange={(e) => setForm((p) => ({ ...p, status: e.target.value }))}
              className="sd-input"
            >
              <option value="TRIALING">Trialing</option>
              <option value="ACTIVE">Active</option>
              <option value="PAST_DUE">Past Due</option>
              <option value="CANCELLED">Cancelled</option>
              <option value="EXPIRED">Expired</option>
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-espresso">Notes</label>
            <input
              type="text"
              value={form.notes}
              onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
              className="sd-input"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setEditTarget(null)} className="sd-btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="sd-btn-primary">
              {saving ? 'Saving...' : 'Save Subscription'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export default PlatformSubscriptions;
