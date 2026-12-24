import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, RotateCcw } from 'lucide-react';
import { toast } from 'sonner';
import { platformService } from '../../services/platformService.js';
import { getErrorMessage } from '../../services/api.js';
import { formatDate, formatDateTime } from '../../utils/dateUtils.js';
import { Loader } from '../../components/common/Loader.jsx';
import { StatusBadge } from '../../components/common/StatusBadge.jsx';

export function PlatformOrganizationDetails() {
  const { id } = useParams();
  const [org, setOrg] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const loadOrg = useCallback(async () => {
    setLoading(true);
    try {
      const data = await platformService.getOrganizationById(id);
      setOrg(data);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not load organization details'));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadOrg();
  }, [loadOrg]);

  const handleAction = async (action) => {
    setBusy(true);
    try {
      if (action === 'approve') await platformService.approveOrganization(id);
      if (action === 'reactivate') await platformService.reactivateOrganization(id);
      toast.success('Organization updated');
      loadOrg();
    } catch (error) {
      toast.error(getErrorMessage(error, 'Action failed'));
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <Loader label="Loading organization profile..." />;
  if (!org) {
    return (
      <div className="sd-card p-8 text-center">
        <p className="text-sm text-espresso-muted mb-4">Organization not found.</p>
        <Link to="/platform/organizations" className="sd-btn-primary">
          Back to Organizations
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <Link
            to="/platform/organizations"
            className="mt-1 flex h-9 w-9 items-center justify-center rounded-xl border border-beige-border bg-white text-espresso hover:bg-beige/60"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-3xl text-espresso">{org.name}</h2>
              <StatusBadge status={org.status} />
            </div>
            <p className="text-sm text-espresso-muted">
              {org.businessType} · {org.email} · {org.phone}
            </p>
          </div>
        </div>

        <div className="flex gap-2">
          {org.status === 'PENDING' && (
            <button
              type="button"
              disabled={busy}
              onClick={() => handleAction('approve')}
              className="sd-btn-primary"
            >
              <CheckCircle2 className="h-4 w-4" /> Approve
            </button>
          )}
          {(org.status === 'SUSPENDED' || org.status === 'REJECTED') && (
            <button
              type="button"
              disabled={busy}
              onClick={() => handleAction('reactivate')}
              className="sd-btn-primary"
            >
              <RotateCcw className="h-4 w-4" /> Reactivate
            </button>
          )}
        </div>
      </div>

      <div className="sd-card p-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4 text-sm">
        <div>
          <p className="text-xs uppercase tracking-wider text-espresso-muted">Owner</p>
          <p className="mt-1 font-semibold text-espresso">{org.owner?.fullName || '—'}</p>
          <p className="text-xs text-espresso-muted">{org.owner?.email}</p>
        </div>
        <div>
          <p className="text-xs uppercase tracking-wider text-espresso-muted">Address</p>
          <p className="mt-1 text-espresso">{org.address}</p>
        </div>
        <div>
          <p className="text-xs uppercase tracking-wider text-espresso-muted">Subscription</p>
          <p className="mt-1 font-semibold text-espresso">
            {org.subscriptions?.[0]?.plan?.name || 'None'}
          </p>
          {org.subscriptions?.[0] && (
            <StatusBadge status={org.subscriptions[0].status} className="mt-1" />
          )}
        </div>
        <div>
          <p className="text-xs uppercase tracking-wider text-espresso-muted">Registered</p>
          <p className="mt-1 text-espresso">{formatDate(org.createdAt)}</p>
          {org.approvedAt && (
            <p className="text-xs text-sage">Approved {formatDate(org.approvedAt)}</p>
          )}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="sd-card p-6 space-y-3">
          <h3 className="text-base font-semibold text-espresso">
            Branches ({org.branches?.length || 0})
          </h3>
          <div className="space-y-2">
            {org.branches?.map((branch) => (
              <div
                key={branch.id}
                className="flex items-center justify-between rounded-xl border border-beige-border bg-ivory-soft px-4 py-3 text-xs"
              >
                <div>
                  <p className="font-semibold text-espresso">{branch.name} ({branch.code})</p>
                  <p className="text-espresso-muted">{branch.address || '—'}</p>
                </div>
                <span className="text-espresso-muted">
                  {branch._count?.restaurantTables ?? 0} tables · {branch._count?.rooms ?? 0} rooms
                </span>
              </div>
            ))}
          </div>
        </section>

        <section className="sd-card p-6 space-y-3">
          <h3 className="text-base font-semibold text-espresso">
            Memberships ({org.memberships?.length || 0})
          </h3>
          <div className="space-y-2">
            {org.memberships?.map((m) => (
              <div
                key={m.id}
                className="flex items-center justify-between rounded-xl border border-beige-border bg-ivory-soft px-4 py-3 text-xs"
              >
                <div>
                  <p className="font-semibold text-espresso">{m.user?.fullName}</p>
                  <p className="text-espresso-muted">{m.user?.email}</p>
                </div>
                <span className="font-medium text-terracotta">{m.role?.name}</span>
              </div>
            ))}
          </div>
        </section>
      </div>

      <section className="sd-card overflow-hidden">
        <div className="border-b border-beige-border px-6 py-4">
          <h3 className="text-base font-semibold text-espresso">Recent Organization Audit Logs</h3>
        </div>
        <div className="divide-y divide-beige-border/70">
          {!org.auditLogs?.length ? (
            <p className="p-6 text-sm text-espresso-muted">No audit logs recorded yet.</p>
          ) : (
            org.auditLogs.map((log) => (
              <div key={log.id} className="flex flex-wrap items-center justify-between gap-2 px-6 py-3 text-xs">
                <div>
                  <span className="font-mono font-semibold text-espresso">{log.action}</span>
                  <span className="mx-2 text-espresso-light">·</span>
                  <span className="text-espresso-muted">{log.user?.email || 'System'}</span>
                </div>
                <span className="text-espresso-light">{formatDateTime(log.createdAt)}</span>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}

export default PlatformOrganizationDetails;
