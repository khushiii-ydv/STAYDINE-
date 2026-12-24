import { useCallback, useEffect, useState } from 'react';
import { Search, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { platformService } from '../../services/platformService.js';
import { getErrorMessage } from '../../services/api.js';
import { formatDateTime } from '../../utils/dateUtils.js';
import { Loader } from '../../components/common/Loader.jsx';

export function PlatformAuditLogs() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  const loadLogs = useCallback(async () => {
    setLoading(true);
    try {
      const { logs: data } = await platformService.getAuditLogs({
        search: search.trim() || undefined,
        limit: 50,
      });
      setLogs(data);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Failed to load audit logs'));
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    const timer = setTimeout(loadLogs, 200);
    return () => clearTimeout(timer);
  }, [loadLogs]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-3xl text-espresso">Platform Audit Logs</h2>
          <p className="mt-1 text-sm text-espresso-muted">
            Immutable record of administrative, security, onboarding, and status changes across all
            organizations.
          </p>
        </div>
        <button type="button" onClick={loadLogs} className="sd-btn-secondary">
          <RefreshCw className="h-4 w-4" />
          Refresh
        </button>
      </div>

      <div className="sd-panel p-3.5">
        <div className="relative max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-espresso-light" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search action, entity, user email, org..."
            className="sd-input pl-9"
          />
        </div>
      </div>

      <div className="sd-card overflow-x-auto">
        {loading ? (
          <Loader label="Loading audit logs..." />
        ) : logs.length === 0 ? (
          <div className="p-10 text-center text-sm text-espresso-muted">
            No audit records match your search.
          </div>
        ) : (
          <table className="w-full text-left text-xs">
            <thead className="border-b border-beige-border bg-beige/45 uppercase tracking-wider text-espresso-muted">
              <tr>
                <th className="px-5 py-3">Action</th>
                <th className="px-5 py-3">Organization</th>
                <th className="px-5 py-3">Actor</th>
                <th className="px-5 py-3">Entity</th>
                <th className="px-5 py-3">IP</th>
                <th className="px-5 py-3 text-right">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-beige-border/70">
              {logs.map((log) => (
                <tr key={log.id} className="hover:bg-ivory-soft">
                  <td className="px-5 py-3 font-mono font-semibold text-espresso">{log.action}</td>
                  <td className="px-5 py-3 text-espresso-muted">
                    {log.organization?.name || 'Platform'}
                  </td>
                  <td className="px-5 py-3 text-espresso">
                    {log.user?.fullName || 'System'}
                    {log.user?.email && (
                      <p className="text-[11px] text-espresso-muted">{log.user.email}</p>
                    )}
                  </td>
                  <td className="px-5 py-3 text-espresso-muted">{log.entityType}</td>
                  <td className="px-5 py-3 font-mono text-espresso-light">
                    {log.ipAddress || '—'}
                  </td>
                  <td className="px-5 py-3 text-right text-espresso-muted whitespace-nowrap">
                    {formatDateTime(log.createdAt)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

export default PlatformAuditLogs;
