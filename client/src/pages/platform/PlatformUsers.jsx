import { useCallback, useEffect, useState } from 'react';
import { Search, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { platformService } from '../../services/platformService.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { getErrorMessage } from '../../services/api.js';
import { formatDateTime } from '../../utils/dateUtils.js';
import { Loader } from '../../components/common/Loader.jsx';

export function PlatformUsers() {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      const { users: data } = await platformService.getUsers({
        search: search.trim() || undefined,
        limit: 50,
      });
      setUsers(data);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Failed to load platform users'));
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    const timer = setTimeout(loadUsers, 200);
    return () => clearTimeout(timer);
  }, [loadUsers]);

  const handleToggleActive = async (u) => {
    try {
      await platformService.toggleUserStatus(u.id, !u.isActive);
      toast.success(`${u.email} ${!u.isActive ? 'activated' : 'deactivated'}`);
      loadUsers();
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not update user status'));
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-3xl text-espresso">Platform Users</h2>
        <p className="mt-1 text-sm text-espresso-muted">
          Review registered accounts, organization memberships, MFA enrollment, and account status.
        </p>
      </div>

      <div className="sd-panel p-3.5">
        <div className="relative max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-espresso-light" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search user name or email..."
            className="sd-input pl-9"
          />
        </div>
      </div>

      <div className="sd-card overflow-x-auto">
        {loading ? (
          <Loader label="Loading users..." />
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="border-b border-beige-border bg-beige/45 text-xs uppercase tracking-wider text-espresso-muted">
              <tr>
                <th className="px-5 py-3.5">User</th>
                <th className="px-5 py-3.5">Memberships</th>
                <th className="px-5 py-3.5">Security</th>
                <th className="px-5 py-3.5">Last Login</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-beige-border/70">
              {users.map((u) => (
                <tr key={u.id} className="hover:bg-ivory-soft">
                  <td className="px-5 py-3.5">
                    <p className="font-semibold text-espresso">
                      {u.fullName}
                      {u.isPlatformAdmin && (
                        <span className="ml-2 inline-flex items-center gap-1 rounded-full bg-terracotta-soft px-2 py-0.5 text-[10px] font-semibold text-terracotta-hover">
                          <ShieldCheck className="h-3 w-3" /> Super Admin
                        </span>
                      )}
                    </p>
                    <p className="text-xs text-espresso-muted">{u.email}</p>
                  </td>
                  <td className="px-5 py-3.5 text-xs text-espresso-muted">
                    {u.memberships?.length
                      ? u.memberships.map((m) => `${m.organization.name} (${m.role.name})`).join(', ')
                      : '—'}
                  </td>
                  <td className="px-5 py-3.5 text-xs text-espresso-muted">
                    {u.emailVerified ? 'Verified' : 'Unverified'} ·{' '}
                    {u.mfaEnabled ? 'MFA On' : 'MFA Off'}
                  </td>
                  <td className="px-5 py-3.5 text-xs text-espresso-muted">
                    {formatDateTime(u.lastLoginAt)}
                  </td>
                  <td className="px-5 py-3.5">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                        u.isActive ? 'bg-sage-soft text-sage' : 'bg-[#ECEAE7] text-status-maintenance'
                      }`}
                    >
                      {u.isActive ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    {u.id !== currentUser?.id && (
                      <button
                        type="button"
                        onClick={() => handleToggleActive(u)}
                        className="rounded-lg border border-beige-border bg-white px-2.5 py-1.5 text-xs font-medium text-espresso hover:bg-beige/60"
                      >
                        {u.isActive ? 'Deactivate' : 'Activate'}
                      </button>
                    )}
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

export default PlatformUsers;
