import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Grid3X3,
  BedDouble,
  IndianRupee,
  Clock,
  ChefHat,
  CalendarCheck,
  Users,
  RefreshCw,
  BarChart3,
  ArrowRight,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  AreaChart,
  Area,
} from 'recharts';
import { toast } from 'sonner';
import { useAuth } from '../context/AuthContext.jsx';
import { reportService } from '../services/reportService.js';
import { getErrorMessage } from '../services/api.js';
import { useSocket } from '../hooks/useSocket.js';
import { ROLES, ROLE_LABELS } from '../utils/roles.js';
import { formatCurrency } from '../utils/formatCurrency.js';
import { Loader } from '../components/common/Loader.jsx';

const shortDay = (iso) => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short' }).format(d);
};

export function Dashboard() {
  const { user, activeRole, hasPermission } = useAuth();
  const isManager = hasPermission('reports.view');

  const [stats, setStats] = useState(null);
  const [revenueData, setRevenueData] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadDashboard = useCallback(
    async ({ silent = false } = {}) => {
      if (!silent) setLoading(true);
      try {
        const statsPromise = reportService.getDashboardStats();
        const revPromise = isManager ? reportService.getDashboardRevenue() : Promise.resolve(null);
        const [statsRes, revRes] = await Promise.all([statsPromise, revPromise]);
        setStats(statsRes);
        setRevenueData(revRes);
      } catch (error) {
        if (!silent) toast.error(getErrorMessage(error, 'Failed to load dashboard metrics'));
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [isManager]
  );

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  useSocket({
    'table:updated': () => loadDashboard({ silent: true }),
    'room:updated': () => loadDashboard({ silent: true }),
    'order:updated': () => loadDashboard({ silent: true }),
    'kot:created': () => loadDashboard({ silent: true }),
    'kot:updated': () => loadDashboard({ silent: true }),
    'invoice:updated': () => loadDashboard({ silent: true }),
    'booking:updated': () => loadDashboard({ silent: true }),
    'stay:updated': () => loadDashboard({ silent: true }),
  });

  if (loading) return <Loader label="Loading live operations dashboard..." />;

  const dailyChart = (revenueData?.daily || []).map((row) => ({
    ...row,
    label: shortDay(row.date),
  }));

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-terracotta">
            {activeRole?.name || ROLE_LABELS[user?.role] || user?.role}
          </p>
          <h2 className="font-display text-3xl text-espresso">Welcome back, {user?.fullName}</h2>
          <p className="mt-1 text-sm text-espresso-muted">
            Live snapshot across dining tables, kitchen queue, hotel rooms, and revenue.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => loadDashboard()} className="sd-btn-secondary">
            <RefreshCw className="h-4 w-4" />
            Refresh
          </button>
          {isManager && (
            <Link to="/reports" className="sd-btn-primary">
              <BarChart3 className="h-4 w-4" />
              Full Reports
            </Link>
          )}
        </div>
      </div>

      {/* Top Financial & Operational KPIs */}
      {isManager && stats && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <div className="sd-card p-5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-espresso-muted">Dine-In Revenue Today</p>
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-terracotta-soft text-terracotta">
                <IndianRupee className="h-4 w-4" />
              </div>
            </div>
            <p className="mt-2 text-2xl font-semibold text-espresso">
              {formatCurrency(stats.todayRevenue.dineIn)}
            </p>
            <p className="mt-1 text-xs text-espresso-muted">
              Room Service: {formatCurrency(stats.todayRevenue.roomService)}
            </p>
          </div>

          <div className="sd-card p-5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-espresso-muted">Lodging Revenue Today</p>
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-sage-soft text-sage">
                <BedDouble className="h-4 w-4" />
              </div>
            </div>
            <p className="mt-2 text-2xl font-semibold text-espresso">
              {formatCurrency(stats.todayRevenue.lodging)}
            </p>
            <p className="mt-1 text-xs text-espresso-muted">
              Collected Today: {formatCurrency(stats.todayCollections)}
            </p>
          </div>

          <div className="sd-card p-5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-espresso-muted">Pending Payments</p>
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#F8EFE0] text-status-cleaning">
                <Clock className="h-4 w-4" />
              </div>
            </div>
            <p className="mt-2 text-2xl font-semibold text-terracotta">
              {formatCurrency(stats.pendingPayments.amount)}
            </p>
            <p className="mt-1 text-xs text-espresso-muted">
              {stats.pendingPayments.count} unpaid/partial invoice(s)
            </p>
          </div>

          <div className="sd-card p-5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-espresso-muted">Active Guest Stays</p>
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#E6EEF4] text-status-reserved">
                <Users className="h-4 w-4" />
              </div>
            </div>
            <p className="mt-2 text-2xl font-semibold text-espresso">{stats.activeStays}</p>
            <p className="mt-1 text-xs text-espresso-muted">
              <CalendarCheck className="mr-1 inline h-3.5 w-3.5" />
              {stats.todayBookings} booking(s) created today
            </p>
          </div>
        </div>
      )}

      {/* Restaurant & Hotel Live Status Overview */}
      {stats && (
        <div className={`grid gap-6 ${isManager ? 'lg:grid-cols-2' : 'lg:grid-cols-1'}`}>
          {/* Restaurant Tables */}
          <section className="sd-card p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-beige/70 text-espresso">
                  <Grid3X3 className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-semibold text-espresso">Restaurant Tables</h3>
                  <p className="text-xs text-espresso-muted">
                    {stats.tables.total} active tables · {stats.activeKots} live KOT(s)
                  </p>
                </div>
              </div>
              <Link
                to="/restaurant/tables"
                className="inline-flex items-center gap-1 text-xs font-semibold text-terracotta hover:underline"
              >
                Floor Map <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-xl bg-sage-soft/70 p-3 text-center">
                <p className="text-xl font-semibold text-sage">{stats.tables.available}</p>
                <p className="text-[11px] font-medium text-espresso-muted">Available</p>
              </div>
              <div className="rounded-xl bg-terracotta-soft/70 p-3 text-center">
                <p className="text-xl font-semibold text-status-occupied">
                  {stats.tables.occupied}
                </p>
                <p className="text-[11px] font-medium text-espresso-muted">Occupied</p>
              </div>
              <div className="rounded-xl bg-[#E6EEF4] p-3 text-center">
                <p className="text-xl font-semibold text-status-reserved">
                  {stats.tables.reserved}
                </p>
                <p className="text-[11px] font-medium text-espresso-muted">Reserved</p>
              </div>
              <div className="rounded-xl bg-[#F8EFE0] p-3 text-center">
                <p className="text-xl font-semibold text-status-cleaning">
                  {stats.tables.needsCleaning}
                </p>
                <p className="text-[11px] font-medium text-espresso-muted">Needs Cleaning</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2 pt-1">
              <Link to="/restaurant/kitchen" className="sd-btn-secondary py-2 text-xs">
                <ChefHat className="h-3.5 w-3.5" />
                Open Kitchen Display ({stats.activeKots})
              </Link>
              <Link to="/billing/restaurant" className="sd-btn-secondary py-2 text-xs">
                Restaurant Billing
              </Link>
            </div>
          </section>

          {/* Hotel Rooms */}
          {isManager && (
            <section className="sd-card p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-beige/70 text-espresso">
                    <BedDouble className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-semibold text-espresso">Hotel Rooms</h3>
                    <p className="text-xs text-espresso-muted">
                      {stats.rooms.total} active rooms across all floors
                    </p>
                  </div>
                </div>
                <Link
                  to="/rooms"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-terracotta hover:underline"
                >
                  Room Grid <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-xl bg-sage-soft/70 p-3 text-center">
                  <p className="text-xl font-semibold text-sage">{stats.rooms.vacant}</p>
                  <p className="text-[11px] font-medium text-espresso-muted">Vacant</p>
                </div>
                <div className="rounded-xl bg-terracotta-soft/70 p-3 text-center">
                  <p className="text-xl font-semibold text-status-occupied">
                    {stats.rooms.occupied}
                  </p>
                  <p className="text-[11px] font-medium text-espresso-muted">Occupied</p>
                </div>
                <div className="rounded-xl bg-[#E6EEF4] p-3 text-center">
                  <p className="text-xl font-semibold text-status-reserved">
                    {stats.rooms.reserved}
                  </p>
                  <p className="text-[11px] font-medium text-espresso-muted">Reserved</p>
                </div>
                <div className="rounded-xl bg-[#F8EFE0] p-3 text-center">
                  <p className="text-xl font-semibold text-status-cleaning">
                    {stats.rooms.housekeeping}
                  </p>
                  <p className="text-[11px] font-medium text-espresso-muted">Housekeeping</p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2 pt-1">
                <Link to="/rooms/check-in" className="sd-btn-secondary py-2 text-xs">
                  Check-In Guest
                </Link>
                <Link to="/rooms/room-service" className="sd-btn-secondary py-2 text-xs">
                  Room Service
                </Link>
                <Link to="/bookings" className="sd-btn-secondary py-2 text-xs">
                  Manage Bookings
                </Link>
              </div>
            </section>
          )}
        </div>
      )}

      {/* Charts (Admin & Receptionist) */}
      {isManager && revenueData && (
        <div className="grid gap-6 xl:grid-cols-2">
          <section className="sd-card p-6">
            <div className="mb-4">
              <h3 className="text-base font-semibold text-espresso">
                Daily Revenue Breakdown (Last 14 Days)
              </h3>
              <p className="text-xs text-espresso-muted">
                Dine-in, room-service, and lodging are categorized separately without double
                counting.
              </p>
            </div>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={dailyChart}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#EADFD2" />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#6E584D' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#6E584D' }} />
                  <Tooltip
                    formatter={(value) => formatCurrency(value)}
                    contentStyle={{
                      backgroundColor: '#FFFBF5',
                      borderColor: '#DED0C1',
                      borderRadius: '12px',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar dataKey="dineIn" name="Dine-In" stackId="a" fill="#C66B4E" radius={[0, 0, 0, 0]} />
                  <Bar dataKey="roomService" name="Room Service" stackId="a" fill="#B8812D" />
                  <Bar dataKey="lodging" name="Lodging" stackId="a" fill="#527A62" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>

          <section className="sd-card p-6">
            <div className="mb-4">
              <h3 className="text-base font-semibold text-espresso">Total Revenue Trend</h3>
              <p className="text-xs text-espresso-muted">
                14-day total: <strong>{formatCurrency(revenueData.totals.total)}</strong> ·
                Collected: <strong>{formatCurrency(revenueData.totals.collected)}</strong>
              </p>
            </div>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={dailyChart}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#EADFD2" />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#6E584D' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#6E584D' }} />
                  <Tooltip
                    formatter={(value) => formatCurrency(value)}
                    contentStyle={{
                      backgroundColor: '#FFFBF5',
                      borderColor: '#DED0C1',
                      borderRadius: '12px',
                      fontSize: '12px',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="total"
                    name="Total Revenue"
                    stroke="#C66B4E"
                    fill="#F4DFD7"
                    strokeWidth={2}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}

export default Dashboard;
