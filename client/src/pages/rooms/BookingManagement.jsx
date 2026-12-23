import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Plus,
  Search,
  CalendarCheck,
  RefreshCw,
  XCircle,
  UserCheck,
  CheckCircle2,
} from 'lucide-react';
import { toast } from 'sonner';
import { bookingService } from '../../services/bookingService.js';
import { guestService } from '../../services/guestService.js';
import { getErrorMessage } from '../../services/api.js';
import { useSocket } from '../../hooks/useSocket.js';
import { formatCurrency } from '../../utils/formatCurrency.js';
import { formatDate } from '../../utils/dateUtils.js';
import { Loader } from '../../components/common/Loader.jsx';
import { Modal } from '../../components/common/Modal.jsx';
import { ConfirmDialog } from '../../components/common/ConfirmDialog.jsx';
import { StatusBadge } from '../../components/common/StatusBadge.jsx';

const todayIso = () => new Date().toISOString().slice(0, 10);
const addDaysIso = (days) => new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);

export function BookingManagement() {
  const [bookings, setBookings] = useState([]);
  const [guests, setGuests] = useState([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const [createOpen, setCreateOpen] = useState(false);
  const [availableRooms, setAvailableRooms] = useState([]);
  const [checkingAvail, setCheckingAvail] = useState(false);
  const [availNights, setAvailNights] = useState(1);
  const [saving, setSaving] = useState(false);
  const [cancelTarget, setCancelTarget] = useState(null);

  const [form, setForm] = useState({
    guestId: '',
    requestedCategory: 'STANDARD',
    checkInDate: todayIso(),
    checkOutDate: addDaysIso(1),
    numberOfGuests: 2,
    roomId: '',
    status: 'CONFIRMED',
    specialRequests: '',
  });

  const loadBookings = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    try {
      const { bookings: data } = await bookingService.getBookings({
        search: search.trim() || undefined,
        status: statusFilter || undefined,
        fromDate: fromDate || undefined,
        toDate: toDate || undefined,
        limit: 50,
      });
      setBookings(data);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Failed to load bookings'));
    } finally {
      if (!silent) setLoading(false);
    }
  }, [search, statusFilter, fromDate, toDate]);

  useEffect(() => {
    const timer = setTimeout(loadBookings, 200);
    return () => clearTimeout(timer);
  }, [loadBookings]);

  useSocket({
    'booking:updated': () => loadBookings({ silent: true }),
  });

  const openCreateModal = async () => {
    setCreateOpen(true);
    setAvailableRooms([]);
    try {
      const { guests: guestRows } = await guestService.getGuests({ limit: 100 });
      setGuests(guestRows);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not load guests'));
    }
  };

  const checkAvailability = async () => {
    if (!form.checkInDate || !form.checkOutDate || form.checkOutDate <= form.checkInDate) {
      toast.error('Check-out date must be after check-in date.');
      return;
    }
    setCheckingAvail(true);
    try {
      const result = await bookingService.checkAvailability({
        checkInDate: form.checkInDate,
        checkOutDate: form.checkOutDate,
        category: form.requestedCategory || undefined,
        guests: Number(form.numberOfGuests) || 1,
      });
      setAvailableRooms(result.rooms);
      setAvailNights(result.nights);
      if (result.rooms.length === 0) {
        toast.warning('No rooms available for the selected dates and guest count.');
      } else {
        toast.success(`${result.rooms.length} room(s) available for ${result.nights} night(s)`);
      }
    } catch (error) {
      toast.error(getErrorMessage(error, 'Failed to check room availability'));
    } finally {
      setCheckingAvail(false);
    }
  };

  const handleCreateBooking = async (event) => {
    event.preventDefault();
    if (!form.guestId) {
      toast.error('Please select a guest.');
      return;
    }
    setSaving(true);
    try {
      await bookingService.createBooking({
        guestId: form.guestId,
        roomId: form.roomId || null,
        requestedCategory: form.requestedCategory,
        checkInDate: form.checkInDate,
        checkOutDate: form.checkOutDate,
        numberOfGuests: Number(form.numberOfGuests) || 1,
        status: form.status,
        specialRequests: form.specialRequests.trim() || null,
      });
      toast.success('Booking created successfully');
      setCreateOpen(false);
      setForm({
        guestId: '',
        requestedCategory: 'STANDARD',
        checkInDate: todayIso(),
        checkOutDate: addDaysIso(1),
        numberOfGuests: 2,
        roomId: '',
        status: 'CONFIRMED',
        specialRequests: '',
      });
      loadBookings({ silent: true });
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not create booking'));
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmCancel = async () => {
    if (!cancelTarget) return;
    setSaving(true);
    try {
      await bookingService.cancelBooking(cancelTarget.id);
      toast.success(`Booking ${cancelTarget.bookingNumber} cancelled`);
      setCancelTarget(null);
      loadBookings({ silent: true });
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not cancel booking'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-3xl text-espresso">Bookings</h2>
          <p className="mt-1 text-sm text-espresso-muted">
            Create conflict-free reservations protected by PostgreSQL serializable transactions.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => loadBookings()} className="sd-btn-secondary">
            <RefreshCw className="h-4 w-4" />
          </button>
          <button type="button" onClick={openCreateModal} className="sd-btn-primary">
            <Plus className="h-4 w-4" />
            New Booking
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="sd-panel grid gap-3 p-3.5 md:grid-cols-4">
        <div className="relative md:col-span-2">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-espresso-light" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search booking #, guest, phone, or room..."
            className="sd-input pl-9"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="sd-input"
        >
          <option value="">All Statuses</option>
          <option value="PENDING">Pending</option>
          <option value="CONFIRMED">Confirmed</option>
          <option value="CHECKED_IN">Checked In</option>
          <option value="CHECKED_OUT">Checked Out</option>
          <option value="CANCELLED">Cancelled</option>
          <option value="NO_SHOW">No Show</option>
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
          <Loader label="Loading bookings..." />
        ) : bookings.length === 0 ? (
          <div className="p-10 text-center text-sm text-espresso-muted">
            No bookings found matching the selected filters.
          </div>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="border-b border-beige-border bg-beige/45 text-xs uppercase tracking-wider text-espresso-muted">
              <tr>
                <th className="px-5 py-3.5">Booking #</th>
                <th className="px-5 py-3.5">Guest</th>
                <th className="px-5 py-3.5">Room / Category</th>
                <th className="px-5 py-3.5">Dates</th>
                <th className="px-5 py-3.5 text-right">Est. Tariff</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-beige-border/70">
              {bookings.map((booking) => (
                <tr key={booking.id} className="hover:bg-ivory-soft">
                  <td className="px-5 py-3.5 font-semibold text-espresso">
                    {booking.bookingNumber}
                  </td>
                  <td className="px-5 py-3.5">
                    <Link
                      to={`/guests/${booking.guest?.id}`}
                      className="font-medium text-espresso hover:text-terracotta"
                    >
                      {booking.guest?.fullName}
                    </Link>
                    <p className="text-xs text-espresso-muted">{booking.guest?.phone}</p>
                  </td>
                  <td className="px-5 py-3.5 text-xs">
                    <p className="font-semibold text-espresso">
                      {booking.room ? `Room ${booking.room.roomNumber}` : 'Unassigned'}
                    </p>
                    <p className="text-espresso-muted">
                      {booking.requestedCategory} · {booking.numberOfGuests} guests
                    </p>
                  </td>
                  <td className="px-5 py-3.5 text-xs text-espresso-muted">
                    <p>{formatDate(booking.checkInDate)}</p>
                    <p>to {formatDate(booking.checkOutDate)}</p>
                  </td>
                  <td className="px-5 py-3.5 text-right font-semibold text-espresso">
                    {formatCurrency(booking.expectedTariff)}
                  </td>
                  <td className="px-5 py-3.5">
                    <StatusBadge status={booking.status} />
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      {(booking.status === 'PENDING' || booking.status === 'CONFIRMED') && (
                        <>
                          <Link
                            to={`/rooms/check-in?bookingId=${booking.id}`}
                            className="inline-flex items-center gap-1 rounded-lg bg-sage-soft px-2.5 py-1.5 text-xs font-medium text-sage hover:bg-sage hover:text-ivory"
                          >
                            <UserCheck className="h-3.5 w-3.5" />
                            Check-In
                          </Link>
                          <button
                            type="button"
                            onClick={() => setCancelTarget(booking)}
                            className="rounded-lg border border-beige-border bg-white p-1.5 text-status-cancelled hover:bg-[#F5E4E4]"
                            title="Cancel booking"
                          >
                            <XCircle className="h-3.5 w-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Create Booking Modal */}
      <Modal
        open={createOpen}
        onClose={() => !saving && setCreateOpen(false)}
        title="Create Room Booking"
        subtitle="Check live room availability before confirming the reservation"
        size="lg"
      >
        <form onSubmit={handleCreateBooking} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-espresso">Guest</label>
              <select
                required
                value={form.guestId}
                onChange={(e) => setForm((p) => ({ ...p, guestId: e.target.value }))}
                className="sd-input"
              >
                <option value="">Select registered guest...</option>
                {guests.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.fullName} ({g.phone})
                  </option>
                ))}
              </select>
              {guests.length === 0 && (
                <p className="mt-1 text-xs text-espresso-muted">
                  No guests yet?{' '}
                  <Link to="/guests" className="text-terracotta underline">
                    Register one first
                  </Link>
                </p>
              )}
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-espresso">
                Booking Status
              </label>
              <select
                value={form.status}
                onChange={(e) => setForm((p) => ({ ...p, status: e.target.value }))}
                className="sd-input"
              >
                <option value="CONFIRMED">Confirmed</option>
                <option value="PENDING">Pending</option>
              </select>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-4">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-espresso">Check-In</label>
              <input
                type="date"
                required
                value={form.checkInDate}
                onChange={(e) => setForm((p) => ({ ...p, checkInDate: e.target.value, roomId: '' }))}
                className="sd-input py-2 text-xs"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-espresso">Check-Out</label>
              <input
                type="date"
                required
                value={form.checkOutDate}
                onChange={(e) =>
                  setForm((p) => ({ ...p, checkOutDate: e.target.value, roomId: '' }))
                }
                className="sd-input py-2 text-xs"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-espresso">Category</label>
              <select
                value={form.requestedCategory}
                onChange={(e) =>
                  setForm((p) => ({ ...p, requestedCategory: e.target.value, roomId: '' }))
                }
                className="sd-input py-2 text-xs"
              >
                <option value="STANDARD">Standard</option>
                <option value="DELUXE">Deluxe</option>
                <option value="SUITE">Suite</option>
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-espresso">Guests</label>
              <input
                type="number"
                min={1}
                max={20}
                required
                value={form.numberOfGuests}
                onChange={(e) => setForm((p) => ({ ...p, numberOfGuests: e.target.value }))}
                className="sd-input py-2 text-xs"
              />
            </div>
          </div>

          <div className="flex items-center justify-between rounded-xl bg-beige/50 px-4 py-2.5">
            <span className="text-xs text-espresso-muted">
              Same-day checkout/check-in is allowed with zero overlap.
            </span>
            <button
              type="button"
              disabled={checkingAvail}
              onClick={checkAvailability}
              className="sd-btn-secondary py-1.5 px-3 text-xs"
            >
              <CalendarCheck className="h-3.5 w-3.5" />
              {checkingAvail ? 'Checking...' : 'Check Availability'}
            </button>
          </div>

          {availableRooms.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-espresso-muted">
                Select Available Room ({availNights} {availNights === 1 ? 'night' : 'nights'})
              </p>
              <div className="grid gap-2 sm:grid-cols-2 max-h-48 overflow-y-auto pr-1">
                {availableRooms.map((room) => {
                  const selected = form.roomId === room.id;
                  return (
                    <button
                      key={room.id}
                      type="button"
                      onClick={() => setForm((p) => ({ ...p, roomId: room.id }))}
                      className={`flex items-center justify-between rounded-xl border p-3 text-left text-xs transition-colors ${
                        selected
                          ? 'border-terracotta bg-terracotta-soft/45'
                          : 'border-beige-border bg-white hover:border-terracotta/45'
                      }`}
                    >
                      <div>
                        <p className="font-semibold text-espresso">
                          Room {room.roomNumber}{' '}
                          {selected && <CheckCircle2 className="inline h-3.5 w-3.5 text-sage" />}
                        </p>
                        <p className="text-espresso-muted">
                          Floor {room.floor} · {room.category} · Up to {room.capacity}
                        </p>
                      </div>
                      <span className="font-semibold text-espresso">
                        {formatCurrency(room.estimatedTariff)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-sm font-medium text-espresso">
              Special Requests (Optional)
            </label>
            <textarea
              rows={2}
              value={form.specialRequests}
              onChange={(e) => setForm((p) => ({ ...p, specialRequests: e.target.value }))}
              placeholder="Early check-in, quiet floor, extra pillow..."
              className="sd-input"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setCreateOpen(false)} className="sd-btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="sd-btn-primary">
              {saving ? 'Confirming...' : 'Confirm Booking'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        onConfirm={handleConfirmCancel}
        loading={saving}
        variant="danger"
        title={`Cancel Booking ${cancelTarget?.bookingNumber || ''}?`}
        message="This will release the room reservation if no other active bookings hold it."
        confirmLabel="Cancel Booking"
      />
    </div>
  );
}

export default BookingManagement;
