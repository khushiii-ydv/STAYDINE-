import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Building2,
  CheckCircle2,
  Clock,
  XCircle,
  Ban,
  Users,
  GitBranch,
  ArrowRight,
  RefreshCw,
} from 'lucide-react';
import { toast } from 'sonner';
import { platformService } from '../../services/platformService.js';
import { getErrorMessage } from '../../services/api.js';
import { formatDateTime } from '../../utils/dateUtils.js';
import { Loader } from '../../components/common/Loader.jsx';
import { StatusBadge } from '../../components/common/StatusBadge.jsx';

export function PlatformOverview() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const result = await platformService.getOverview();
      setData(result);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Failed to load platform overview'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  if (loading) return <Loader label="Loading platform analytics..." />;
  if (!data) return null;

  const { organizations, totalUsers, activeBranches, subscriptions } = data;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-3xl text-espresso">Platform Overview</h2>
          <p className="mt-1 text-sm text-espresso-muted">
            Monitor all registered restaurants, hotels, users, subscriptions, and platform activity.
          </p>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={loadOverview} className="sd-btn-secondary">
            <RefreshCw className="h-4 w-4" />
          </button>
          <Link to="/platform/organizations" className="sd-btn-primary">
            Manage Organizations
          </Link>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 grid-cols-2 md:grid-cols-3 xl:grid-cols-6">
        <div className="sd-card p-4">
          <div className="flex items-center justify-between">
            <p className="text-xs text-espresso-muted">Total Orgs</p>
            <Building2 className="h-4 w-4 text-espresso-light" />
          </div>
          <p className="mt-2 text-2xl font-semibold text-espresso">{organizations.total}</p>
        </div>
        <div className="sd-card p-4">
          <div className="flex items-center justify-between">
            <p className="text-xs text-espresso-muted">Approved</p>
            <CheckCircle2 className="h-4 w-4 text-sage" />
          </div>
          <p className="mt-2 text-2xl font-semibold text-sage">{organizations.approved}</p>
        </div>
        <div className="sd-card p-4">
          <div className="flex items-center justify-between">
            <p className="text-xs text-espresso-muted">Pending</p>
            <Clock className="h-4 w-4 text-status-cleaning" />
          </div>
          <p className="mt-2 text-2xl font-semibold text-status-cleaning">
            {organizations.pending}
          </p>
        </div>
        <div className="sd-card p-4">
          <div className="flex items-center justify-between">
            <p className="text-xs text-espresso-muted">Rejected</p>
            <XCircle className="h-4 w-4 text-status-cancelled" />
          </div>
          <p className="mt-2 text-2xl font-semibold text-status-cancelled">
            {organizations.rejected}
          </p>
        </div>
        <div className="sd-card p-4">
          <div className="flex items-center justify-between">
            <p className="text-xs text-espresso-muted">Suspended</p>
            <Ban className="h-4 w-4 text-status-occupied" />
          </div>
          <p className="mt-2 text-2xl font-semibold text-status-occupied">
            {organizations.suspended}
          </p>
        </div>
        <div className="sd-card p-4">
          <div className="flex items-center justify-between">
            <p className="text-xs text-espresso-muted">Total Users</p>
            <Users className="h-4 w-4 text-terracotta" />
          </div>
          <p className="mt-2 text-2xl font-semibold text-espresso">{totalUsers}</p>
        </div>
      </div>

      {/* Sub-metrics */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="sd-panel p-4 flex items-center justify-between">
          <div>
            <p className="text-xs text-espresso-muted">Active Branches</p>
            <p className="text-xl font-semibold text-espresso">{activeBranches}</p>
          </div>
          <GitBranch className="h-5 w-5 text-terracotta" />
        </div>
        <div className="sd-panel p-4">
          <p className="text-xs text-espresso-muted">Subscriptions</p>
          <p className="mt-1 text-sm font-semibold text-espresso">
            {subscriptions.active} Active · {subscriptions.trialing} Trialing ·{' '}
            {subscriptions.expired} Expired
          </p>
        </div>
        <div className="sd-panel p-4">
          <p className="text-xs text-espresso-muted">Business Mix</p>
          <p className="mt-1 text-sm font-semibold text-espresso">
            {(data.byBusinessType || [])
              .map((b) => `${b.businessType}: ${b.count}`)
              .join(' · ') || '—'}
          </p>
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        {/* Recent Registrations */}
        <section className="sd-card overflow-hidden">
          <div className="flex items-center justify-between border-b border-beige-border px-5 py-3.5">
            <h3 className="text-sm font-semibold text-espresso">Recent Organizations</h3>
            <Link
              to="/platform/organizations"
              className="inline-flex items-center gap-1 text-xs font-semibold text-terracotta hover:underline"
            >
              View All <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="divide-y divide-beige-border/70">
            {data.recentOrganizations.map((org) => (
              <Link
                key={org.id}
                to={`/platform/organizations/${org.id}`}
                className="flex items-center justify-between gap-3 px-5 py-3.5 hover:bg-ivory-soft"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-espresso">{org.name}</p>
                  <p className="truncate text-xs text-espresso-muted">
                    {org.businessType} · {org.owner?.email || org.email}
                  </p>
                </div>
                <StatusBadge status={org.status} />
              </Link>
            ))}
          </div>
        </section>

        {/* Recent Audit Activity */}
        <section className="sd-card overflow-hidden">
          <div className="flex items-center justify-between border-b border-beige-border px-5 py-3.5">
            <h3 className="text-sm font-semibold text-espresso">Recent Platform Activity</h3>
            <Link
              to="/platform/audit-logs"
              className="inline-flex items-center gap-1 text-xs font-semibold text-terracotta hover:underline"
            >
              Audit Logs <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="divide-y divide-beige-border/70">
            {data.recentAudits.map((log) => (
              <div key={log.id} className="px-5 py-3 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-semibold text-espresso">{log.action}</span>
                  <span className="text-espresso-light">{formatDateTime(log.createdAt)}</span>
                </div>
                <p className="mt-0.5 text-espresso-muted">
                  {log.user?.fullName || 'System'}
                  {log.organization?.name ? ` · ${log.organization.name}` : ''}
                </p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

export default PlatformOverview;
