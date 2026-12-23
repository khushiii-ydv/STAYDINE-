import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Pencil, Eye, EyeOff, CalendarCheck } from 'lucide-react';
import { toast } from 'sonner';
import { guestService } from '../../services/guestService.js';
import { getErrorMessage } from '../../services/api.js';
import { formatCurrency } from '../../utils/formatCurrency.js';
import { formatDate, formatDateTime } from '../../utils/dateUtils.js';
import { Loader } from '../../components/common/Loader.jsx';
import { Modal } from '../../components/common/Modal.jsx';
import { StatusBadge } from '../../components/common/StatusBadge.jsx';

export function GuestDetails() {
  const { id } = useParams();
  const [guest, setGuest] = useState(null);
  const [loading, setLoading] = useState(true);
  const [revealId, setRevealId] = useState(false);
  const [editModal, setEditModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ fullName: '', phone: '', email: '', address: '' });

  const loadGuest = useCallback(async () => {
    setLoading(true);
    try {
      const data = await guestService.getGuestById(id);
      setGuest(data);
      setForm({
        fullName: data.fullName || '',
        phone: data.phone || '',
        email: data.email || '',
        address: data.address || '',
      });
    } catch (error) {
      toast.error(getErrorMessage(error, 'Failed to load guest profile'));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadGuest();
  }, [loadGuest]);

  const handleSave = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      await guestService.updateGuest(id, {
        ...form,
        email: form.email.trim() || null,
        address: form.address.trim() || null,
      });
      toast.success('Guest profile updated');
      setEditModal(false);
      loadGuest();
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not update guest'));
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <Loader label="Loading guest profile..." />;
  if (!guest) {
    return (
      <div className="sd-card p-8 text-center">
        <p className="text-sm text-espresso-muted mb-4">Guest not found.</p>
        <Link to="/guests" className="sd-btn-primary">
          Back to Guests
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <Link
            to="/guests"
            className="mt-1 flex h-9 w-9 items-center justify-center rounded-xl border border-beige-border bg-white text-espresso hover:bg-beige/60"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <h2 className="font-display text-3xl text-espresso">{guest.fullName}</h2>
            <p className="mt-1 text-sm text-espresso-muted">
              Registered {formatDate(guest.createdAt)} · {guest.phone}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => setEditModal(true)} className="sd-btn-secondary">
            <Pencil className="h-4 w-4" />
            Edit Profile
          </button>
          <Link to="/bookings" className="sd-btn-primary">
            <CalendarCheck className="h-4 w-4" />
            New Booking
          </Link>
        </div>
      </div>

      {/* Profile Summary */}
      <div className="sd-card p-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4 text-sm">
        <div>
          <p className="text-xs uppercase tracking-wider text-espresso-muted">Phone</p>
          <p className="mt-1 font-medium text-espresso">{guest.phone}</p>
        </div>
        <div>
          <p className="text-xs uppercase tracking-wider text-espresso-muted">Email</p>
          <p className="mt-1 font-medium text-espresso">{guest.email || '—'}</p>
        </div>
        <div>
          <p className="text-xs uppercase tracking-wider text-espresso-muted">
            ID Proof ({guest.idProofType.replace('_', ' ')})
          </p>
          <div className="mt-1 flex items-center gap-2 font-medium text-espresso">
            <span>{revealId ? guest.idProofNumber : guest.idProofMasked}</span>
            <button
              type="button"
              onClick={() => setRevealId((prev) => !prev)}
              className="text-espresso-light hover:text-espresso"
              title={revealId ? 'Hide ID number' : 'Reveal ID number'}
            >
              {revealId ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>
        <div>
          <p className="text-xs uppercase tracking-wider text-espresso-muted">Address</p>
          <p className="mt-1 font-medium text-espresso">{guest.address || '—'}</p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Booking History */}
        <section className="sd-card p-6 space-y-4">
          <h3 className="text-base font-semibold text-espresso">
            Booking History ({guest.bookings?.length || 0})
          </h3>
          {!guest.bookings?.length ? (
            <p className="text-sm text-espresso-muted">No bookings recorded yet.</p>
          ) : (
            <div className="space-y-2.5">
              {guest.bookings.map((booking) => (
                <div
                  key={booking.id}
                  className="flex items-center justify-between rounded-xl border border-beige-border bg-ivory-soft p-3.5 text-xs"
                >
                  <div>
                    <p className="font-semibold text-espresso">
                      {booking.bookingNumber} ·{' '}
                      {booking.room
                        ? `Room ${booking.room.roomNumber}`
                        : booking.requestedCategory}
                    </p>
                    <p className="mt-0.5 text-espresso-muted">
                      {formatDate(booking.checkInDate)} → {formatDate(booking.checkOutDate)}
                    </p>
                  </div>
                  <div className="text-right space-y-1">
                    <StatusBadge status={booking.status} />
                    <p className="font-semibold text-espresso">
                      {formatCurrency(booking.expectedTariff)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Stay History */}
        <section className="sd-card p-6 space-y-4">
          <h3 className="text-base font-semibold text-espresso">
            Stay History ({guest.stays?.length || 0})
          </h3>
          {!guest.stays?.length ? (
            <p className="text-sm text-espresso-muted">No stays completed yet.</p>
          ) : (
            <div className="space-y-2.5">
              {guest.stays.map((stay) => (
                <div
                  key={stay.id}
                  className="flex items-center justify-between rounded-xl border border-beige-border bg-ivory-soft p-3.5 text-xs"
                >
                  <div>
                    <p className="font-semibold text-espresso">
                      {stay.stayNumber} · Room {stay.room?.roomNumber}
                    </p>
                    <p className="mt-0.5 text-espresso-muted">
                      In: {formatDateTime(stay.checkInAt)}
                    </p>
                  </div>
                  <div className="text-right space-y-1">
                    <StatusBadge status={stay.status} />
                    {stay.invoice && (
                      <Link
                        to={`/billing/invoices/${stay.invoice.id}`}
                        className="block font-medium text-terracotta hover:underline"
                      >
                        {stay.invoice.invoiceNumber}
                      </Link>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <Modal
        open={editModal}
        onClose={() => !saving && setEditModal(false)}
        title="Edit Guest Profile"
        size="sm"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-espresso">Full Name</label>
            <input
              type="text"
              required
              value={form.fullName}
              onChange={(e) => setForm((p) => ({ ...p, fullName: e.target.value }))}
              className="sd-input"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-espresso">Phone</label>
            <input
              type="tel"
              required
              value={form.phone}
              onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
              className="sd-input"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-espresso">Email</label>
            <input
              type="email"
              value={form.email}
              onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
              className="sd-input"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-espresso">Address</label>
            <textarea
              rows={2}
              value={form.address}
              onChange={(e) => setForm((p) => ({ ...p, address: e.target.value }))}
              className="sd-input"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setEditModal(false)} className="sd-btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="sd-btn-primary">
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export default GuestDetails;
