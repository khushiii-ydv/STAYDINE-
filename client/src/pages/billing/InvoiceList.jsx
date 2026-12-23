import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, Eye, CreditCard, UtensilsCrossed, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { billingService } from '../../services/billingService.js';
import { getErrorMessage } from '../../services/api.js';
import { formatCurrency } from '../../utils/formatCurrency.js';
import { formatDateTime } from '../../utils/dateUtils.js';
import { Loader } from '../../components/common/Loader.jsx';
import { StatusBadge } from '../../components/common/StatusBadge.jsx';

export function InvoiceList() {
  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const loadInvoices = useCallback(async () => {
    setLoading(true);
    try {
      const { invoices: data } = await billingService.getInvoices({
        search: search.trim() || undefined,
        invoiceType: typeFilter || undefined,
        status: statusFilter || undefined,
        fromDate: fromDate || undefined,
        toDate: toDate || undefined,
        limit: 50,
      });
      setInvoices(data);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Failed to load invoices'));
    } finally {
      setLoading(false);
    }
  }, [search, typeFilter, statusFilter, fromDate, toDate]);

  useEffect(() => {
    const timer = setTimeout(loadInvoices, 200);
    return () => clearTimeout(timer);
  }, [loadInvoices]);

  const totals = invoices.reduce(
    (acc, inv) => {
      acc.total += Number(inv.totalAmount || 0);
      acc.paid += Number(inv.paidAmount || 0);
      acc.balance += Number(inv.balanceAmount || 0);
      return acc;
    },
    { total: 0, paid: 0, balance: 0 }
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-3xl text-espresso">Billing &amp; Invoices</h2>
          <p className="mt-1 text-sm text-espresso-muted">
            Centralized restaurant, lodging, and consolidated invoices with payment tracking.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={loadInvoices} className="sd-btn-secondary">
            <RefreshCw className="h-4 w-4" />
          </button>
          <Link to="/billing/payments" className="sd-btn-secondary">
            <CreditCard className="h-4 w-4" />
            Payment History
          </Link>
          <Link to="/billing/restaurant" className="sd-btn-primary">
            <UtensilsCrossed className="h-4 w-4" />
            Restaurant Billing
          </Link>
        </div>
      </div>

      {/* Totals */}
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="sd-card px-5 py-4">
          <p className="text-xs font-medium text-espresso-muted">Invoiced Total (Shown)</p>
          <p className="mt-1 text-2xl font-semibold text-espresso">{formatCurrency(totals.total)}</p>
        </div>
        <div className="sd-card px-5 py-4">
          <p className="text-xs font-medium text-espresso-muted">Collected</p>
          <p className="mt-1 text-2xl font-semibold text-sage">{formatCurrency(totals.paid)}</p>
        </div>
        <div className="sd-card px-5 py-4">
          <p className="text-xs font-medium text-espresso-muted">Outstanding Balance</p>
          <p className="mt-1 text-2xl font-semibold text-terracotta">
            {formatCurrency(totals.balance)}
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="sd-panel grid gap-3 p-3.5 md:grid-cols-5">
        <div className="relative md:col-span-2">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-espresso-light" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search invoice #, guest, table/room..."
            className="sd-input pl-9"
          />
        </div>
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="sd-input"
        >
          <option value="">All Types</option>
          <option value="RESTAURANT">Restaurant</option>
          <option value="LODGING">Lodging</option>
          <option value="CONSOLIDATED">Consolidated</option>
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="sd-input"
        >
          <option value="">All Statuses</option>
          <option value="UNPAID">Unpaid</option>
          <option value="PARTIALLY_PAID">Partially Paid</option>
          <option value="PAID">Paid</option>
          <option value="CANCELLED">Cancelled</option>
        </select>
        <div className="flex gap-2">
          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="sd-input px-2.5 text-xs"
            title="From date"
          />
          <input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="sd-input px-2.5 text-xs"
            title="To date"
          />
        </div>
      </div>

      {/* Table */}
      <div className="sd-card overflow-x-auto">
        {loading ? (
          <Loader label="Loading invoices..." />
        ) : invoices.length === 0 ? (
          <div className="p-10 text-center text-sm text-espresso-muted">
            No invoices found matching the current filters.
          </div>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="border-b border-beige-border bg-beige/45 text-xs uppercase tracking-wider text-espresso-muted">
              <tr>
                <th className="px-5 py-3.5">Invoice #</th>
                <th className="px-5 py-3.5">Type</th>
                <th className="px-5 py-3.5">Billed To</th>
                <th className="px-5 py-3.5 text-right">Total</th>
                <th className="px-5 py-3.5 text-right">Balance</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5">Date</th>
                <th className="px-5 py-3.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-beige-border/70">
              {invoices.map((inv) => (
                <tr key={inv.id} className="hover:bg-ivory-soft">
                  <td className="px-5 py-3.5 font-semibold text-espresso">{inv.invoiceNumber}</td>
                  <td className="px-5 py-3.5 text-xs font-medium text-espresso-muted">
                    {inv.invoiceType}
                  </td>
                  <td className="px-5 py-3.5">
                    <p className="font-medium text-espresso">{inv.billedToName}</p>
                    {inv.tableOrRoomSnapshot && (
                      <p className="text-xs text-espresso-muted">{inv.tableOrRoomSnapshot}</p>
                    )}
                  </td>
                  <td className="px-5 py-3.5 text-right font-semibold text-espresso">
                    {formatCurrency(inv.totalAmount)}
                  </td>
                  <td className="px-5 py-3.5 text-right font-medium text-terracotta">
                    {formatCurrency(inv.balanceAmount)}
                  </td>
                  <td className="px-5 py-3.5">
                    <StatusBadge status={inv.status} />
                  </td>
                  <td className="px-5 py-3.5 text-xs text-espresso-muted">
                    {formatDateTime(inv.finalizedAt || inv.createdAt)}
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <Link
                      to={`/billing/invoices/${inv.id}`}
                      className="inline-flex items-center gap-1 rounded-lg border border-beige-border bg-white px-2.5 py-1.5 text-xs font-medium text-espresso hover:bg-beige/60"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      View
                    </Link>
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

export default InvoiceList;
