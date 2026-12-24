import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BedDouble,
  Users,
  RefreshCw,
  Settings2,
  CalendarCheck,
  Sparkles,
  Wrench,
  UserCheck,
} from 'lucide-react';
import { toast } from 'sonner';
import { roomService } from '../../services/roomService.js';
import { getErrorMessage } from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useSocket } from '../../hooks/useSocket.js';
import { ROLES } from '../../utils/roles.js';
import { formatCurrency } from '../../utils/formatCurrency.js';
import { formatDate } from '../../utils/dateUtils.js';
import { Loader } from '../../components/common/Loader.jsx';
import { StatusBadge } from '../../components/common/StatusBadge.jsx';

const ROOM_CARD_STYLES = {
  VACANT: 'border-sage/35 bg-white hover:border-sage',
  OCCUPIED: 'border-status-occupied/40 bg-terracotta-soft/35 hover:border-status-occupied',
  RESERVED: 'border-status-reserved/35 bg-[#EFF4F8] hover:border-status-reserved',
  HOUSEKEEPING: 'border-status-cleaning/40 bg-[#FBF4E7] hover:border-status-cleaning',
  MAINTENANCE: 'border-status-maintenance/35 bg-[#F1EFED] hover:border-status-maintenance',
};

const ROOM_ACCENT_BAR = {
  VACANT: 'bg-sage',
  OCCUPIED: 'bg-status-occupied',
  RESERVED: 'bg-status-reserved',
  HOUSEKEEPING: 'bg-status-cleaning',
  MAINTENANCE: 'bg-status-maintenance',
};

