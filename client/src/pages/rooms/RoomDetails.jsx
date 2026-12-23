import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Users,
  Sparkles,
  Wrench,
  CheckCircle2,
  UtensilsCrossed,
  LogOut,
  UserCheck,
} from 'lucide-react';
import { toast } from 'sonner';
import { roomService } from '../../services/roomService.js';
import { getErrorMessage } from '../../services/api.js';
import { formatCurrency } from '../../utils/formatCurrency.js';
import { formatDate, formatDateTime } from '../../utils/dateUtils.js';
import { Loader } from '../../components/common/Loader.jsx';
import { StatusBadge } from '../../components/common/StatusBadge.jsx';

export function RoomDetails() {
  const { id } = useParams();
  const [room, setRoom] = useState(null);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);

  const loadRoom = useCallback(async () => {
    setLoading(true);
    try {
      const data = await roomService.getRoomById(id);
      setRoom(data);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Failed to load room details'));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadRoom();
  }, [loadRoom]);

  const handleStatusChange = async (status) => {
    setUpdating(true);
    try {
      await roomService.updateRoomStatus(id, status);
      toast.success(`Room ${room.roomNumber} marked as ${status}`);
      loadRoom();
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not update room status'));
    } finally {
      setUpdating(false);
    }
  };

  if (loading) return <Loader label="Loading room details..." />;
  if (!room) {
    return (
      <div className="sd-card p-8 text-center">
        <p className="text-sm text-espresso-muted mb-4">Room not found.</p>
        <Link to="/rooms" className="sd-btn-primary">
          Back to Rooms
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <Link
            to="/rooms"
            className="mt-1 flex h-9 w-9 items-center justify-center rounded-xl border border-beige-border bg-white text-espresso hover:bg-beige/60"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="font-display text-3xl text-espresso">Room {room.roomNumber}</h2>
              <StatusBadge status={room.status} />
            </div>
            <p className="mt-1 text-sm text-espresso-muted">
              {room.category} · Floor {room.floor} · Up to {room.capacity} guests ·{' '}
              <strong className="text-espresso">{formatCurrency(room.nightlyTariff)}/night</strong>
            </p>
          </div>
        </div>

        {/* Contextual Actions */}
        <div className="flex flex-wrap items-center gap-2">
          {room.status === 'HOUSEKEEPING' && (
            <button
              type="button"
              disabled={updating}
              onClick={() => handleStatusChange('VACANT')}
              className="sd-btn-primary"
            >
              <CheckCircle2 className="h-4 w-4" />
              Mark Vacant (Cleaned)
            </button>
          )}
          {room.status === 'MAINTENANCE' && (
            <button
              type="button"
              disabled={updating}
              onClick={() => handleStatusChange('VACANT')}
              className="sd-btn-primary"
            >
              <CheckCircle2 className="h-4 w-4" />
              Complete Maintenance
            </button>
          )}
          {room.status === 'VACANT' && (
            <>
              <button
                type="button"
                disabled={updating}
                onClick={() => handleStatusChange('HOUSEKEEPING')}
                className="sd-btn-secondary"
              >
                <Sparkles className="h-4 w-4" />
                Housekeeping
              </button>
              <button
                type="button"
                disabled={updating}
                onClick={() => handleStatusChange('MAINTENANCE')}
                className="sd-btn-secondary"
              >
                <Wrench className="h-4 w-4" />
                Maintenance
              </button>
              <Link to={`/rooms/check-in?roomId=${room.id}`} className="sd-btn-primary">
                <UserCheck className="h-4 w-4" />
                Check-In Guest
              </Link>
            </>
          )}
          {room.status === 'OCCUPIED' && room.activeStay && (
            <>
              <Link
                to={`/rooms/room-service?stayId=${room.activeStay.id}`}
                className="sd-btn-secondary"
              >
                <UtensilsCrossed className="h-4 w-4" />
                Room Service
              </Link>
              <Link to={`/rooms/check-out/${room.activeStay.id}`} className="sd-btn-primary">
                <LogOut className="h-4 w-4" />
                Check-Out
              </Link>
            </>
          )}
        </div>
      </div>

      {room.description && (
        <div className="sd-panel px-5 py-3.5 text-sm text-espresso">{room.description}</div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Active Stay */}
        <section className="sd-card p-6 space-y-4">
          <h3 className="text-base font-semibold text-espresso">Active Guest Stay</h3>
          {room.activeStay ? (
            <div className="space-y-3 text-sm">
              <div className="sd-panel p-4 space-y-1.5">
                <div className="flex items-center justify-between">
                  <Link
                    to={`/guests/${room.activeStay.guest?.id}`}
                    className="font-semibold text-espresso hover:text-terracotta"
                  >
                    {room.activeStay.guest?.fullName}
                  </Link>
                  <StatusBadge status={room.activeStay.status} />
                </div>
                <p className="text-xs text-espresso-muted">
                  Stay #: {room.activeStay.stayNumber} · Phone: {room.activeStay.guest?.phone}
                </p>
                <p className="text-xs text-espresso-muted">
                  Checked In: {formatDateTime(room.activeStay.checkInAt)}
                </p>
                <p className="text-xs text-espresso-muted">
                  Expected Checkout: {formatDate(room.activeStay.expectedCheckOutDate)}
                </p>
                <p className="text-xs font-medium text-espresso">
                  Tariff Snapshot: {formatCurrency(room.activeStay.nightlyTariffSnapshot)}/night ·{' '}
                  <Users className="inline h-3.5 w-3.5" /> {room.activeStay.numberOfGuests} guests
                </p>
              </div>
              {room.activeStay.roomServiceOrders?.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-xs font-semibold uppercase tracking-wider text-espresso-muted">
                    Room Service Orders ({room.activeStay.roomServiceOrders.length})
                  </p>
                  {room.activeStay.roomServiceOrders.map((order) => (
                    <div
                      key={order.id}
                      className="flex items-center justify-between rounded-xl border border-beige-border px-3 py-2 text-xs"
                    >
                      <span className="font-medium text-espresso">{order.orderNumber}</span>
                      <div className="flex items-center gap-2">
                        <StatusBadge status={order.status} />
                        <span className="font-semibold">{formatCurrency(order.subtotal)}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <p className="text-sm text-espresso-muted">No guest is currently checked into this room.</p>
          )}
        </section>

        {/* Upcoming Bookings */}
        <section className="sd-card p-6 space-y-4">
          <h3 className="text-base font-semibold text-espresso">Upcoming Reservations</h3>
          {room.upcomingBookings?.length ? (
            <div className="space-y-2.5">
              {room.upcomingBookings.map((booking) => (
                <div
                  key={booking.id}
                  className="flex items-center justify-between rounded-xl border border-beige-border bg-ivory-soft p-3.5 text-xs"
                >
                  <div>
                    <p className="font-semibold text-espresso">
                      {booking.guest?.fullName} ({booking.bookingNumber})
                    </p>
                    <p className="mt-0.5 text-espresso-muted">
                      {formatDate(booking.checkInDate)} → {formatDate(booking.checkOutDate)}
                    </p>
                  </div>
                  <StatusBadge status={booking.status} />
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-espresso-muted">No upcoming bookings assigned to this room.</p>
          )}
        </section>
      </div>
    </div>
  );
}

export default RoomDetails;
