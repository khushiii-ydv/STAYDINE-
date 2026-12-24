import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Users,
  Clock,
  Sparkles,
  CalendarPlus,
  Play,
  Settings2,
  RefreshCw,
  Receipt,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { tableService } from '../../services/tableService.js';
import { getErrorMessage } from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useSocket } from '../../hooks/useSocket.js';
import { ROLES } from '../../utils/roles.js';
import { formatCurrency } from '../../utils/formatCurrency.js';
import { formatDateTime, formatElapsedMinutes } from '../../utils/dateUtils.js';
import { Loader } from '../../components/common/Loader.jsx';
import { Modal } from '../../components/common/Modal.jsx';
import { ConfirmDialog } from '../../components/common/ConfirmDialog.jsx';
import { StatusBadge } from '../../components/common/StatusBadge.jsx';

const STATUS_FILTERS = [
  { value: 'ALL', label: 'All Tables' },
  { value: 'AVAILABLE', label: 'Available' },
  { value: 'OCCUPIED', label: 'Occupied' },
  { value: 'RESERVED', label: 'Reserved' },
  { value: 'NEEDS_CLEANING', label: 'Needs Cleaning' },
];

const TABLE_CARD_STYLES = {
  AVAILABLE: 'border-sage/35 bg-white hover:border-sage',
  OCCUPIED: 'border-status-occupied/40 bg-terracotta-soft/35 hover:border-status-occupied',
  RESERVED: 'border-status-reserved/35 bg-[#EFF4F8] hover:border-status-reserved',
  NEEDS_CLEANING: 'border-status-cleaning/40 bg-[#FBF4E7] hover:border-status-cleaning',
};

const TABLE_ACCENT_BAR = {
  AVAILABLE: 'bg-sage',
  OCCUPIED: 'bg-status-occupied',
  RESERVED: 'bg-status-reserved',
  NEEDS_CLEANING: 'bg-status-cleaning',
};

const defaultReservationTime = () => {
  const date = new Date(Date.now() + 60 * 60 * 1000);
  date.setMinutes(0, 0, 0);
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
};

