import { Menu, Calendar, LogOut } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { useAuth } from '../../context/AuthContext.jsx';
import { formatRoleLabel } from '../../utils/roles.js';
import { NAVIGATION_SECTIONS } from '../../utils/navigation.js';

const getPageTitle = (pathname) => {
  if (/^\/restaurant\/tables\/[^/]+/.test(pathname)) return 'Dining Session & Orders';
  if (/^\/billing\/invoices\/[^/]+/.test(pathname)) return 'Invoice Details';
  if (pathname === '/billing/payments') return 'Payment History';
  if (pathname === '/admin/tables') return 'Table Configuration';
  if (pathname === '/admin/rooms') return 'Room Configuration';
  if (pathname === '/account/security') return 'Account Security';
  if (pathname === '/rooms/check-in') return 'Guest Check-In';
  if (pathname === '/rooms/room-service') return 'Room Service';
  if (/^\/rooms\/check-out\/[^/]+/.test(pathname)) return 'Guest Check-Out';
  if (/^\/rooms\/[^/]+/.test(pathname)) return 'Room Details';
  if (/^\/guests\/[^/]+/.test(pathname)) return 'Guest Profile';

  for (const section of NAVIGATION_SECTIONS) {
    for (const item of section.items) {
      if (pathname === item.path || pathname.startsWith(`${item.path}/`)) {
        return item.title;
      }
    }
  }
  return 'StayDine';
};

export function Navbar({ onOpenMobileMenu }) {
  const { user, activeRole, logout, memberships, activeOrganization, activeBranch, switchContext } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const activeMembership = memberships?.find(
    (m) => m.organizationId === activeOrganization?.id
  );
  const availableBranches = activeMembership?.branches || [];
  const showSwitcher = (memberships?.length || 0) > 1 || availableBranches.length > 1;

  const handleOrgChange = async (organizationId) => {
    try {
      await switchContext({ organizationId });
      toast.success('Switched organization workspace');
      window.location.reload();
    } catch {
      toast.error('Could not switch organization');
    }
  };

  const handleBranchChange = async (branchId) => {
    try {
      await switchContext({ organizationId: activeOrganization?.id, branchId });
      toast.success('Switched active branch');
      window.location.reload();
    } catch {
      toast.error('Could not switch branch');
    }
  };

  const pageTitle = getPageTitle(location.pathname);
  const todayLabel = new Intl.DateTimeFormat('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date());

  const initials = (user?.fullName || 'SD')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('');

  const handleLogout = async () => {
    await logout();
    toast.success('Signed out of StayDine');
    navigate('/login', { replace: true });
  };

  return (
    <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between border-b border-beige-border bg-ivory/95 px-4 backdrop-blur-sm md:px-6">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="flex h-9 w-9 items-center justify-center rounded-xl border border-beige-border bg-white text-espresso hover:bg-beige/60 lg:hidden"
        >
          <Menu className="h-5 w-5" />
        </button>
        <div className="truncate">
          <h1 className="truncate text-lg font-semibold text-espresso md:text-xl">
            {pageTitle}
          </h1>
        </div>
      </div>

      <div className="flex items-center gap-2.5">
        {showSwitcher && (
          <div className="hidden items-center gap-2 md:flex">
            {memberships.length > 1 && (
              <select
                value={activeOrganization?.id || ''}
                onChange={(e) => handleOrgChange(e.target.value)}
                aria-label="Switch organization"
                className="rounded-xl border border-beige-border bg-white px-2.5 py-1.5 text-xs font-medium text-espresso focus:border-terracotta focus:outline-none"
              >
                {memberships.map((m) => (
                  <option key={m.organizationId} value={m.organizationId}>
                    {m.organization.name}
                  </option>
                ))}
              </select>
            )}
            {availableBranches.length > 1 && (
              <select
                value={activeBranch?.id || ''}
                onChange={(e) => handleBranchChange(e.target.value)}
                aria-label="Switch branch"
                className="rounded-xl border border-beige-border bg-white px-2.5 py-1.5 text-xs font-medium text-espresso focus:border-terracotta focus:outline-none"
              >
                {availableBranches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            )}
          </div>
        )}

        <div className="hidden items-center gap-2 rounded-xl border border-beige-border bg-white px-3 py-1.5 text-xs font-medium text-espresso-muted sm:flex">
          <Calendar className="h-3.5 w-3.5 text-terracotta" />
          <span>{todayLabel}</span>
        </div>

        {user && (
          <div className="flex items-center gap-2.5 rounded-xl border border-beige-border bg-white py-1 pl-1.5 pr-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-espresso text-xs font-semibold text-ivory">
              {initials}
            </div>
            <div className="hidden text-left leading-tight md:block">
              <p className="text-xs font-semibold text-espresso">{user.fullName}</p>
              <p className="text-[11px] text-espresso-muted">
                {formatRoleLabel(activeRole, user.role)}
              </p>
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={handleLogout}
          aria-label="Sign out"
          title="Sign out"
          className="hidden h-9 w-9 items-center justify-center rounded-xl border border-beige-border bg-white text-espresso-muted transition-colors hover:bg-beige/60 hover:text-espresso sm:flex"
        >
          <LogOut className="h-4 w-4" />
        </button>
      </div>
    </header>
  );
}

export default Navbar;
