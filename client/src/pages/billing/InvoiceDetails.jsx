import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Download, Printer, CreditCard } from 'lucide-react';
import { toast } from 'sonner';
import { billingService } from '../../services/billingService.js';
import { getErrorMessage } from '../../services/api.js';
import { formatCurrency } from '../../utils/formatCurrency.js';
import { formatDateTime } from '../../utils/dateUtils.js';
import { downloadInvoicePdf } from '../../utils/generateInvoicePdf.js';
import { Loader } from '../../components/common/Loader.jsx';
import { Modal } from '../../components/common/Modal.jsx';
import { StatusBadge } from '../../components/common/StatusBadge.jsx';

const PAYMENT_METHODS = ['CASH', 'CARD', 'UPI', 'OTHER'];

export function InvoiceDetails() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [payModal, setPayModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [payForm, setPayForm] = useState({ amount: '', method: 'UPI', referenceNumber: '' });

  const loadInvoice = useCallback(async () => {
    setLoading(true);
    try {
      const result = await billingService.getInvoiceById(id);
      setData(result);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not load invoice'));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadInvoice();
  }, [loadInvoice]);

  const handlePay = async (event) => {
    event.preventDefault();
    if (!data?.invoice) return;
    setSubmitting(true);
    try {
      const res = await billingService.recordPayment({
        invoiceId: data.invoice.id,
        amount: Number(payForm.amount),
        method: payForm.method,
        referenceNumber: payForm.referenceNumber.trim() || null,
        idempotencyKey: `pay-${data.invoice.id}-${Date.now()}`,
      });
      toast.success(
        res.invoice.status === 'PAID'
          ? 'Payment recorded! Invoice settled in full.'
          : 'Partial payment recorded.'
      );
      setPayModal(false);
      loadInvoice();
    } catch (error) {
      toast.error(getErrorMessage(error, 'Payment failed'));
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <Loader label="Loading invoice..." />;
  if (!data?.invoice) {
    return (
      <div className="sd-card p-8 text-center">
        <p className="text-sm text-espresso-muted mb-4">Invoice not found.</p>
        <Link to="/billing" className="sd-btn-primary">
          Back to Billing
        </Link>
      </div>
    );
  }

  const { invoice, business } = data;

  return (
    <div className="space-y-6">
      {/* Toolbar (hidden in print) */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between print:hidden">
        <Link to="/billing" className="sd-btn-secondary w-fit">
          <ArrowLeft className="h-4 w-4" />
          Back to Invoices
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => window.print()} className="sd-btn-secondary">
            <Printer className="h-4 w-4" />
            Print
          </button>
          <button
            type="button"
            onClick={() => downloadInvoicePdf(invoice, business)}
            className="sd-btn-secondary"
          >
            <Download className="h-4 w-4" />
            Download PDF
          </button>
          {Number(invoice.balanceAmount) > 0 && invoice.status !== 'CANCELLED' && (
            <button
              type="button"
              onClick={() => {
                setPayForm({
                  amount: String(Number(invoice.balanceAmount)),
                  method: 'UPI',
                  referenceNumber: '',
                });
                setPayModal(true);
              }}
              className="sd-btn-primary"
            >
              <CreditCard className="h-4 w-4" />
              Record Payment
            </button>
          )}
        </div>
      </div>

      {/* Printable Invoice Card */}
      <article className="sd-card overflow-hidden print:shadow-none print:border-none">
        <div className="bg-espresso px-8 py-6 text-ivory flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-b-4 border-terracotta">
          <div>
            <h2 className="font-display text-3xl text-ivory">
              {business.business_name || 'StayDine Boutique Hotel & Kitchen'}
            </h2>
            <p className="text-xs text-ivory/75">
              {[business.business_address, business.business_phone, business.business_gstin && `GSTIN: ${business.business_gstin}`]
                .filter(Boolean)
                .join(' · ') || 'Tax Invoice'}
            </p>
          </div>
          <div className="sm:text-right">
            <p className="text-xs uppercase tracking-widest text-terracotta font-semibold">
              {invoice.invoiceType} Invoice
            </p>
            <p className="font-mono text-sm font-semibold text-ivory mt-0.5">
              {invoice.invoiceNumber}
            </p>
          </div>
        </div>

        <div className="p-8 space-y-6">
          <div className="grid gap-4 sm:grid-cols-3 border-b border-beige-border pb-5 text-sm">
            <div>
              <p className="text-xs uppercase tracking-wider text-espresso-muted">Billed To</p>
              <p className="mt-1 font-semibold text-espresso">{invoice.billedToName}</p>
              {invoice.tableOrRoomSnapshot && (
                <p className="text-xs text-espresso-muted">{invoice.tableOrRoomSnapshot}</p>
              )}
            </div>
            <div>
              <p className="text-xs uppercase tracking-wider text-espresso-muted">Invoice Date</p>
              <p className="mt-1 font-medium text-espresso">
                {formatDateTime(invoice.finalizedAt || invoice.createdAt)}
              </p>
              <p className="text-xs text-espresso-muted">Issued by {invoice.issuedBy?.fullName}</p>
            </div>
            <div className="sm:text-right">
              <p className="text-xs uppercase tracking-wider text-espresso-muted mb-1">Status</p>
              <StatusBadge status={invoice.status} />
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-beige-border bg-white">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-beige-border bg-beige/45 text-xs uppercase tracking-wider text-espresso-muted">
                <tr>
                  <th className="px-4 py-3">Description</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3 text-right">Qty</th>
                  <th className="px-4 py-3 text-right">Unit Price</th>
                  <th className="px-4 py-3 text-right">Line Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-beige-border/70">
                {invoice.items.map((item) => (
                  <tr key={item.id}>
                    <td className="px-4 py-3 font-medium text-espresso">{item.description}</td>
                    <td className="px-4 py-3 text-xs text-espresso-muted">
                      {item.revenueCategory.replace('_', ' ')}
                    </td>
                    <td className="px-4 py-3 text-right">{item.quantity}</td>
                    <td className="px-4 py-3 text-right text-espresso-muted">
                      {formatCurrency(item.unitPriceSnapshot)}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-espresso">
                      {formatCurrency(item.lineTotal)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex justify-end">
            <div className="w-full max-w-sm sd-panel p-5 space-y-2 text-sm">
              <div className="flex justify-between text-espresso-muted">
                <span>Subtotal</span>
                <span>{formatCurrency(invoice.subtotal)}</span>
              </div>
              {Number(invoice.discountAmount) > 0 && (
                <div className="flex justify-between text-sage">
                  <span>
                    Discount{invoice.discountReason ? ` (${invoice.discountReason})` : ''}
                  </span>
                  <span>-{formatCurrency(invoice.discountAmount)}</span>
                </div>
              )}
              <div className="flex justify-between text-espresso-muted">
                <span>GST / Tax ({Number(invoice.taxRateSnapshot)}%)</span>
                <span>{formatCurrency(invoice.taxAmount)}</span>
              </div>
              <div className="flex justify-between border-t border-beige-border pt-2.5 text-base font-semibold text-espresso">
                <span>Total Payable</span>
                <span className="text-terracotta">{formatCurrency(invoice.totalAmount)}</span>
              </div>
              <div className="flex justify-between text-xs text-sage">
                <span>Amount Paid</span>
                <span>{formatCurrency(invoice.paidAmount)}</span>
              </div>
              <div className="flex justify-between text-sm font-semibold text-espresso">
                <span>Balance Due</span>
                <span>{formatCurrency(invoice.balanceAmount)}</span>
              </div>
            </div>
          </div>

          {invoice.payments?.length > 0 && (
            <div className="border-t border-beige-border pt-5 space-y-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-espresso-muted">
                Payment Transactions
              </h3>
              <div className="space-y-2">
                {invoice.payments.map((payment) => (
                  <div
                    key={payment.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-beige-border bg-white px-4 py-2.5 text-xs"
                  >
                    <div>
                      <span className="font-semibold text-espresso">{payment.paymentNumber}</span>
                      <span className="mx-2 text-espresso-light">·</span>
                      <span className="font-medium text-espresso-muted">{payment.method}</span>
                      {payment.referenceNumber && (
                        <>
                          <span className="mx-2 text-espresso-light">·</span>
                          <span className="text-espresso-muted">Ref: {payment.referenceNumber}</span>
                        </>
                      )}
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-espresso-muted">{formatDateTime(payment.paidAt)}</span>
                      <span className="font-semibold text-sage">
                        {formatCurrency(payment.amount)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </article>

      <Modal
        open={payModal}
        onClose={() => !submitting && setPayModal(false)}
        title="Record Payment"
        subtitle={`Remaining balance: ${formatCurrency(invoice.balanceAmount)}`}
        size="sm"
      >
        <form onSubmit={handlePay} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-espresso">Amount (₹)</label>
            <input
              type="number"
              step="0.01"
              min="0.01"
              max={Number(invoice.balanceAmount)}
              required
              value={payForm.amount}
              onChange={(e) => setPayForm((p) => ({ ...p, amount: e.target.value }))}
              className="sd-input"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            {PAYMENT_METHODS.map((method) => (
              <button
                key={method}
                type="button"
                onClick={() => setPayForm((p) => ({ ...p, method }))}
                className={`rounded-xl border py-2 text-xs font-semibold ${
                  payForm.method === method
                    ? 'border-terracotta bg-terracotta text-ivory'
                    : 'border-beige-border bg-white text-espresso'
                }`}
              >
                {method}
              </button>
            ))}
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-espresso">
              Reference # (Optional)
            </label>
            <input
              type="text"
              value={payForm.referenceNumber}
              onChange={(e) => setPayForm((p) => ({ ...p, referenceNumber: e.target.value }))}
              className="sd-input"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setPayModal(false)} className="sd-btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={submitting} className="sd-btn-primary">
              {submitting ? 'Saving...' : 'Confirm Payment'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export default InvoiceDetails;
