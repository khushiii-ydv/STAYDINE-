import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Search, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { billingService } from '../../services/billingService.js';
import { getErrorMessage } from '../../services/api.js';
import { formatCurrency } from '../../utils/formatCurrency.js';
import { formatDateTime } from '../../utils/dateUtils.js';
import { Loader } from '../../components/common/Loader.jsx';
import { StatusBadge } from '../../components/common/StatusBadge.jsx';

export function PaymentHistory() {
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [methodFilter, setMethodFilter] = useState('');

  const loadPayments = useCallback(async () => {
    setLoading(true);
    try {
      const { payments: data } = await billingService.getPayments({
        search: search.trim() || undefined,
        method: methodFilter || undefined,
        limit: 50,
      });
      setPayments(data);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Failed to load payment history'));
    } finally {
      setLoading(false);
    }
  }, [search, methodFilter]);

  useEffect(() => {
    const timer = setTimeout(loadPayments, 200);
    return () => clearTimeout(timer);
  }, [loadPayments]);

  const totalCollected = payments.reduce((sum, p) => sum + Number(p.amount || 0), 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <Link
            to="/billing"
            className="mt-1 flex h-9 w-9 items-center justify-center rounded-xl border border-beige-border bg-white text-espresso hover:bg-beige/60"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <h2 className="font-display text-3xl text-espresso">Payment History</h2>
            <p className="mt-1 text-sm text-espresso-muted">
              Complete ledger of settled payments across Cash, Card, UPI, and Other methods.
            </p>
          </div>
        </div>
        <button type="button" onClick={loadPayments} className="sd-btn-secondary">
          <RefreshCw className="h-4 w-4" />
          Refresh
        </button>
      </div>

      <div className="sd-card px-5 py-4 flex items-center justify-between">
        <span className="text-sm text-espresso-muted">Total Collected (Shown)</span>
        <span className="text-2xl font-semibold text-sage">{formatCurrency(totalCollected)}</span>
      </div>

      <div className="sd-panel flex flex-col gap-3 p-3.5 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-espresso-light" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search payment #, invoice #, guest, reference..."
            className="sd-input pl-9"
          />
        </div>
        <select
          value={methodFilter}
          onChange={(e) => setMethodFilter(e.target.value)}
          className="sd-input sm:w-44"
        >
          <option value="">All Methods</option>
          <option value="CASH">Cash</option>
          <option value="CARD">Card</option>
          <option value="UPI">UPI</option>
          <option value="OTHER">Other</option>
        </select>
      </div>

      <div className="sd-card overflow-x-auto">
        {loading ? (
          <Loader label="Loading payments..." />
        ) : payments.length === 0 ? (
          <div className="p-10 text-center text-sm text-espresso-muted">
            No payment records found.
          </div>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="border-b border-beige-border bg-beige/45 text-xs uppercase tracking-wider text-espresso-muted">
              <tr>
                <th className="px-5 py-3.5">Payment #</th>
                <th className="px-5 py-3.5">Invoice</th>
                <th className="px-5 py-3.5">Method</th>
                <th className="px-5 py-3.5">Received By</th>
                <th className="px-5 py-3.5 text-right">Amount</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-beige-border/70">
              {payments.map((payment) => (
                <tr key={payment.id} className="hover:bg-ivory-soft">
                  <td className="px-5 py-3.5 font-semibold text-espresso">
                    {payment.paymentNumber}
                    {payment.referenceNumber && (
                      <p className="text-[11px] font-normal text-espresso-muted">
                        Ref: {payment.referenceNumber}
                      </p>
                    )}
                  </td>
                  <td className="px-5 py-3.5">
                    <Link
                      to={`/billing/invoices/${payment.invoice?.id}`}
                      className="font-medium text-terracotta hover:underline"
                    >
                      {payment.invoice?.invoiceNumber}
                    </Link>
                    <p className="text-xs text-espresso-muted">{payment.invoice?.billedToName}</p>
                  </td>
                  <td className="px-5 py-3.5 font-medium text-espresso">{payment.method}</td>
                  <td className="px-5 py-3.5 text-espresso-muted">
                    {payment.receivedBy?.fullName}
                  </td>
                  <td className="px-5 py-3.5 text-right font-semibold text-sage">
                    {formatCurrency(payment.amount)}
                  </td>
                  <td className="px-5 py-3.5">
                    <StatusBadge status={payment.status} />
                  </td>
                  <td className="px-5 py-3.5 text-xs text-espresso-muted">
                    {formatDateTime(payment.paidAt)}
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

export default PaymentHistory;