export function Tables() {
  const { hasPermission } = useAuth();
  const canConfigureTables = hasPermission('tables.configure');
  const navigate = useNavigate();
  const [tables, setTables] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [sectionFilter, setSectionFilter] = useState('ALL');

  const [selectedTable, setSelectedTable] = useState(null);
  const [actionModal, setActionModal] = useState(null); // 'available' | 'reserved'
  const [cleaningTable, setCleaningTable] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const [sessionForm, setSessionForm] = useState({ guestCount: 2, notes: '' });
  const [showReserveTab, setShowReserveTab] = useState(false);
  const [reservationForm, setReservationForm] = useState({
    guestName: '',
    phone: '',
    partySize: 2,
    reservedFor: defaultReservationTime(),
    notes: '',
  });

  const loadTables = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    try {
      const data = await tableService.getTables();
      setTables(data);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Failed to load restaurant tables'));
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTables();
  }, [loadTables]);

  useSocket({
    'table:updated': () => loadTables({ silent: true }),
    'order:updated': () => loadTables({ silent: true }),
  });

  const counts = useMemo(() => {
    return tables.reduce(
      (acc, table) => {
        acc.total += 1;
        acc[table.status] = (acc[table.status] || 0) + 1;
        return acc;
      },
      { total: 0, AVAILABLE: 0, OCCUPIED: 0, RESERVED: 0, NEEDS_CLEANING: 0 }
    );
  }, [tables]);

  const sections = useMemo(() => {
    return [...new Set(tables.map((t) => t.section))];
  }, [tables]);

  const groupedTables = useMemo(() => {
    const filtered = tables.filter((table) => {
      if (statusFilter !== 'ALL' && table.status !== statusFilter) return false;
      if (sectionFilter !== 'ALL' && table.section !== sectionFilter) return false;
      return true;
    });

    return filtered.reduce((acc, table) => {
      if (!acc[table.section]) acc[table.section] = [];
      acc[table.section].push(table);
      return acc;
    }, {});
  }, [tables, statusFilter, sectionFilter]);

  const handleTableClick = (table) => {
    if (table.status === 'OCCUPIED') {
      navigate(`/restaurant/tables/${table.id}`);
      return;
    }
    if (table.status === 'NEEDS_CLEANING') {
      setCleaningTable(table);
      return;
    }
    if (table.status === 'RESERVED') {
      setSelectedTable(table);
      setSessionForm({
        guestCount: table.upcomingReservation?.partySize || table.capacity,
        notes: table.upcomingReservation?.notes || '',
      });
      setActionModal('reserved');
      return;
    }

    setSelectedTable(table);
    setShowReserveTab(false);
    setSessionForm({ guestCount: Math.min(2, table.capacity), notes: '' });
    setReservationForm({
      guestName: '',
      phone: '',
      partySize: Math.min(2, table.capacity),
      reservedFor: defaultReservationTime(),
      notes: '',
    });
    setActionModal('available');
  };

  const handleOpenSession = async (event, reservationId = null) => {
    event?.preventDefault();
    if (!selectedTable) return;
    setSubmitting(true);
    try {
      await tableService.openSession(selectedTable.id, {
        guestCount: Number(sessionForm.guestCount) || 1,
        notes: sessionForm.notes.trim() || null,
        reservationId,
      });
      toast.success(`Dining session opened for ${selectedTable.tableNumber}`);
      setActionModal(null);
      navigate(`/restaurant/tables/${selectedTable.id}`);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not open dining session'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateReservation = async (event) => {
    event.preventDefault();
    if (!selectedTable) return;
    setSubmitting(true);
    try {
      await tableService.createReservation(selectedTable.id, {
        ...reservationForm,
        partySize: Number(reservationForm.partySize) || 1,
        reservedFor: new Date(reservationForm.reservedFor).toISOString(),
      });
      toast.success(`Table ${selectedTable.tableNumber} reserved for ${reservationForm.guestName}`);
      setActionModal(null);
      loadTables({ silent: true });
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not create reservation'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleReservationStatus = async (reservationId, status) => {
    setSubmitting(true);
    try {
      await tableService.updateReservationStatus(reservationId, status);
      toast.success(`Reservation marked as ${status.replace('_', ' ')}`);
      setActionModal(null);
      loadTables({ silent: true });
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not update reservation'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleMarkCleaned = async () => {
    if (!cleaningTable) return;
    setSubmitting(true);
    try {
      await tableService.updateTableStatus(cleaningTable.id, 'AVAILABLE');
      toast.success(`${cleaningTable.tableNumber} is cleaned and Available`);
      setCleaningTable(null);
      loadTables({ silent: true });
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not update table status'));
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <Loader label="Loading restaurant floor map..." />;
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-3xl text-espresso">Restaurant Floor Map</h2>
          <p className="mt-1 text-sm text-espresso-muted">
            Click any table to start a dining session, manage active orders, handle reservations,
            or complete cleaning.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <button type="button" onClick={() => loadTables()} className="sd-btn-secondary">
            <RefreshCw className="h-4 w-4" />
            Refresh
          </button>
          {canConfigureTables && (
            <Link to="/admin/tables" className="sd-btn-primary">
              <Settings2 className="h-4 w-4" />
              Configure Tables
            </Link>
          )}
        </div>
      </div>

      {/* Status Summary & Legend */}
      <div className="grid gap-3 grid-cols-2 md:grid-cols-5">
        <div className="sd-card px-4 py-3.5">
          <p className="text-xs font-medium text-espresso-muted">Total Tables</p>
          <p className="mt-1 text-2xl font-semibold text-espresso">{counts.total}</p>
        </div>
        <div className="sd-card px-4 py-3.5 flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-espresso-muted">Available</p>
            <p className="mt-1 text-2xl font-semibold text-sage">{counts.AVAILABLE}</p>
          </div>
          <span className="h-3 w-3 rounded-full bg-sage" />
        </div>
        <div className="sd-card px-4 py-3.5 flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-espresso-muted">Occupied</p>
            <p className="mt-1 text-2xl font-semibold text-status-occupied">{counts.OCCUPIED}</p>
          </div>
          <span className="h-3 w-3 rounded-full bg-status-occupied" />
        </div>
        <div className="sd-card px-4 py-3.5 flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-espresso-muted">Reserved</p>
            <p className="mt-1 text-2xl font-semibold text-status-reserved">{counts.RESERVED}</p>
          </div>
          <span className="h-3 w-3 rounded-full bg-status-reserved" />
        </div>
        <div className="sd-card px-4 py-3.5 flex items-center justify-between col-span-2 md:col-span-1">
          <div>
            <p className="text-xs font-medium text-espresso-muted">Needs Cleaning</p>
            <p className="mt-1 text-2xl font-semibold text-status-cleaning">
              {counts.NEEDS_CLEANING}
            </p>
          </div>
          <span className="h-3 w-3 rounded-full bg-status-cleaning" />
        </div>
      </div>

      {/* Filters */}
      <div className="sd-panel flex flex-col gap-3 p-3.5 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-wrap gap-2">
          {STATUS_FILTERS.map((filter) => (
            <button
              key={filter.value}
              type="button"
              onClick={() => setStatusFilter(filter.value)}
              className={`rounded-xl px-3.5 py-1.5 text-xs font-medium transition-colors ${
                statusFilter === filter.value
                  ? 'bg-terracotta text-ivory shadow-soft'
                  : 'bg-white text-espresso-muted border border-beige-border hover:text-espresso'
              }`}
            >
              {filter.label}
            </button>
          ))}
        </div>

        <select
          value={sectionFilter}
          onChange={(e) => setSectionFilter(e.target.value)}
          className="sd-input py-1.5 md:w-48"
        >
          <option value="ALL">All Sections</option>
          {sections.map((section) => (
            <option key={section} value={section}>
              {section}
            </option>
          ))}
        </select>
      </div>

      {/* Floor Map Sections */}
      {Object.keys(groupedTables).length === 0 ? (
        <div className="sd-card p-10 text-center text-sm text-espresso-muted">
          No restaurant tables match the selected filters.
        </div>
      ) : (
        <div className="space-y-6">
          {Object.entries(groupedTables).map(([sectionName, sectionTables]) => (
            <section key={sectionName} className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold uppercase tracking-wider text-espresso-muted">
                  {sectionName}
                </h3>
                <span className="text-xs text-espresso-light">
                  {sectionTables.length} {sectionTables.length === 1 ? 'table' : 'tables'}
                </span>
              </div>

              <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-5">
                {sectionTables.map((table) => (
                  <button
                    key={table.id}
                    type="button"
                    onClick={() => handleTableClick(table)}
                    className={`group relative overflow-hidden rounded-2xl border p-4 text-left shadow-soft transition-all hover:shadow-card ${
                      TABLE_CARD_STYLES[table.status] || 'bg-white border-beige-border'
                    }`}
                  >
                    <span
                      className={`absolute inset-x-0 top-0 h-1 ${
                        TABLE_ACCENT_BAR[table.status] || 'bg-beige'
                      }`}
                    />
                    <div className="flex items-start justify-between gap-2 pt-1">
                      <div>
                        <p className="font-display text-2xl leading-none text-espresso">
                          {table.tableNumber}
                        </p>
                        <p className="mt-1.5 flex items-center gap-1 text-xs text-espresso-muted">
                          <Users className="h-3.5 w-3.5" />
                          Seats {table.capacity}
                        </p>
                      </div>
                      <StatusBadge status={table.status} />
                    </div>

                    <div className="mt-4 min-h-[40px] border-t border-beige-border/70 pt-3 text-xs">
                      {table.status === 'OCCUPIED' && table.activeSession ? (
                        <div className="space-y-1">
                          <div className="flex items-center justify-between font-medium text-espresso">
                            <span className="flex items-center gap-1">
                              <Clock className="h-3.5 w-3.5 text-status-occupied" />
                              {formatElapsedMinutes(table.activeSession.startedAt)}
                            </span>
                            <span>{formatCurrency(table.activeSession.runningTotal)}</span>
                          </div>
                          <p className="text-espresso-muted">
                            {table.activeSession.guestCount} guests · {table.activeSession.orderCount}{' '}
                            {table.activeSession.orderCount === 1 ? 'order' : 'orders'}
                          </p>
                        </div>
                      ) : table.status === 'RESERVED' && table.upcomingReservation ? (
                        <div className="space-y-0.5">
                          <p className="truncate font-medium text-espresso">
                            {table.upcomingReservation.guestName}
                          </p>
                          <p className="text-espresso-muted">
                            {formatDateTime(table.upcomingReservation.reservedFor)}
                          </p>
                        </div>
                      ) : table.status === 'NEEDS_CLEANING' ? (
                        <p className="flex items-center gap-1.5 font-medium text-status-cleaning">
                          <Sparkles className="h-3.5 w-3.5" />
                          Tap to mark cleaned
                        </p>
                      ) : (
                        <p className="text-espresso-light group-hover:text-sage font-medium">
                          Tap to seat or reserve
                        </p>
                      )}
                    </div>
                  </button>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      {/* Available Table Modal: Open Session OR Reserve */}
      <Modal
        open={actionModal === 'available' && Boolean(selectedTable)}
        onClose={() => !submitting && setActionModal(null)}
        title={`Table ${selectedTable?.tableNumber || ''}`}
        subtitle={`${selectedTable?.section || ''} · Seats ${selectedTable?.capacity || 0}`}
        size="md"
      >
        <div className="mb-5 flex rounded-xl bg-beige/60 p-1">
          <button
            type="button"
            onClick={() => setShowReserveTab(false)}
            className={`flex-1 rounded-lg py-2 text-xs font-semibold transition-colors ${
              !showReserveTab ? 'bg-white text-espresso shadow-soft' : 'text-espresso-muted'
            }`}
          >
            <Play className="mr-1.5 inline h-3.5 w-3.5" />
            Open Dining Session
          </button>
          <button
            type="button"
            onClick={() => setShowReserveTab(true)}
            className={`flex-1 rounded-lg py-2 text-xs font-semibold transition-colors ${
              showReserveTab ? 'bg-white text-espresso shadow-soft' : 'text-espresso-muted'
            }`}
          >
            <CalendarPlus className="mr-1.5 inline h-3.5 w-3.5" />
            Reserve Table
          </button>
        </div>

        {!showReserveTab ? (
          <form onSubmit={(e) => handleOpenSession(e)} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-espresso">Guest Count</label>
              <input
                type="number"
                min={1}
                max={30}
                required
                value={sessionForm.guestCount}
                onChange={(e) => setSessionForm((prev) => ({ ...prev, guestCount: e.target.value }))}
                className="sd-input"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-espresso">
                Session Notes (Optional)
              </label>
              <textarea
                rows={2}
                value={sessionForm.notes}
                onChange={(e) => setSessionForm((prev) => ({ ...prev, notes: e.target.value }))}
                placeholder="e.g., Birthday table, high chair requested..."
                className="sd-input"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setActionModal(null)}
                className="sd-btn-secondary"
              >
                Cancel
              </button>
              <button type="submit" disabled={submitting} className="sd-btn-primary">
                <Receipt className="h-4 w-4" />
                {submitting ? 'Opening...' : 'Open Table & Start Order'}
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleCreateReservation} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-sm font-medium text-espresso">Guest Name</label>
                <input
                  type="text"
                  required
                  value={reservationForm.guestName}
                  onChange={(e) =>
                    setReservationForm((prev) => ({ ...prev, guestName: e.target.value }))
                  }
                  className="sd-input"
                  placeholder="Aarav Mehta"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium text-espresso">Phone</label>
                <input
                  type="tel"
                  required
                  value={reservationForm.phone}
                  onChange={(e) =>
                    setReservationForm((prev) => ({ ...prev, phone: e.target.value }))
                  }
                  className="sd-input"
                  placeholder="+91 9876543210"
                />
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-sm font-medium text-espresso">Party Size</label>
                <input
                  type="number"
                  min={1}
                  max={30}
                  required
                  value={reservationForm.partySize}
                  onChange={(e) =>
                    setReservationForm((prev) => ({ ...prev, partySize: e.target.value }))
                  }
                  className="sd-input"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium text-espresso">
                  Reserved For
                </label>
                <input
                  type="datetime-local"
                  required
                  value={reservationForm.reservedFor}
                  onChange={(e) =>
                    setReservationForm((prev) => ({ ...prev, reservedFor: e.target.value }))
                  }
                  className="sd-input"
                />
              </div>
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-espresso">
                Special Notes (Optional)
              </label>
              <textarea
                rows={2}
                value={reservationForm.notes}
                onChange={(e) =>
                  setReservationForm((prev) => ({ ...prev, notes: e.target.value }))
                }
                className="sd-input"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setActionModal(null)}
                className="sd-btn-secondary"
              >
                Cancel
              </button>
              <button type="submit" disabled={submitting} className="sd-btn-primary">
                <CalendarPlus className="h-4 w-4" />
                {submitting ? 'Saving...' : 'Confirm Reservation'}
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* Reserved Table Modal */}
      <Modal
        open={actionModal === 'reserved' && Boolean(selectedTable)}
        onClose={() => !submitting && setActionModal(null)}
        title={`Reserved · Table ${selectedTable?.tableNumber || ''}`}
        subtitle="Manage reservation or seat the arriving guests"
        size="md"
      >
        {selectedTable?.upcomingReservation ? (
          <div className="space-y-4">
            <div className="sd-panel p-4 space-y-2 text-sm">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-espresso">
                  {selectedTable.upcomingReservation.guestName}
                </span>
                <StatusBadge status="RESERVED" />
              </div>
              <p className="text-espresso-muted">
                Phone: {selectedTable.upcomingReservation.phone}
              </p>
              <p className="text-espresso-muted">
                Party Size: {selectedTable.upcomingReservation.partySize} guests
              </p>
              <p className="text-espresso-muted">
                Time: {formatDateTime(selectedTable.upcomingReservation.reservedFor)}
              </p>
              {selectedTable.upcomingReservation.notes && (
                <p className="text-xs italic text-espresso-muted">
                  "{selectedTable.upcomingReservation.notes}"
                </p>
              )}
            </div>

            <div className="flex flex-wrap justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={submitting}
                onClick={() =>
                  handleReservationStatus(selectedTable.upcomingReservation.id, 'NO_SHOW')
                }
                className="sd-btn-secondary text-status-occupied"
              >
                Mark No-Show
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() =>
                  handleReservationStatus(selectedTable.upcomingReservation.id, 'CANCELLED')
                }
                className="sd-btn-secondary"
              >
                <XCircle className="h-4 w-4" />
                Cancel Reservation
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleOpenSession(null, selectedTable.upcomingReservation.id)}
                className="sd-btn-primary"
              >
                <CheckCircle2 className="h-4 w-4" />
                Seat Guests &amp; Open Order
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <p className="text-sm text-espresso-muted">
              No active reservation record was found for this table. You can mark it available or
              open a session directly.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={async () => {
                  await tableService.updateTableStatus(selectedTable.id, 'AVAILABLE');
                  setActionModal(null);
                  loadTables({ silent: true });
                }}
                className="sd-btn-secondary"
              >
                Mark Available
              </button>
              <button
                type="button"
                onClick={() => handleOpenSession(null)}
                className="sd-btn-primary"
              >
                Open Session
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Needs Cleaning Confirmation */}
      <ConfirmDialog
        open={Boolean(cleaningTable)}
        onClose={() => setCleaningTable(null)}
        onConfirm={handleMarkCleaned}
        loading={submitting}
        title={`Mark Table ${cleaningTable?.tableNumber || ''} as Clean?`}
        message="Confirm that the table has been cleared and sanitized so it can be marked Available for incoming guests."
        confirmLabel="Mark Available"
      />
    </div>
  );
}

export default Tables;
