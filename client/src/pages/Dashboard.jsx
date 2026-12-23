import { Link } from 'react-router-dom';
import { ArrowRight, ShieldCheck, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { ROLE_LABELS } from '../utils/roles.js';
import { getVisibleNavigation } from '../utils/navigation.js';
import { StatusBadge } from '../components/common/StatusBadge.jsx';

const ROLE_CAPABILITIES = {
  ADMIN: [
    'Manage staff accounts, roles, taxes, and system settings',
    'Configure restaurant tables, menu categories, items, and room rates',
    'Monitor all restaurant, kitchen, lodging, and billing operations',
    'Access full revenue, booking, order, and occupancy reports',
  ],
  RECEPTIONIST: [
    'Manage guest profiles, bookings, check-ins, and check-outs',
    'Track room availability, housekeeping, and active guest stays',
    'Create room-service orders linked to active guest stays',
    'Generate consolidated lodging invoices and view operational reports',
  ],
  WAITER: [
    'View restaurant floor map and open dining sessions',
    'Create and update table orders with kitchen instructions',
    'Send Kitchen Order Tickets (KOT) and track kitchen status',
    'Generate restaurant bills and mark settled tables for cleaning',
  ],
};

export function Dashboard() {
  const { user } = useAuth();
  const sections = getVisibleNavigation(user?.role).filter(
    (section) => section.label !== 'Overview'
  );
  const capabilities = ROLE_CAPABILITIES[user?.role] || [];

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <section className="sd-card overflow-hidden">
        <div className="flex flex-col gap-5 p-6 md:flex-row md:items-center md:justify-between md:p-8">
          <div>
            <div className="mb-2 flex items-center gap-2">
              <StatusBadge status="AVAILABLE" label="Authenticated Session" />
              <span className="text-xs font-medium text-espresso-muted">
                {ROLE_LABELS[user?.role] || user?.role}
              </span>
            </div>
            <h2 className="font-display text-3xl text-espresso">
              Welcome back, {user?.fullName}
            </h2>
            <p className="mt-1.5 max-w-2xl text-sm text-espresso-muted leading-relaxed">
              Authentication, HTTP-only JWT sessions, and role-based access control are active.
              Live operational KPIs and Recharts analytics will connect here in Phase 7 directly
              from PostgreSQL records.
            </p>
          </div>
          <div className="rounded-2xl border border-beige-border bg-beige/50 p-4 text-sm shrink-0">
            <p className="text-xs font-semibold uppercase tracking-wider text-espresso-muted">
              Signed in as
            </p>
            <p className="mt-1 font-semibold text-espresso">{user?.email}</p>
            <p className="mt-0.5 text-xs text-espresso-muted">
              Role: {ROLE_LABELS[user?.role] || user?.role}
            </p>
          </div>
        </div>
      </section>

      {/* Authorized Role Permissions */}
      <section className="sd-card p-6">
        <div className="mb-4 flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sage-soft text-sage">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-base font-semibold text-espresso">Your Role Permissions</h3>
            <p className="text-xs text-espresso-muted">
              Enforced on both frontend routes and backend API middleware
            </p>
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {capabilities.map((item) => (
            <div
              key={item}
              className="flex items-start gap-2.5 rounded-xl border border-beige-border bg-ivory-soft px-4 py-3 text-sm text-espresso"
            >
              <CheckCircle2 className="h-4 w-4 text-sage shrink-0 mt-0.5" />
              <span>{item}</span>
            </div>
          ))}
        </div>
      </section>

      {/* Authorized Module Quick Access */}
      <section className="space-y-4">
        <h3 className="text-base font-semibold text-espresso">Authorized Workspace Modules</h3>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {sections.flatMap((section) =>
            section.items.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  className="sd-card group flex items-center justify-between p-5 transition-all hover:border-terracotta/50 hover:shadow-card"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-beige/70 text-espresso transition-colors group-hover:bg-terracotta group-hover:text-ivory">
                      <Icon className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-espresso">{item.title}</p>
                      <p className="truncate text-xs text-espresso-muted">{section.label}</p>
                    </div>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-espresso-light transition-transform group-hover:translate-x-0.5 group-hover:text-terracotta" />
                </Link>
              );
            })
          )}
        </div>
      </section>
    </div>
  );
}

export default Dashboard;
