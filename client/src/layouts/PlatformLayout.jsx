import { useState } from 'react';
import { NavLink, Link, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Building2,
  Users,
  CreditCard,
  ScrollText,
  Shield,
  LogOut,
  ArrowLeft,
  Menu,
  X,
  AlertTriangle,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../context/AuthContext.jsx';

const PLATFORM_NAV = [
  { title: 'Overview', path: '/platform', icon: LayoutDashboard, end: true },
  { title: 'Organizations', path: '/platform/organizations', icon: Building2 },
  { title: 'Users', path: '/platform/users', icon: Users },
  { title: 'Subscriptions', path: '/platform/subscriptions', icon: CreditCard },
  { title: 'Audit Logs', path: '/platform/audit-logs', icon: ScrollText },
];

export function PlatformLayout() {
  const { user, activeOrganization, mfaSetupRequired, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    toast.success('Signed out of StayDine Platform Admin');
    navigate('/login', { replace: true });
  };

  const renderSidebar = (isMobile = false) => (
    <div className="flex h-full flex-col bg-espresso text-ivory">
      <div className="flex h-16 items-center justify-between border-b border-ivory/10 px-4">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-terracotta text-ivory">
            <Shield className="h-4 w-4" />
          </div>
          <div>
            <p className="font-display text-xl leading-none text-ivory">StayDine</p>
            <p className="mt-0.5 text-[10px] uppercase tracking-widest text-terracotta font-semibold">
              Platform Admin
            </p>
          </div>
        </div>
        {isMobile && (
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="rounded-lg p-1.5 text-ivory/75 hover:bg-ivory/10"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1">
        {PLATFORM_NAV.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.end}
              onClick={() => isMobile && setMobileOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-terracotta text-ivory shadow-soft'
                    : 'text-ivory/80 hover:bg-ivory/10 hover:text-ivory'
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{item.title}</span>
            </NavLink>
          );
        })}
      </nav>

      <div className="border-t border-ivory/10 p-3 space-y-1">
        {activeOrganization?.status === 'APPROVED' && (
          <Link
            to="/dashboard"
            className="flex items-center gap-3 rounded-xl px-3 py-2 text-xs font-medium text-ivory/80 hover:bg-ivory/10 hover:text-ivory"
          >
            <ArrowLeft className="h-4 w-4" />
            Business Workspace
          </Link>
        )}
        <Link
          to="/account/security"
          className="flex items-center gap-3 rounded-xl px-3 py-2 text-xs font-medium text-ivory/80 hover:bg-ivory/10 hover:text-ivory"
        >
          <Shield className="h-4 w-4" />
          Security &amp; MFA
        </Link>
        <div className="mt-2 rounded-xl bg-ivory/5 px-3 py-2">
          <p className="truncate text-xs font-medium text-ivory">{user?.fullName}</p>
          <p className="truncate text-[11px] text-ivory/60">{user?.email}</p>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-ivory/80 hover:bg-ivory/10 hover:text-ivory"
        >
          <LogOut className="h-4 w-4" />
          <span>Logout</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-ivory text-espresso">
      <aside className="hidden w-64 shrink-0 lg:block">
        <div className="sticky top-0 h-screen">{renderSidebar(false)}</div>
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-espresso/50"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 h-full w-64 shadow-card">{renderSidebar(true)}</aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-beige-border bg-ivory/95 px-4 backdrop-blur-sm md:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-beige-border bg-white lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <h1 className="text-lg font-semibold text-espresso">Platform Super Admin Console</h1>
          </div>
          <span className="rounded-full bg-terracotta-soft px-3 py-1 text-xs font-semibold text-terracotta-hover">
            Super Admin
          </span>
        </header>

        <main className="flex-1 p-4 md:p-6 lg:p-8">
          <div className="mx-auto w-full max-w-7xl space-y-5">
            {mfaSetupRequired && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-status-cleaning/35 bg-[#FBF4E7] px-5 py-3.5 text-sm text-espresso">
                <div className="flex items-center gap-2.5">
                  <AlertTriangle className="h-5 w-5 text-status-cleaning shrink-0" />
                  <span>
                    <strong>MFA Recommended:</strong> Enroll TOTP two-factor authentication for your
                    Platform Super Admin account.
                  </span>
                </div>
                <Link to="/account/security" className="sd-btn-primary py-1.5 px-3 text-xs">
                  Enable MFA
                </Link>
              </div>
            )}
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}

export default PlatformLayout;
