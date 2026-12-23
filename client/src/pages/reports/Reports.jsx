import { useCallback, useEffect, useState } from 'react';
import { RefreshCw, Calendar } from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { toast } from 'sonner';
import { reportService } from '../../services/reportService.js';
import { getErrorMessage } from '../../services/api.js';
import { formatCurrency } from '../../utils/formatCurrency.js';
import { Loader } from '../../components/common/Loader.jsx';

const PIE_COLORS = ['#C66B4E', '#527A62', '#B8812D', '#4E6E8A', '#8A7366'];

const daysAgoIso = (days) => {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString().slice(0, 10);
};

export function Reports() {
  const [tab, setTab] = useState('REVENUE'); // 'REVENUE' | 'OCCUPANCY' | 'ORDERS'
  const [fromDate, setFromDate] = useState(daysAgoIso(13));
  const [toDate, setToDate] = useState(daysAgoIso(0));
  const [loading, setLoading] = useState(true);

  const [revenue, setRevenue] = useState(null);
  const [occupancy, setOccupancy] = useState(null);
  const [bookings, setBookings] = useState(null);
  const [orders, setOrders] = useState(null);

  const loadReports = useCallback(async () => {
    setLoading(true);
    try {
      const params = { fromDate, toDate };
      const [rev, occ, bkg, ord] = await Promise.all([
        reportService.getRevenueReport(params),
        reportService.getOccupancyReport(params),
        reportService.getBookingReport(params),
        reportService.getOrderReport(params),
      ]);
      setRevenue(rev);
      setOccupancy(occ);
      setBookings(bkg);
      setOrders(ord);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Failed to load analytics reports'));
    } finally {
      setLoading(false);
    }
  }, [fromDate, toDate]);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  const revenueMix = revenue
    ? [
        { name: 'Dine-In', value: revenue.totals.dineIn },
        { name: 'Room Service', value: revenue.totals.roomService },
        { name: 'Lodging', value: revenue.totals.lodging },
        { name: 'Other Charges', value: revenue.totals.other },
      ].filter((x) => x.value > 0)
    : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h2 className="font-display text-3xl text-espresso">Reports &amp; Analytics</h2>
          <p className="mt-1 text-sm text-espresso-muted">
            Database-backed financial, occupancy, booking, and order insights with separate revenue
            accounting.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-2 rounded-xl border border-beige-border bg-white px-3 py-1.5 text-xs">
            <Calendar className="h-3.5 w-3.5 text-terracotta" />
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="bg-transparent text-espresso focus:outline-none"
            />
            <span className="text-espresso-light">to</span>
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="bg-transparent text-espresso focus:outline-none"
            />
          </div>
          <button type="button" onClick={loadReports} className="sd-btn-secondary">
            <RefreshCw className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Section Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'REVENUE', label: 'Revenue & Payments' },
          { id: 'OCCUPANCY', label: 'Bookings & Occupancy' },
          { id: 'ORDERS', label: 'Orders & Top Dishes' },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`rounded-xl px-4 py-2 text-xs font-semibold transition-colors ${
              tab === item.id
                ? 'bg-terracotta text-ivory shadow-soft'
                : 'border border-beige-border bg-white text-espresso-muted hover:text-espresso'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {loading ? (
        <Loader label="Calculating reports from database..." />
      ) : tab === 'REVENUE' && revenue ? (
        <div className="space-y-6">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <div className="sd-card px-4 py-3.5">
              <p className="text-xs text-espresso-muted">Dine-In</p>
              <p className="mt-1 text-xl font-semibold text-terracotta">
                {formatCurrency(revenue.totals.dineIn)}
              </p>
            </div>
            <div className="sd-card px-4 py-3.5">
              <p className="text-xs text-espresso-muted">Room Service</p>
              <p className="mt-1 text-xl font-semibold text-status-cleaning">
                {formatCurrency(revenue.totals.roomService)}
              </p>
            </div>
            <div className="sd-card px-4 py-3.5">
              <p className="text-xs text-espresso-muted">Lodging</p>
              <p className="mt-1 text-xl font-semibold text-sage">
                {formatCurrency(revenue.totals.lodging)}
              </p>
            </div>
            <div className="sd-card px-4 py-3.5">
              <p className="text-xs text-espresso-muted">Net Invoiced</p>
              <p className="mt-1 text-xl font-semibold text-espresso">
                {formatCurrency(revenue.totals.total)}
              </p>
            </div>
            <div className="sd-card px-4 py-3.5">
              <p className="text-xs text-espresso-muted">Collected Cashflow</p>
              <p className="mt-1 text-xl font-semibold text-sage">
                {formatCurrency(revenue.totals.collected)}
              </p>
            </div>
          </div>

          <div className="grid gap-6 xl:grid-cols-3">
            <div className="xl:col-span-2 sd-card p-6">
              <h3 className="text-base font-semibold text-espresso mb-4">
                Monthly Revenue Comparison
              </h3>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={revenue.monthly}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#EADFD2" />
                    <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#6E584D' }} />
                    <YAxis tick={{ fontSize: 11, fill: '#6E584D' }} />
                    <Tooltip formatter={(v) => formatCurrency(v)} />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                    <Bar dataKey="dineIn" name="Dine-In" fill="#C66B4E" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="roomService" name="Room Service" fill="#B8812D" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="lodging" name="Lodging" fill="#527A62" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="sd-card p-6">
              <h3 className="text-base font-semibold text-espresso mb-4">Revenue Mix</h3>
              {revenueMix.length === 0 ? (
                <p className="py-16 text-center text-xs text-espresso-muted">
                  No finalized invoice items in this date range.
                </p>
              ) : (
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={revenueMix}
                        dataKey="value"
                        nameKey="name"
                        innerRadius={55}
                        outerRadius={90}
                        paddingAngle={3}
                      >
                        {revenueMix.map((entry, idx) => (
                          <Cell key={entry.name} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(v) => formatCurrency(v)} />
                      <Legend wrapperStyle={{ fontSize: '12px' }} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </div>

          <div className="sd-card p-6">
            <h3 className="text-base font-semibold text-espresso mb-3">
              Collections by Payment Method
            </h3>
            {revenue.byPaymentMethod.length === 0 ? (
              <p className="text-sm text-espresso-muted">No completed payments in this range.</p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-4">
                {revenue.byPaymentMethod.map((item) => (
                  <div key={item.method} className="sd-panel p-4">
                    <p className="text-xs font-medium text-espresso-muted">{item.method}</p>
                    <p className="mt-1 text-lg font-semibold text-espresso">
                      {formatCurrency(item.amount)}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : tab === 'OCCUPANCY' && occupancy && bookings ? (
        <div className="space-y-6">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="sd-card px-5 py-4">
              <p className="text-xs text-espresso-muted">Average Occupancy Rate</p>
              <p className="mt-1 text-2xl font-semibold text-sage">
                {occupancy.averageOccupancyRate}%
              </p>
            </div>
            <div className="sd-card px-5 py-4">
              <p className="text-xs text-espresso-muted">Total Bookings Created</p>
              <p className="mt-1 text-2xl font-semibold text-espresso">{bookings.totalBookings}</p>
            </div>
            <div className="sd-card px-5 py-4">
              <p className="text-xs text-espresso-muted">Expected Booking Value</p>
              <p className="mt-1 text-2xl font-semibold text-terracotta">
                {formatCurrency(bookings.expectedTariffTotal)}
              </p>
            </div>
          </div>

          <div className="grid gap-6 xl:grid-cols-2">
            <div className="sd-card p-6">
              <h3 className="text-base font-semibold text-espresso mb-4">
                Room Occupancy Trend (%)
              </h3>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={occupancy.trend}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#EADFD2" />
                    <XAxis dataKey="date" tick={{ fontSize: 10, fill: '#6E584D' }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#6E584D' }} />
                    <Tooltip formatter={(v) => `${v}%`} />
                    <Line
                      type="monotone"
                      dataKey="occupancyRate"
                      name="Occupancy %"
                      stroke="#527A62"
                      strokeWidth={2.5}
                      dot={{ r: 3 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="sd-card p-6">
              <h3 className="text-base font-semibold text-espresso mb-4">Bookings by Category</h3>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={bookings.byCategory}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#EADFD2" />
                    <XAxis dataKey="category" tick={{ fontSize: 11, fill: '#6E584D' }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#6E584D' }} />
                    <Tooltip />
                    <Bar dataKey="count" name="Bookings" fill="#C66B4E" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </div>
      ) : tab === 'ORDERS' && orders ? (
        <div className="space-y-6">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="sd-card px-5 py-4">
              <p className="text-xs text-espresso-muted">Total Orders</p>
              <p className="mt-1 text-2xl font-semibold text-espresso">{orders.totalOrders}</p>
            </div>
            <div className="sd-card px-5 py-4">
              <p className="text-xs text-espresso-muted">Gross Order Value</p>
              <p className="mt-1 text-2xl font-semibold text-terracotta">
                {formatCurrency(orders.grossOrderValue)}
              </p>
            </div>
            <div className="sd-card px-5 py-4">
              <p className="text-xs text-espresso-muted">Order Type Split</p>
              <p className="mt-1 text-sm font-medium text-espresso">
                {orders.byType.map((t) => `${t.type.replace('_', ' ')}: ${t.count}`).join(' · ')}
              </p>
            </div>
          </div>

          <div className="sd-card overflow-x-auto">
            <div className="border-b border-beige-border px-6 py-4">
              <h3 className="text-base font-semibold text-espresso">Top-Selling Menu Items</h3>
            </div>
            {orders.topItems.length === 0 ? (
              <div className="p-10 text-center text-sm text-espresso-muted">
                No order items recorded in this date range.
              </div>
            ) : (
              <table className="w-full text-left text-sm">
                <thead className="border-b border-beige-border bg-beige/45 text-xs uppercase tracking-wider text-espresso-muted">
                  <tr>
                    <th className="px-6 py-3">Item Name</th>
                    <th className="px-6 py-3 text-right">Qty Sold</th>
                    <th className="px-6 py-3 text-right">Item Sales</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-beige-border/70">
                  {orders.topItems.map((item) => (
                    <tr key={item.name} className="hover:bg-ivory-soft">
                      <td className="px-6 py-3 font-medium text-espresso">{item.name}</td>
                      <td className="px-6 py-3 text-right">{item.quantity}</td>
                      <td className="px-6 py-3 text-right font-semibold text-espresso">
                        {formatCurrency(item.revenue)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}

export default Reports;
