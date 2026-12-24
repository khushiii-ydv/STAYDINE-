import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Plus,
  CreditCard,
  AlertTriangle,
  CheckCircle2,
  Download,
  LogOut,
} from 'lucide-react';
import { toast } from 'sonner';
import { billingService } from '../../services/billingService.js';
import { roomService } from '../../services/roomService.js';
import { getErrorMessage } from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { ROLES } from '../../utils/roles.js';
import { formatCurrency } from '../../utils/formatCurrency.js';
import { formatDate, formatDateTime } from '../../utils/dateUtils.js';
import { downloadInvoicePdf } from '../../utils/generateInvoicePdf.js';
import { Loader } from '../../components/common/Loader.jsx';
import { Modal } from '../../components/common/Modal.jsx';
import { StatusBadge } from '../../components/common/StatusBadge.jsx';

const PAYMENT_METHODS = ['CASH', 'CARD', 'UPI', 'OTHER'];

export function CheckOut() {
  const { stayId } = useParams();
  const navigate = useNavigate();
  const { hasPermission } = useAuth();
  const canOverride = hasPermission(['billing.discount_full', 'stays.manage']);

  const [preview, setPreview] = useState(null);
  const [taxes, setTaxes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [taxConfigId, setTaxConfigId] = useState('');
  const [discountType, setDiscountType] = useState('');
  const [discountValue, setDiscountValue] = useState('');
  const [discountReason, setDiscountReason] = useState('');
  const [nightsOverride, setNightsOverride] = useState('');
  const [allowOverride, setAllowOverride] = useState(false);

  const [payments, setPayments] = useState([
    { amount: '', method: 'CARD', referenceNumber: '' },
  ]);

  const [chargeModal, setChargeModal] = useState(false);
  const [chargeForm, setChargeForm] = useState({
    category: 'LAUNDRY',
    description: '',
    quantity: 1,
    unitPrice: '',
  });

  const loadPreview = useCallback(
    async (opts = {}) => {
      if (!opts.silent) setLoading(true);
      try {
        const [prev, taxList] = await Promise.all([
          billingService.previewStayBill(stayId, {
            taxConfigId: opts.taxConfigId || undefined,
            discountType: opts.discountType || undefined,
            discountValue: opts.discountValue || undefined,
            billableNightsOverride: opts.nightsOverride || undefined,
          }),
          billingService.getTaxes({ appliesTo: 'LODGING', activeOnly: true }),
        ]);
        setPreview(prev);
        setTaxes(taxList);
        if (!opts.keepTax && prev.taxConfig?.id) {
          setTaxConfigId(prev.taxConfig.id);
        }
        if (!opts.keepPayments) {
          const targetAmt = prev.existingInvoice
            ? Number(prev.existingInvoice.balanceAmount)
            : prev.totals.totalAmount;
          setPayments([{ amount: targetAmt.toFixed(2), method: 'CARD', referenceNumber: '' }]);
        }
      } catch (error) {
        toast.error(getErrorMessage(error, 'Could not load checkout folio'));
      } finally {
        if (!opts.silent) setLoading(false);
      }
    },
    [stayId]
  );

  useEffect(() => {
    loadPreview();
  }, [loadPreview]);

  useEffect(() => {
    if (!preview || preview.existingInvoice) return;
    const timer = setTimeout(() => {
      loadPreview({
        silent: true,
        keepTax: true,
        taxConfigId,
        discountType,
        discountValue,
        nightsOverride,
      });
    }, 300);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [taxConfigId, discountType, discountValue, nightsOverride]);

  const handleAddCharge = async (event) => {
    event.preventDefault();
    setSubmitting(true);
    try {
      await roomService.addRoomCharge(stayId, {
        ...chargeForm,
        quantity: Number(chargeForm.quantity) || 1,
        unitPrice: Number(chargeForm.unitPrice),
      });
      toast.success('Extra charge added to guest folio');
      setChargeModal(false);
      setChargeForm({ category: 'LAUNDRY', description: '', quantity: 1, unitPrice: '' });
      loadPreview({ silent: true, keepTax: true, taxConfigId, discountType, discountValue, nightsOverride });
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not add room charge'));
    } finally {
      setSubmitting(false);
    }
  };

  const addPaymentSplit = () => {
    setPayments((prev) => [...prev, { amount: '', method: 'UPI', referenceNumber: '' }]);
  };

  const handleCheckOut = async () => {
    if (!preview) return;
    setSubmitting(true);
    try {
      const validPayments = payments
        .filter((p) => Number(p.amount) > 0)
        .map((p, idx) => ({
          amount: Number(p.amount),
          method: p.method,
          referenceNumber: p.referenceNumber.trim() || null,
          idempotencyKey: `co-${stayId}-${idx}-${Date.now()}`,
        }));

      const res = await roomService.checkOut(stayId, {
        taxConfigId: taxConfigId || null,
        discountType: discountType || null,
        discountValue: discountValue ? Number(discountValue) : 0,
        discountReason: discountReason.trim() || null,
        billableNightsOverride: nightsOverride ? Number(nightsOverride) : null,
        allowManagerOverride: allowOverride,
        payments: validPayments,
      });

      toast.success(
        `Checkout complete! Invoice ${res.invoice.invoiceNumber} issued. Room marked for Housekeeping.`
      );
      navigate(`/billing/invoices/${res.invoice.id}`);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Checkout failed'));
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <Loader label="Preparing consolidated checkout invoice..." />;
  if (!preview) {
    return (
      <div className="sd-card p-8 text-center">
        <p className="text-sm text-espresso-muted mb-4">Guest stay not found.</p>
        <Link to="/rooms" className="sd-btn-primary">
          Back to Rooms
        </Link>
      </div>
    );
  }

  const { stay, totals, warnings, existingInvoice } = preview;
  const hasWarnings = warnings.openKotCount > 0 || warnings.unsentItemCount > 0;
  const paymentSum = payments.reduce((sum, p) => sum + (Number(p.amount) || 0), 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <Link
            to={`/rooms/${stay.room?.id}`}
            className="mt-1 flex h-9 w-9 items-center justify-center rounded-xl border border-beige-border bg-white text-espresso hover:bg-beige/60"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-3xl text-espresso">
                Check-Out · Room {stay.room?.roomNumber}
              </h2>
              <StatusBadge status={stay.status} />
            </div>
            <p className="mt-1 text-sm text-espresso-muted">
              {stay.guest?.fullName} · Stay {stay.stayNumber} · In: {formatDateTime(stay.checkInAt)}{' '}
              · Expected Out: {formatDate(stay.expectedCheckOutDate)}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {stay.status === 'ACTIVE' && !existingInvoice && (
            <button
              type="button"
              onClick={() => setChargeModal(true)}
              className="sd-btn-secondary"
            >
              <Plus className="h-4 w-4" />
              Add Extra Charge
            </button>
          )}
          {existingInvoice && (
            <button
              type="button"
              onClick={() => downloadInvoicePdf(existingInvoice, preview.business)}
              className="sd-btn-secondary"
            >
              <Download className="h-4 w-4" />
              Download PDF
            </button>
          )}
        </div>
      </div>

      {hasWarnings && (
        <div className="rounded-2xl border border-status-cleaning/35 bg-[#FBF4E7] p-4 flex items-start gap-3 text-sm text-espresso">
          <AlertTriangle className="h-5 w-5 text-status-cleaning shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-semibold">Unresolved Room-Service Items Detected</p>
            <p className="text-xs text-espresso-muted">
              {warnings.openKotCount} active kitchen ticket(s) and {warnings.unsentItemCount} unsent
              order item(s) exist for this stay. Serve them before checkout or enable manager
              override below.
            </p>
          </div>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12 items-start">
        {/* Itemized Consolidated Folio */}
        <div className="lg:col-span-7 sd-card overflow-hidden">
          <div className="border-b border-beige-border bg-white px-6 py-4 flex items-center justify-between">
            <h3 className="text-base font-semibold text-espresso">Consolidated Folio</h3>
            <span className="text-xs text-espresso-muted">
              {preview.billableNights} billable {preview.billableNights === 1 ? 'night' : 'nights'}
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-beige-border bg-beige/45 uppercase tracking-wider text-espresso-muted">
                <tr>
                  <th className="px-5 py-3">Description</th>
                  <th className="px-4 py-3">Revenue Type</th>
                  <th className="px-4 py-3 text-right">Qty</th>
                  <th className="px-4 py-3 text-right">Rate</th>
                  <th className="px-5 py-3 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-beige-border/70">
                {preview.lineItems.map((line, idx) => (
                  <tr key={`${line.revenueCategory}-${idx}`}>
                    <td className="px-5 py-3 font-medium text-espresso">{line.description}</td>
                    <td className="px-4 py-3 text-espresso-muted">
                      {line.revenueCategory.replace('_', ' ')}
                    </td>
                    <td className="px-4 py-3 text-right">{line.quantity}</td>
                    <td className="px-4 py-3 text-right text-espresso-muted">
                      {formatCurrency(line.unitPriceSnapshot)}
                    </td>
                    <td className="px-5 py-3 text-right font-semibold text-espresso">
                      {formatCurrency(line.lineTotal)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="border-t border-beige-border bg-ivory-soft p-5 space-y-1.5 text-sm">
            <div className="flex justify-between text-espresso-muted">
              <span>Lodging Revenue</span>
              <span>{formatCurrency(totals.lodgingSubtotal)}</span>
            </div>
            <div className="flex justify-between text-espresso-muted">
              <span>Room Service Sales</span>
              <span>{formatCurrency(totals.roomServiceSubtotal)}</span>
            </div>
            {totals.otherChargesSubtotal > 0 && (
              <div className="flex justify-between text-espresso-muted">
                <span>Other Room Charges</span>
                <span>{formatCurrency(totals.otherChargesSubtotal)}</span>
              </div>
            )}
            {totals.discountAmount > 0 && (
              <div className="flex justify-between text-sage">
                <span>Discount</span>
                <span>-{formatCurrency(totals.discountAmount)}</span>
              </div>
            )}
            <div className="flex justify-between text-espresso-muted">
              <span>GST / Tax ({totals.taxRateSnapshot}%)</span>
              <span>{formatCurrency(totals.taxAmount)}</span>
            </div>
            <div className="flex justify-between border-t border-beige-border pt-2.5 text-base font-semibold text-espresso">
              <span>Final Payable Amount</span>
              <span className="text-terracotta">{formatCurrency(totals.totalAmount)}</span>
            </div>
          </div>
        </div>

        {/* Settlement Controls */}
        <div className="lg:col-span-5 sd-card p-6 space-y-5">
          <h3 className="text-base font-semibold text-espresso">Settlement &amp; Check-Out</h3>

          {stay.status === 'CHECKED_OUT' ? (
            <div className="rounded-xl bg-sage-soft p-4 text-sm text-sage flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5" />
              This stay has already been checked out.
            </div>
          ) : (
            <>
              {!existingInvoice && (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-espresso">
                        Billable Nights
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={365}
                        placeholder={String(preview.billableNights)}
                        value={nightsOverride}
                        onChange={(e) => setNightsOverride(e.target.value)}
                        className="sd-input py-2 text-xs"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-espresso">
                        Tax / GST Rate
                      </label>
                      <select
                        value={taxConfigId}
                        onChange={(e) => setTaxConfigId(e.target.value)}
                        className="sd-input py-2 text-xs"
                      >
                        {taxes.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.name} ({Number(t.rate)}%)
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <select
                      value={discountType}
                      onChange={(e) => setDiscountType(e.target.value)}
                      className="sd-input py-2 text-xs"
                    >
                      <option value="">No Disc.</option>
                      <option value="PERCENTAGE">Disc. %</option>
                      <option value="FIXED">Disc. ₹</option>
                    </select>
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      disabled={!discountType}
                      placeholder="Value"
                      value={discountValue}
                      onChange={(e) => setDiscountValue(e.target.value)}
                      className="sd-input py-2 text-xs"
                    />
                    <input
                      type="text"
                      disabled={!discountType}
                      placeholder="Reason"
                      value={discountReason}
                      onChange={(e) => setDiscountReason(e.target.value)}
                      className="sd-input py-2 text-xs"
                    />
                  </div>
                </div>
              )}

              {/* Split Payment Rows */}
              <div className="space-y-2.5 border-t border-beige-border pt-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-espresso-muted">
                    Payments (Allocated: {formatCurrency(paymentSum)})
                  </span>
                  <button
                    type="button"
                    onClick={addPaymentSplit}
                    className="text-xs font-semibold text-terracotta hover:underline"
                  >
                    + Split Payment
                  </button>
                </div>
                {payments.map((p, idx) => (
                  <div key={idx} className="grid grid-cols-12 gap-2">
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      placeholder="Amount"
                      value={p.amount}
                      onChange={(e) =>
                        setPayments((prev) =>
                          prev.map((row, i) => (i === idx ? { ...row, amount: e.target.value } : row))
                        )
                      }
                      className="sd-input col-span-4 py-2 text-xs"
                    />
                    <select
                      value={p.method}
                      onChange={(e) =>
                        setPayments((prev) =>
                          prev.map((row, i) => (i === idx ? { ...row, method: e.target.value } : row))
                        )
                      }
                      className="sd-input col-span-4 py-2 text-xs"
                    >
                      {PAYMENT_METHODS.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      placeholder="Ref #"
                      value={p.referenceNumber}
                      onChange={(e) =>
                        setPayments((prev) =>
                          prev.map((row, i) =>
                            i === idx ? { ...row, referenceNumber: e.target.value } : row
                          )
                        )
                      }
                      className="sd-input col-span-4 py-2 text-xs"
                    />
                  </div>
                ))}
              </div>

              {canOverride && (hasWarnings || paymentSum < totals.totalAmount) && (
                <label className="flex items-start gap-2 rounded-xl bg-beige/50 p-3 text-xs text-espresso">
                  <input
                    type="checkbox"
                    checked={allowOverride}
                    onChange={(e) => setAllowOverride(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-beige-border text-terracotta"
                  />
                  <span>
                    Manager Override: Allow checkout with pending kitchen tickets or remaining
                    balance
                  </span>
                </label>
              )}

              <button
                type="button"
                disabled={submitting}
                onClick={handleCheckOut}
                className="sd-btn-primary w-full py-3"
              >
                <CreditCard className="h-4 w-4" />
                {submitting ? 'Processing Check-Out...' : 'Settle & Complete Check-Out'}
              </button>
              <p className="text-[11px] text-center text-espresso-muted">
                <LogOut className="inline h-3 w-3 mr-1" />
                After checkout, Room {stay.room?.roomNumber} is automatically marked{' '}
                <strong>Housekeeping</strong>.
              </p>
            </>
          )}
        </div>
      </div>

      {/* Add Extra Room Charge Modal */}
      <Modal
        open={chargeModal}
        onClose={() => !submitting && setChargeModal(false)}
        title="Add Extra Room Charge"
        size="sm"
      >
        <form onSubmit={handleAddCharge} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-espresso">Category</label>
            <select
              value={chargeForm.category}
              onChange={(e) => setChargeForm((p) => ({ ...p, category: e.target.value }))}
              className="sd-input"
            >
              <option value="LAUNDRY">Laundry</option>
              <option value="MINIBAR">Minibar</option>
              <option value="SPA">Spa</option>
              <option value="TRANSPORT">Airport / Transport</option>
              <option value="EXTRA_BED">Extra Bed</option>
              <option value="OTHER">Other</option>
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-espresso">Description</label>
            <input
              type="text"
              required
              value={chargeForm.description}
              onChange={(e) => setChargeForm((p) => ({ ...p, description: e.target.value }))}
              className="sd-input"
              placeholder="Express suit pressing"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-espresso">Qty</label>
              <input
                type="number"
                min={1}
                required
                value={chargeForm.quantity}
                onChange={(e) => setChargeForm((p) => ({ ...p, quantity: e.target.value }))}
                className="sd-input"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-espresso">Unit Price (₹)</label>
              <input
                type="number"
                step="0.01"
                min="1"
                required
                value={chargeForm.unitPrice}
                onChange={(e) => setChargeForm((p) => ({ ...p, unitPrice: e.target.value }))}
                className="sd-input"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setChargeModal(false)} className="sd-btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={submitting} className="sd-btn-primary">
              Add Charge
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export default CheckOut;