export function RoomGrid() {
  const { hasPermission } = useAuth();
  const canConfigureRooms = hasPermission('rooms.configure');
  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [groupBy, setGroupBy] = useState('FLOOR'); // 'FLOOR' | 'CATEGORY'
  const [floorFilter, setFloorFilter] = useState('ALL');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const loadRooms = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    try {
      const data = await roomService.getRooms();
      setRooms(data);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Failed to load rooms'));
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRooms();
  }, [loadRooms]);

  useSocket({
    'room:updated': () => loadRooms({ silent: true }),
    'booking:updated': () => loadRooms({ silent: true }),
  });

  const counts = useMemo(() => {
    return rooms.reduce(
      (acc, room) => {
        acc.total += 1;
        acc[room.status] = (acc[room.status] || 0) + 1;
        return acc;
      },
      { total: 0, VACANT: 0, OCCUPIED: 0, RESERVED: 0, HOUSEKEEPING: 0, MAINTENANCE: 0 }
    );
  }, [rooms]);

  const floors = useMemo(() => {
    return [...new Set(rooms.map((r) => r.floor))].sort((a, b) => a - b);
  }, [rooms]);

  const groupedRooms = useMemo(() => {
    const filtered = rooms.filter((room) => {
      if (floorFilter !== 'ALL' && room.floor !== Number(floorFilter)) return false;
      if (categoryFilter !== 'ALL' && room.category !== categoryFilter) return false;
      if (statusFilter !== 'ALL' && room.status !== statusFilter) return false;
      return true;
    });

    return filtered.reduce((acc, room) => {
      const key = groupBy === 'FLOOR' ? `Floor ${room.floor}` : `${room.category} Rooms`;
      if (!acc[key]) acc[key] = [];
      acc[key].push(room);
      return acc;
    }, {});
  }, [rooms, groupBy, floorFilter, categoryFilter, statusFilter]);

  if (loading) return <Loader label="Loading hotel rooms..." />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-3xl text-espresso">Hotel Rooms</h2>
          <p className="mt-1 text-sm text-espresso-muted">
            Monitor occupancy, housekeeping, maintenance, and upcoming arrivals grouped by floor or
            category.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => loadRooms()} className="sd-btn-secondary">
            <RefreshCw className="h-4 w-4" />
          </button>
          <Link to="/bookings" className="sd-btn-secondary">
            <CalendarCheck className="h-4 w-4" />
            Bookings
          </Link>
          <Link to="/rooms/check-in" className="sd-btn-primary">
            <UserCheck className="h-4 w-4" />
            Check-In
          </Link>
          {canConfigureRooms && (
            <Link to="/admin/rooms" className="sd-btn-secondary">
              <Settings2 className="h-4 w-4" />
              Configure
            </Link>
          )}
        </div>
      </div>

      {/* Status Summary Cards */}
      <div className="grid gap-3 grid-cols-2 md:grid-cols-6">
        <div className="sd-card px-4 py-3">
          <p className="text-xs text-espresso-muted">Total</p>
          <p className="mt-1 text-2xl font-semibold text-espresso">{counts.total}</p>
        </div>
        <div className="sd-card px-4 py-3">
          <p className="text-xs text-espresso-muted">Vacant</p>
          <p className="mt-1 text-2xl font-semibold text-sage">{counts.VACANT}</p>
        </div>
        <div className="sd-card px-4 py-3">
          <p className="text-xs text-espresso-muted">Occupied</p>
          <p className="mt-1 text-2xl font-semibold text-status-occupied">{counts.OCCUPIED}</p>
        </div>
        <div className="sd-card px-4 py-3">
          <p className="text-xs text-espresso-muted">Reserved</p>
          <p className="mt-1 text-2xl font-semibold text-status-reserved">{counts.RESERVED}</p>
        </div>
        <div className="sd-card px-4 py-3">
          <p className="text-xs text-espresso-muted">Housekeeping</p>
          <p className="mt-1 text-2xl font-semibold text-status-cleaning">
            {counts.HOUSEKEEPING}
          </p>
        </div>
        <div className="sd-card px-4 py-3">
          <p className="text-xs text-espresso-muted">Maintenance</p>
          <p className="mt-1 text-2xl font-semibold text-status-maintenance">
            {counts.MAINTENANCE}
          </p>
        </div>
      </div>

      {/* Filter & Grouping Bar */}
      <div className="sd-panel flex flex-col gap-3 p-3.5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-2">
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="sd-input py-2 w-auto min-w-[145px]"
          >
            <option value="ALL">All Categories</option>
            <option value="STANDARD">Standard</option>
            <option value="DELUXE">Deluxe</option>
            <option value="SUITE">Suite</option>
          </select>
          <select
            value={floorFilter}
            onChange={(e) => setFloorFilter(e.target.value)}
            className="sd-input py-2 w-auto min-w-[130px]"
          >
            <option value="ALL">All Floors</option>
            {floors.map((floor) => (
              <option key={floor} value={floor}>
                Floor {floor}
              </option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="sd-input py-2 w-auto min-w-[155px]"
          >
            <option value="ALL">All Statuses</option>
            <option value="VACANT">Vacant</option>
            <option value="OCCUPIED">Occupied</option>
            <option value="RESERVED">Reserved</option>
            <option value="HOUSEKEEPING">Housekeeping</option>
            <option value="MAINTENANCE">Maintenance</option>
          </select>
        </div>

        <div className="flex rounded-xl bg-beige/70 p-1 w-fit">
          <button
            type="button"
            onClick={() => setGroupBy('FLOOR')}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
              groupBy === 'FLOOR' ? 'bg-white text-espresso shadow-soft' : 'text-espresso-muted'
            }`}
          >
            Group by Floor
          </button>
          <button
            type="button"
            onClick={() => setGroupBy('CATEGORY')}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
              groupBy === 'CATEGORY' ? 'bg-white text-espresso shadow-soft' : 'text-espresso-muted'
            }`}
          >
            Group by Category
          </button>
        </div>
      </div>

      {/* Grouped Room Grid */}
      {Object.keys(groupedRooms).length === 0 ? (
        <div className="sd-card p-10 text-center text-sm text-espresso-muted">
          No rooms match the selected filters.
        </div>
      ) : (
        <div className="space-y-6">
          {Object.entries(groupedRooms).map(([groupTitle, groupList]) => (
            <section key={groupTitle} className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold uppercase tracking-wider text-espresso-muted">
                  {groupTitle}
                </h3>
                <span className="text-xs text-espresso-light">
                  {groupList.length} {groupList.length === 1 ? 'room' : 'rooms'}
                </span>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {groupList.map((room) => (
                  <Link
                    key={room.id}
                    to={`/rooms/${room.id}`}
                    className={`relative overflow-hidden rounded-2xl border p-4 shadow-soft transition-all hover:shadow-card ${
                      ROOM_CARD_STYLES[room.status] || 'bg-white border-beige-border'
                    }`}
                  >
                    <span
                      className={`absolute inset-x-0 top-0 h-1 ${
                        ROOM_ACCENT_BAR[room.status] || 'bg-beige'
                      }`}
                    />
                    <div className="flex items-start justify-between gap-2 pt-1">
                      <div>
                        <p className="font-display text-2xl leading-none text-espresso">
                          {room.roomNumber}
                        </p>
                        <p className="mt-1.5 text-xs font-medium text-espresso-muted">
                          {room.category} · Floor {room.floor}
                        </p>
                      </div>
                      <StatusBadge status={room.status} />
                    </div>

                    <div className="mt-4 flex items-center justify-between text-xs text-espresso-muted">
                      <span className="inline-flex items-center gap-1">
                        <Users className="h-3.5 w-3.5" />
                        Up to {room.capacity}
                      </span>
                      <span className="font-semibold text-espresso">
                        {formatCurrency(room.nightlyTariff)}/night
                      </span>
                    </div>

                    <div className="mt-3 border-t border-beige-border/70 pt-2.5 text-xs min-h-[34px]">
                      {room.status === 'OCCUPIED' && room.activeStay ? (
                        <p className="truncate font-medium text-espresso">
                          <BedDouble className="mr-1 inline h-3.5 w-3.5 text-status-occupied" />
                          {room.activeStay.guest?.fullName}
                        </p>
                      ) : room.status === 'RESERVED' && room.upcomingBookings?.[0] ? (
                        <p className="truncate text-espresso-muted">
                          {room.upcomingBookings[0].guest?.fullName} ·{' '}
                          {formatDate(room.upcomingBookings[0].checkInDate)}
                        </p>
                      ) : room.status === 'HOUSEKEEPING' ? (
                        <p className="flex items-center gap-1 font-medium text-status-cleaning">
                          <Sparkles className="h-3.5 w-3.5" />
                          Awaiting housekeeping
                        </p>
                      ) : room.status === 'MAINTENANCE' ? (
                        <p className="flex items-center gap-1 font-medium text-status-maintenance">
                          <Wrench className="h-3.5 w-3.5" />
                          Booking disabled
                        </p>
                      ) : (
                        <p className="font-medium text-sage">Ready for check-in</p>
                      )}
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}

export default RoomGrid;
