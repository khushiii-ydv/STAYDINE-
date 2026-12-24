import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Receipt,
  CreditCard,
  Download,
  RefreshCw,
  UtensilsCrossed,
  Clock,
  Sparkles,
  ExternalLink,
} from 'lucide-react';
import { toast } from 'sonner';
import { billingService } from '../../services/billingService.js';
import { getErrorMessage } from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useSocket } from '../../hooks/useSocket.js';
import { ROLES } from '../../utils/roles.js';
import { formatCurrency } from '../../utils/formatCurrency.js';
import { formatElapsedMinutes } from '../../utils/dateUtils.js';
import { downloadInvoicePdf } from '../../utils/generateInvoicePdf.js';
import { Loader } from '../../components/common/Loader.jsx';
import { Modal } from '../../components/common/Modal.jsx';
import { StatusBadge } from '../../components/common/StatusBadge.jsx';

const PAYMENT_METHODS = ['CASH', 'CARD', 'UPI', 'OTHER'];

export function RestaurantBilling() {
  const { hasPermission } = useAuth();
  const canDiscount = hasPermission(['billing.discount_limited', 'billing.discount_full']);

  const [sessions, setSessions] = useState([]);
  const [taxes, setTaxes] = useState([]);
  const [loading, setLoading] = useState(true);

  const [selectedSessionId, setSelectedSessionId] = useState(null);
  const [preview, setPreview] = useState(null);
  const [previewLoading, setPreviewLoading] = useState(false);

  const [billedToName, setBilledToName] = useState('');
  const [taxConfigId, setTaxConfigId] = useState('');
  const [discountType, setDiscountType] = useState('');
  const [discountValue, setDiscountValue] = useState('');
  const [discountReason, setDiscountReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [payModal, setPayModal] = useState(false);
  const [payInvoice, setPayInvoice] = useState(null);
  const [payForm, setPayForm] = useState({
    amount: '',
    method: 'UPI',
    referenceNumber: '',
    notes: '',
  });

  const loadSessions = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    try {
      const [sessionData, taxData] = await Promise.all([
        billingService.getBillableRestaurantSessions(),
        billingService.getTaxes({ appliesTo: 'RESTAURANT', activeOnly: true }),
      ]);
      setSessions(sessionData);
      setTaxes(taxData);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Failed to load restaurant billing queue'));
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSessions();
  }, [loadSessions]);

  const loadPreview = useCallback(
    async (sessionId, opts = {}) => {
      if (!sessionId) {
        setPreview(null);
        return;
      }
      setPreviewLoading(true);
      try {
        const data = await billingService.previewRestaurantBill(sessionId, {
          taxConfigId: opts.taxConfigId || undefined,
          discountType: opts.discountType || undefined,
          discountValue: opts.discountValue || undefined,
        });
        setPreview(data);
        if (!opts.keepTax && data.taxConfig?.id) {
          setTaxConfigId(data.taxConfig.id);
        }
      } catch (error) {
        toast.error(getErrorMessage(error, 'Could not calculate bill preview'));
      } finally {
        setPreviewLoading(false);
      }
    },
    []
  );

  useSocket({
    'table:updated': () => loadSessions({ silent: true }),
    'invoice:updated': () => {
      loadSessions({ silent: true });
      if (selectedSessionId) loadPreview(selectedSessionId, { taxConfigId, keepTax: true });
    },
  });

  const selectSession = (session) => {
    setSelectedSessionId(session.id);
    setBilledToName(`Table ${session.table?.tableNumber} Guest`);
    setDiscountType('');
    setDiscountValue('');
    setDiscountReason('');
    setTaxConfigId('');
    loadPreview(session.id);
  };

  useEffect(() => {
    if (!selectedSessionId) return;
    if (preview?.existingInvoice) return;
    const timer = setTimeout(() => {
      loadPreview(selectedSessionId, {
        taxConfigId,
        discountType: canDiscount ? discountType : '',
        discountValue: canDiscount ? discountValue : 0,
        keepTax: true,
      });
    }, 250);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [taxConfigId, discountType, discountValue]);

  const handleGenerateInvoice = async () => {
    if (!selectedSessionId) return;
    setSubmitting(true);
    try {
      const invoice = await billingService.generateRestaurantInvoice(selectedSessionId, {
        billedToName: billedToName.trim() || undefined,
        taxConfigId: taxConfigId || null,
        discountType: canDiscount && discountType ? discountType : null,
        discountValue: canDiscount && discountValue ? Number(discountValue) : 0,
        discountReason: canDiscount && discountReason.trim() ? discountReason.trim() : null,
      });
      toast.success(`Invoice ${invoice.invoiceNumber} generated`);
      await loadSessions({ silent: true });
      await loadPreview(selectedSessionId, { keepTax: true });
    } catch (error) {
      toast.error(getErrorMessage(error, 'Failed to generate invoice'));
    } finally {
      setSubmitting(false);
    }
  };

  const openPaymentModal = (invoice) => {
    setPayInvoice(invoice);
    setPayForm({
      amount: String(Number(invoice.balanceAmount)),
      method: 'UPI',
      referenceNumber: '',
      notes: '',
    });
    setPayModal(true);
  };

  const handleRecordPayment = async (event) => {
    event.preventDefault();
    if (!payInvoice) return;
    setSubmitting(true);
    try {
      const result = await billingService.recordPayment({
        invoiceId: payInvoice.id,
        amount: Number(payForm.amount),
        method: payForm.method,
        referenceNumber: payForm.referenceNumber.trim() || null,
        notes: payForm.notes.trim() || null,
        idempotencyKey: `pay-${payInvoice.id}-${Date.now()}`,
      });
      toast.success(
        result.invoice.status === 'PAID'
          ? 'Invoice paid! Table moved to Needs Cleaning.'
          : 'Partial payment recorded.'
      );
      setPayModal(false);
      await loadSessions({ silent: true });
      if (result.invoice.status === 'PAID') {
        setSelectedSessionId(null);
        setPreview(null);
      } else if (selectedSessionId) {
        await loadPreview(selectedSessionId, { keepTax: true });
      }
    } catch (error) {
      toast.error(getErrorMessage(error, 'Payment failed'));
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <Loader label="Loading active dining bills..." />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-3xl text-espresso">Restaurant Billing</h2>
          <p className="mt-1 text-sm text-espresso-muted">
            Generate GST-calculated invoices, settle payments, and download PDF receipts. Settled
            tables move automatically to <strong>Needs Cleaning</strong>.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => loadSessions()} className="sd-btn-secondary">
            <RefreshCw className="h-4 w-4" />
            Refresh
          </button>
          <Link to="/billing" className="sd-btn-secondary">
            All Invoices
          </Link>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12 items-start">
        {/* Active Sessions List */}
        <div className="lg:col-span-5 space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-espresso-muted">
            Active &amp; Billed Tables ({sessions.length})
          </h3>

          {sessions.length === 0 ? (
            <div className="sd-card p-8 text-center">
              <UtensilsCrossed className="mx-auto mb-3 h-7 w-7 text-espresso-light" />
              <p className="text-sm font-medium text-espresso">No active dining sessions</p>
              <p className="mt-1 text-xs text-espresso-muted">
                Open a table from the floor map to place orders and generate a bill.
              </p>
            </div>
          ) : (
            sessions.map((session) => {
              const isSelected = session.id === selectedSessionId;
              return (
                <button
                  key={session.id}
                  type="button"
                  onClick={() => selectSession(session)}
                  className={`sd-card w-full p-4 text-left transition-all ${
                    isSelected
                      ? 'border-terracotta ring-2 ring-terracotta/20'
                      : 'hover:border-terracotta/45'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-display text-xl text-espresso">
                        Table {session.table?.tableNumber}
                      </p>
                      <p className="mt-0.5 flex items-center gap-2 text-xs text-espresso-muted">
                        <span>{session.table?.section}</span>
                        <span>·</span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          {formatElapsedMinutes(session.startedAt)}
                        </span>
                      </p>
                    </div>
                    <StatusBadge
                      status={session.invoice ? session.invoice.status : session.status}
                    />
                  </div>
                  <div className="mt-3 flex items-center justify-between border-t border-beige-border pt-2.5 text-xs">
                    <span className="text-espresso-muted">
                      {session.orderCount} orders · {session.itemCount} items
                    </span>
                    <span className="text-sm font-semibold text-espresso">
                      {formatCurrency(
                        session.invoice ? session.invoice.totalAmount : session.subtotal
                      )}
                    </span>
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Bill Preview & Settlement Panel */}
        <div className="lg:col-span-7">
          {!selectedSessionId ? (
            <div className="sd-card p-10 text-center">
              <Receipt className="mx-auto mb-3 h-8 w-8 text-espresso-light" />
              <p className="text-sm font-medium text-espresso">Select a dining table</p>
              <p className="mt-1 text-xs text-espresso-muted">
                Choose an active or billed table on the left to preview its bill, apply tax,
                generate the invoice, or collect payment.
              </p>
            </div>
          ) : previewLoading && !preview ? (
            <Loader label="Calculating bill..." />
          ) : preview?.existingInvoice ? (
            /* Finalized Invoice View */
            <div className="sd-card p-6 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-beige-border pb-4">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-display text-2xl text-espresso">
                      {preview.existingInvoice.invoiceNumber}
                    </h3>
                    <StatusBadge status={preview.existingInvoice.status} />
                  </div>
                  <p className="mt-1 text-xs text-espresso-muted">
                    {preview.existingInvoice.billedToName} · Table{' '}
                    {preview.session?.table?.tableNumber}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => downloadInvoicePdf(preview.existingInvoice, preview.business)}
                    className="sd-btn-secondary py-2 text-xs"
                  >
                    <Download className="h-3.5 w-3.5" />
                    PDF
                  </button>
                  <Link
                    to={`/billing/invoices/${preview.existingInvoice.id}`}
                    className="sd-btn-secondary py-2 text-xs"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    Open Invoice
                  </Link>
                </div>
              </div>

              <div className="rounded-xl border border-beige-border bg-white overflow-hidden">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-beige-border bg-beige/40 text-espresso-muted">
                    <tr>
                      <th className="px-4 py-2.5">Item</th>
                      <th className="px-4 py-2.5 text-right">Qty</th>
                      <th className="px-4 py-2.5 text-right">Unit Price</th>
                      <th className="px-4 py-2.5 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-beige-border/60">
                    {preview.existingInvoice.items.map((item) => (
                      <tr key={item.id}>
                        <td className="px-4 py-2.5 font-medium text-espresso">
                          {item.description}
                        </td>
                        <td className="px-4 py-2.5 text-right">{item.quantity}</td>
                        <td className="px-4 py-2.5 text-right text-espresso-muted">
                          {formatCurrency(item.unitPriceSnapshot)}
                        </td>
                        <td className="px-4 py-2.5 text-right font-semibold text-espresso">
                          {formatCurrency(item.lineTotal)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="sd-panel p-4 space-y-1.5 text-sm">
                <div className="flex justify-between text-espresso-muted">
                  <span>Subtotal</span>
                  <span>{formatCurrency(preview.existingInvoice.subtotal)}</span>
                </div>
                {Number(preview.existingInvoice.discountAmount) > 0 && (
                  <div className="flex justify-between text-sage">
                    <span>Discount</span>
                    <span>-{formatCurrency(preview.existingInvoice.discountAmount)}</span>
                  </div>
                )}
                <div className="flex justify-between text-espresso-muted">
                  <span>Tax ({Number(preview.existingInvoice.taxRateSnapshot)}%)</span>
                  <span>{formatCurrency(preview.existingInvoice.taxAmount)}</span>
                </div>
                <div className="flex justify-between border-t border-beige-border pt-2 font-semibold text-espresso">
                  <span>Total</span>
                  <span>{formatCurrency(preview.existingInvoice.totalAmount)}</span>
                </div>
                <div className="flex justify-between text-xs text-sage">
                  <span>Paid</span>
                  <span>{formatCurrency(preview.existingInvoice.paidAmount)}</span>
                </div>
                <div className="flex justify-between text-sm font-semibold text-terracotta">
                  <span>Balance Due</span>
                  <span>{formatCurrency(preview.existingInvoice.balanceAmount)}</span>
                </div>
              </div>

              <div className="flex items-start gap-2 rounded-xl border border-status-cleaning/30 bg-[#FBF4E7] px-3.5 py-2.5 text-xs text-espresso">
                <Sparkles className="h-4 w-4 text-status-cleaning shrink-0 mt-0.5" />
                <span>
                  Once paid in full, the dining session closes and Table{' '}
                  <strong>{preview.session?.table?.tableNumber}</strong> is automatically marked{' '}
                  <strong>Needs Cleaning</strong>.
                </span>
              </div>

              {Number(preview.existingInvoice.balanceAmount) > 0 && (
                <button
                  type="button"
                  onClick={() => openPaymentModal(preview.existingInvoice)}
                  className="sd-btn-primary w-full py-3"
                >
                  <CreditCard className="h-4 w-4" />
                  Collect Payment ({formatCurrency(preview.existingInvoice.balanceAmount)})
                </button>
              )}
            </div>
          ) : preview ? (
            /* Pre-Invoice Builder */
            <div className="sd-card p-6 space-y-5">
              <div className="border-b border-beige-border pb-3 flex items-center justify-between">
                <div>
                  <h3 className="font-display text-2xl text-espresso">
                    Bill Preview · Table {preview.session?.table?.tableNumber}
                  </h3>
                  <p className="text-xs text-espresso-muted">
                    Server-verified calculation using configurable GST settings
                  </p>
                </div>
                <StatusBadge status={preview.session?.status} />
              </div>

              <div className="rounded-xl border border-beige-border bg-white overflow-hidden">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-beige-border bg-beige/40 text-espresso-muted">
                    <tr>
                      <th className="px-4 py-2.5">Item</th>
                      <th className="px-4 py-2.5 text-right">Qty</th>
                      <th className="px-4 py-2.5 text-right">Price</th>
                      <th className="px-4 py-2.5 text-right">Line Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-beige-border/60">
                    {preview.lineItems.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="px-4 py-6 text-center text-espresso-muted">
                          No items ordered yet on this table.
                        </td>
                      </tr>
                    ) : (
                      preview.lineItems.map((item) => (
                        <tr key={item.orderItemId}>
                          <td className="px-4 py-2.5 font-medium text-espresso">
                            {item.description}
                          </td>
                          <td className="px-4 py-2.5 text-right">{item.quantity}</td>
                          <td className="px-4 py-2.5 text-right text-espresso-muted">
                            {formatCurrency(item.unitPrice)}
                          </td>
                          <td className="px-4 py-2.5 text-right font-semibold text-espresso">
                            {formatCurrency(item.lineTotal)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-espresso">
                    Billed To Name
                  </label>
                  <input
                    type="text"
                    value={billedToName}
                    onChange={(e) => setBilledToName(e.target.value)}
                    className="sd-input py-2"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-espresso">
                    Tax / GST Configuration
                  </label>
                  <select
                    value={taxConfigId}
                    onChange={(e) => setTaxConfigId(e.target.value)}
                    className="sd-input py-2"
                  >
                    {taxes.length === 0 && <option value="">No Tax (0%)</option>}
                    {taxes.map((tax) => (
                      <option key={tax.id} value={tax.id}>
                        {tax.name} ({Number(tax.rate)}%)
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {canDiscount && (
                <div className="grid gap-3 sm:grid-cols-3 rounded-xl border border-beige-border bg-ivory-soft p-3.5">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-espresso">Discount</label>
                    <select
                      value={discountType}
                      onChange={(e) => setDiscountType(e.target.value)}
                      className="sd-input py-2 text-xs"
                    >
                      <option value="">None</option>
                      <option value="PERCENTAGE">Percentage (%)</option>
                      <option value="FIXED">Fixed Amount (₹)</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-espresso">Value</label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      disabled={!discountType}
                      value={discountValue}
                      onChange={(e) => setDiscountValue(e.target.value)}
                      className="sd-input py-2 text-xs"
                      placeholder={discountType === 'PERCENTAGE' ? 'Max 10% for manager' : '0.00'}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-espresso">Reason</label>
                    <input
                      type="text"
                      disabled={!discountType}
                      value={discountReason}
                      onChange={(e) => setDiscountReason(e.target.value)}
                      className="sd-input py-2 text-xs"
                      placeholder="Loyalty / Promo"
                    />
                  </div>
                </div>
              )}

              <div className="sd-panel p-4 space-y-1.5 text-sm">
                <div className="flex justify-between text-espresso-muted">
                  <span>Subtotal</span>
                  <span>{formatCurrency(preview.totals.subtotal)}</span>
                </div>
                {preview.totals.discountAmount > 0 && (
                  <div className="flex justify-between text-sage">
                    <span>Discount</span>
                    <span>-{formatCurrency(preview.totals.discountAmount)}</span>
                  </div>
                )}
                <div className="flex justify-between text-espresso-muted">
                  <span>GST / Tax ({preview.totals.taxRateSnapshot}%)</span>
                  <span>{formatCurrency(preview.totals.taxAmount)}</span>
                </div>
                <div className="flex justify-between border-t border-beige-border pt-2 text-base font-semibold text-espresso">
                  <span>Payable Total</span>
                  <span className="text-terracotta">
                    {formatCurrency(preview.totals.totalAmount)}
                  </span>
                </div>
              </div>

              <button
                type="button"
                disabled={submitting || preview.lineItems.length === 0}
                onClick={handleGenerateInvoice}
                className="sd-btn-primary w-full py-3"
              >
                <Receipt className="h-4 w-4" />
                {submitting ? 'Generating Invoice...' : 'Generate Final Invoice'}
              </button>
            </div>
          ) : null}
        </div>
      </div>

      {/* Collect Payment Modal */}
      <Modal
        open={payModal && Boolean(payInvoice)}
        onClose={() => !submitting && setPayModal(false)}
        title={`Collect Payment · ${payInvoice?.invoiceNumber || ''}`}
        subtitle={`Remaining balance: ${formatCurrency(payInvoice?.balanceAmount || 0)}`}
        size="sm"
      >
        <form onSubmit={handleRecordPayment} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-espresso">Amount (₹)</label>
            <input
              type="number"
              step="0.01"
              min="0.01"
              max={Number(payInvoice?.balanceAmount || 0)}
              required
              value={payForm.amount}
              onChange={(e) => setPayForm((p) => ({ ...p, amount: e.target.value }))}
              className="sd-input"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-espresso">Payment Method</label>
            <div className="grid grid-cols-2 gap-2">
              {PAYMENT_METHODS.map((method) => (
                <button
                  key={method}
                  type="button"
                  onClick={() => setPayForm((p) => ({ ...p, method }))}
                  className={`rounded-xl border py-2 text-xs font-semibold transition-colors ${
                    payForm.method === method
                      ? 'border-terracotta bg-terracotta text-ivory'
                      : 'border-beige-border bg-white text-espresso hover:bg-beige/40'
                  }`}
                >
                  {method}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-espresso">
              Reference / UTR (Optional)
            </label>
            <input
              type="text"
              value={payForm.referenceNumber}
              onChange={(e) => setPayForm((p) => ({ ...p, referenceNumber: e.target.value }))}
              className="sd-input"
              placeholder="Transaction ref #"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setPayModal(false)} className="sd-btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={submitting} className="sd-btn-primary">
              <CreditCard className="h-4 w-4" />
              {submitting ? 'Recording...' : 'Confirm Payment'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export default RestaurantBilling;
