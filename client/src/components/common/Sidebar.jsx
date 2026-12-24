import { NavLink, useNavigate } from 'react-router-dom';
import { UtensilsCrossed, LogOut, ChevronLeft, ChevronRight, X, Shield } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../../context/AuthContext.jsx';
import { getVisibleNavigation } from '../../utils/navigation.js';
import { formatRoleLabel } from '../../utils/roles.js';

export function Sidebar({ collapsed, onToggleCollapse, mobileOpen, onCloseMobile }) {
  const { user, activeRole, permissions, logout } = useAuth();
  const navigate = useNavigate();
  const sections = getVisibleNavigation({
    roleKey: activeRole?.key,
    permissions,
    isPlatformAdmin: user?.isPlatformAdmin,
  });

  const handleLogout = async () => {
    await logout();
    toast.success('Signed out of StayDine');
    navigate('/login', { replace: true });
  };

  const renderContent = (isMobile = false) => {
    const isCollapsed = collapsed && !isMobile;

    return (
      <div className="flex h-full flex-col bg-espresso text-ivory">
        {/* Brand Header */}
        <div
          className={`flex h-16 shrink-0 items-center border-b border-ivory/10 px-4 ${
            isCollapsed ? 'justify-center' : 'justify-between'
          }`}
        >
          <div className="flex items-center gap-3 overflow-hidden">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-terracotta text-ivory shadow-soft">
              <UtensilsCrossed className="h-4 w-4" />
            </div>
            {!isCollapsed && (
              <div className="truncate">
                <p className="font-display text-xl leading-none tracking-tight text-ivory">
                  StayDine
                </p>
                <p className="mt-0.5 text-[11px] uppercase tracking-wider text-ivory/60">
                  Hotel &amp; Kitchen
                </p>
              </div>
            )}
          </div>

          {isMobile ? (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close navigation menu"
              className="rounded-lg p-1.5 text-ivory/75 hover:bg-ivory/10 hover:text-ivory"
            >
              <X className="h-5 w-5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className={`hidden rounded-lg p-1.5 text-ivory/70 transition-colors hover:bg-ivory/10 hover:text-ivory lg:flex ${
                isCollapsed ? 'mt-0' : ''
              }`}
            >
              {isCollapsed ? (
                <ChevronRight className="h-4 w-4" />
              ) : (
                <ChevronLeft className="h-4 w-4" />
              )}
            </button>
          )}
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
          {sections.map((section) => (
            <div key={section.label}>
              {!isCollapsed && (
                <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-wider text-ivory/45">
                  {section.label}
                </p>
              )}
              <ul className="space-y-1">
                {section.items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <li key={item.path}>
                      <NavLink
                        to={item.path}
                        onClick={isMobile ? onCloseMobile : undefined}
                        title={isCollapsed ? item.title : undefined}
                        className={({ isActive }) =>
                          `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                            isCollapsed ? 'justify-center' : ''
                          } ${
                            isActive
                              ? 'bg-terracotta text-ivory shadow-soft'
                              : 'text-ivory/80 hover:bg-ivory/10 hover:text-ivory'
                          }`
                        }
                      >
                        <Icon className="h-4 w-4 shrink-0" />
                        {!isCollapsed && <span className="truncate">{item.title}</span>}
                      </NavLink>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        {/* User Footer + Logout */}
        <div className="shrink-0 border-t border-ivory/10 p-3">
          {!isCollapsed && user && (
            <div className="mb-2 rounded-xl bg-ivory/5 px-3 py-2.5">
              <p className="truncate text-sm font-medium text-ivory">{user.fullName}</p>
              <p className="truncate text-xs text-ivory/60">
                {formatRoleLabel(activeRole, user.role)}
              </p>
            </div>
          )}
          {user?.isPlatformAdmin && (
            <NavLink
              to="/platform"
              onClick={isMobile ? onCloseMobile : undefined}
              title={isCollapsed ? 'Platform Admin' : undefined}
              className={`mb-1 flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-terracotta transition-colors hover:bg-ivory/10 ${
                isCollapsed ? 'justify-center' : ''
              }`}
            >
              <Shield className="h-4 w-4 shrink-0" />
              {!isCollapsed && <span>Platform Admin</span>}
            </NavLink>
          )}
          <NavLink
            to="/account/security"
            onClick={isMobile ? onCloseMobile : undefined}
            title={isCollapsed ? 'Security' : undefined}
            className={({ isActive }) =>
              `mb-1 flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors ${
                isCollapsed ? 'justify-center' : ''
              } ${
                isActive
                  ? 'bg-terracotta text-ivory shadow-soft'
                  : 'text-ivory/80 hover:bg-ivory/10 hover:text-ivory'
              }`
            }
          >
            <Shield className="h-4 w-4 shrink-0" />
            {!isCollapsed && <span>Security</span>}
          </NavLink>
          <button
            type="button"
            onClick={handleLogout}
            title={isCollapsed ? 'Logout' : undefined}
            className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-ivory/80 transition-colors hover:bg-ivory/10 hover:text-ivory ${
              isCollapsed ? 'justify-center' : ''
            }`}
          >
            <LogOut className="h-4 w-4 shrink-0" />
            {!isCollapsed && <span>Logout</span>}
          </button>
        </div>
      </div>
    );
  };

  return (
    <>
      {/* Desktop Sidebar */}
      <aside
        className={`hidden shrink-0 transition-all duration-200 lg:block ${
          collapsed ? 'w-[76px]' : 'w-64'
        }`}
      >
        <div className="sticky top-0 h-screen">{renderContent(false)}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-espresso/50 backdrop-blur-[1px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 h-full w-64 max-w-[80vw] shadow-card">
            {renderContent(true)}
          </aside>
        </div>
      )}
    </>
  );
}

export default Sidebar;
