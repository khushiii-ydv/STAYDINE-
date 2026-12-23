import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, UserCheck, CalendarCheck, UserPlus } from 'lucide-react';
import { toast } from 'sonner';
import { bookingService } from '../../services/bookingService.js';
import { guestService } from '../../services/guestService.js';
import { roomService } from '../../services/roomService.js';
import { getErrorMessage } from '../../services/api.js';
import { formatCurrency } from '../../utils/formatCurrency.js';
import { formatDate } from '../../utils/dateUtils.js';
import { Loader } from '../../components/common/Loader.jsx';

const tomorrowIso = () => new Date(Date.now() + 86400000).toISOString().slice(0, 10);

export function CheckIn() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const preBookingId = searchParams.get('bookingId') || '';
  const preRoomId = searchParams.get('roomId') || '';

  const [mode, setMode] = useState(preBookingId ? 'BOOKING' : 'WALK_IN');
  const [bookings, setBookings] = useState([]);
  const [guests, setGuests] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    bookingId: preBookingId,
    guestId: '',
    roomId: preRoomId,
    expectedCheckOutDate: tomorrowIso(),
    numberOfGuests: 1,
    notes: '',
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [bookingRes, guestRes, roomData] = await Promise.all([
        bookingService.getBookings({ status: 'CONFIRMED', limit: 100 }),
        guestService.getGuests({ limit: 100 }),
        roomService.getRooms(),
      ]);
      setBookings(bookingRes.bookings || []);
      setGuests(guestRes.guests || []);
      setRooms(roomData || []);

      if (preBookingId) {
        const match = (bookingRes.bookings || []).find((b) => b.id === preBookingId);
        if (match) {
          setForm({
            bookingId: match.id,
            guestId: match.guestId,
            roomId: match.roomId || '',
            expectedCheckOutDate: match.checkOutDate?.slice(0, 10) || tomorrowIso(),
            numberOfGuests: match.numberOfGuests || 1,
            notes: match.specialRequests || '',
          });
        }
      }
    } catch (error) {
      toast.error(getErrorMessage(error, 'Failed to load check-in data'));
    } finally {
      setLoading(false);
    }
  }, [preBookingId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const checkInEligibleRooms = useMemo(() => {
    return rooms.filter((r) => r.status === 'VACANT' || r.status === 'RESERVED');
  }, [rooms]);

  const selectedRoom = rooms.find((r) => r.id === form.roomId);

  const handleSelectBooking = (bookingId) => {
    const booking = bookings.find((b) => b.id === bookingId);
    if (!booking) {
      setForm((p) => ({ ...p, bookingId: '' }));
      return;
    }
    setForm({
      bookingId: booking.id,
      guestId: booking.guestId,
      roomId: booking.roomId || '',
      expectedCheckOutDate: booking.checkOutDate?.slice(0, 10) || tomorrowIso(),
      numberOfGuests: booking.numberOfGuests || 1,
      notes: booking.specialRequests || '',
    });
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!form.roomId) {
      toast.error('Please select a room for check-in.');
      return;
    }
    if (mode === 'BOOKING' && !form.bookingId) {
      toast.error('Please select a booking.');
      return;
    }
    if (mode === 'WALK_IN' && !form.guestId) {
      toast.error('Please select a registered guest.');
      return;
    }

    setSubmitting(true);
    try {
      const stay = await roomService.checkIn({
        bookingId: mode === 'BOOKING' ? form.bookingId : null,
        guestId: mode === 'WALK_IN' ? form.guestId : null,
        roomId: form.roomId,
        expectedCheckOutDate: form.expectedCheckOutDate,
        numberOfGuests: Number(form.numberOfGuests) || 1,
        notes: form.notes.trim() || null,
      });
      toast.success(`Checked in! Stay ${stay.stayNumber} created for Room ${stay.room.roomNumber}`);
      navigate(`/rooms/${stay.roomId}`);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Check-in failed'));
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <Loader label="Loading check-in desk..." />;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex items-start gap-3">
        <Link
          to="/rooms"
          className="mt-1 flex h-9 w-9 items-center justify-center rounded-xl border border-beige-border bg-white text-espresso hover:bg-beige/60"
        >
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <div>
          <h2 className="font-display text-3xl text-espresso">Guest Check-In</h2>
          <p className="mt-1 text-sm text-espresso-muted">
            Create an active guest stay with a locked nightly tariff snapshot from an existing
            booking or walk-in guest.
          </p>
        </div>
      </div>

      <div className="sd-card p-6 space-y-6">
        <div className="flex rounded-xl bg-beige/60 p-1">
          <button
            type="button"
            onClick={() => setMode('BOOKING')}
            className={`flex-1 rounded-lg py-2.5 text-xs font-semibold transition-colors ${
              mode === 'BOOKING' ? 'bg-white text-espresso shadow-soft' : 'text-espresso-muted'
            }`}
          >
            <CalendarCheck className="mr-1.5 inline h-4 w-4" />
            From Confirmed Booking ({bookings.length})
          </button>
          <button
            type="button"
            onClick={() => setMode('WALK_IN')}
            className={`flex-1 rounded-lg py-2.5 text-xs font-semibold transition-colors ${
              mode === 'WALK_IN' ? 'bg-white text-espresso shadow-soft' : 'text-espresso-muted'
            }`}
          >
            <UserPlus className="mr-1.5 inline h-4 w-4" />
            Walk-In Guest
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'BOOKING' ? (
            <div>
              <label className="mb-1.5 block text-sm font-medium text-espresso">
                Select Booking
              </label>
              <select
                required
                value={form.bookingId}
                onChange={(e) => handleSelectBooking(e.target.value)}
                className="sd-input"
              >
                <option value="">Choose a confirmed booking...</option>
                {bookings.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.bookingNumber} · {b.guest?.fullName} ({formatDate(b.checkInDate)} →{' '}
                    {formatDate(b.checkOutDate)})
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div>
              <label className="mb-1.5 block text-sm font-medium text-espresso">
                Select Registered Guest
              </label>
              <select
                required
                value={form.guestId}
                onChange={(e) => setForm((p) => ({ ...p, guestId: e.target.value }))}
                className="sd-input"
              >
                <option value="">Choose a guest...</option>
                {guests.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.fullName} · {g.phone}
                  </option>
                ))}
              </select>
              <p className="mt-1 text-xs text-espresso-muted">
                New guest?{' '}
                <Link to="/guests" className="font-medium text-terracotta hover:underline">
                  Register guest profile first
                </Link>
              </p>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-espresso">
                Assign Room
              </label>
              <select
                required
                value={form.roomId}
                onChange={(e) => setForm((p) => ({ ...p, roomId: e.target.value }))}
                className="sd-input"
              >
                <option value="">Select eligible room...</option>
                {checkInEligibleRooms.map((r) => (
                  <option key={r.id} value={r.id}>
                    Room {r.roomNumber} · {r.category} · Up to {r.capacity} ({formatCurrency(r.nightlyTariff)}/night)
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-espresso">
                Number of Guests
              </label>
              <input
                type="number"
                min={1}
                max={selectedRoom?.capacity || 20}
                required
                value={form.numberOfGuests}
                onChange={(e) => setForm((p) => ({ ...p, numberOfGuests: e.target.value }))}
                className="sd-input"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-espresso">
                Expected Check-Out Date
              </label>
              <input
                type="date"
                required
                min={tomorrowIso()}
                value={form.expectedCheckOutDate}
                onChange={(e) => setForm((p) => ({ ...p, expectedCheckOutDate: e.target.value }))}
                className="sd-input"
              />
            </div>
            {selectedRoom && (
              <div className="sd-panel flex flex-col justify-center px-4 py-2.5 text-xs">
                <span className="text-espresso-muted">Nightly Tariff Snapshot</span>
                <span className="mt-0.5 text-base font-semibold text-espresso">
                  {formatCurrency(selectedRoom.nightlyTariff)} / night
                </span>
              </div>
            )}
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-espresso">
              Check-In Notes (Optional)
            </label>
            <textarea
              rows={2}
              value={form.notes}
              onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
              placeholder="ID verified, early arrival note..."
              className="sd-input"
            />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-beige-border">
            <Link to="/rooms" className="sd-btn-secondary">
              Cancel
            </Link>
            <button type="submit" disabled={submitting} className="sd-btn-primary">
              <UserCheck className="h-4 w-4" />
              {submitting ? 'Checking In...' : 'Complete Check-In'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default CheckIn;
