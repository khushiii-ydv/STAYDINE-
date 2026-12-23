import { useCallback, useEffect, useMemo, useState } from 'react';
import { ChefHat, Clock, RefreshCw, UtensilsCrossed, BedDouble, Radio } from 'lucide-react';
import { toast } from 'sonner';
import { orderService } from '../../services/orderService.js';
import { getErrorMessage } from '../../services/api.js';
import { useSocket } from '../../hooks/useSocket.js';
import { formatElapsedMinutes, formatTime } from '../../utils/dateUtils.js';
import { Loader } from '../../components/common/Loader.jsx';
import { StatusBadge } from '../../components/common/StatusBadge.jsx';

const TABS = [
  { value: 'ACTIVE', label: 'Active Queue' },
  { value: 'PENDING', label: 'Pending' },
  { value: 'PREPARING', label: 'Preparing' },
  { value: 'READY', label: 'Ready' },
  { value: 'SERVED', label: 'Served' },
  { value: 'CANCELLED', label: 'Cancelled' },
];

const ACCENT_STYLES = {
  PENDING: 'border-t-status-cleaning',
  PREPARING: 'border-t-terracotta',
  READY: 'border-t-sage',
  SERVED: 'border-t-sage/50',
  CANCELLED: 'border-t-status-cancelled',
};

export function KitchenDisplay() {
  const [kots, setKots] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('ACTIVE');
  const [updatingId, setUpdatingId] = useState(null);
  const [, setTick] = useState(0);

  const loadKots = useCallback(
    async ({ silent = false } = {}) => {
      if (!silent) setLoading(true);
      try {
        const params =
          activeTab === 'ACTIVE' ? { activeOnly: true } : { status: activeTab };
        const data = await orderService.getKots(params);
        setKots(data);
      } catch (error) {
        toast.error(getErrorMessage(error, 'Failed to load kitchen queue'));
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [activeTab]
  );

  useEffect(() => {
    loadKots();
  }, [loadKots]);

  // Keep elapsed time badges live every 30s
  useEffect(() => {
    const interval = setInterval(() => setTick((t) => t + 1), 30000);
    return () => clearInterval(interval);
  }, []);

  useSocket({
    'kot:created': (payload) => {
      toast.info(`New kitchen ticket: ${payload?.kot?.kotNumber || 'KOT'}`);
      loadKots({ silent: true });
    },
    'kot:updated': () => {
      loadKots({ silent: true });
    },
  });

  const handleStatusChange = async (kotId, status) => {
    setUpdatingId(kotId);
    try {
      const updated = await orderService.updateKotStatus(kotId, status);
      toast.success(`${updated.kotNumber} marked as ${status}`);
      loadKots({ silent: true });
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not update KOT status'));
    } finally {
      setUpdatingId(null);
    }
  };

  const counts = useMemo(() => {
    return kots.reduce(
      (acc, kot) => {
        acc[kot.status] = (acc[kot.status] || 0) + 1;
        return acc;
      },
      { PENDING: 0, PREPARING: 0, READY: 0 }
    );
  }, [kots]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2.5">
            <h2 className="font-display text-3xl text-espresso">Kitchen Display</h2>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-sage-soft px-2.5 py-0.5 text-xs font-medium text-sage">
              <Radio className="h-3 w-3 animate-pulse" />
              Live
            </span>
          </div>
          <p className="mt-1 text-sm text-espresso-muted">
            Real-time Kitchen Order Tickets (KOT) synced across waiters and kitchen staff via
            Socket.IO.
          </p>
        </div>
        <button type="button" onClick={() => loadKots()} className="sd-btn-secondary">
          <RefreshCw className="h-4 w-4" />
          Refresh Queue
        </button>
      </div>

      {/* Queue Tabs */}
      <div className="flex flex-wrap gap-2">
        {TABS.map((tab) => (
          <button
            key={tab.value}
            type="button"
            onClick={() => setActiveTab(tab.value)}
            className={`rounded-xl px-4 py-2 text-xs font-semibold transition-colors ${
              activeTab === tab.value
                ? 'bg-terracotta text-ivory shadow-soft'
                : 'border border-beige-border bg-white text-espresso-muted hover:text-espresso'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'ACTIVE' && (
        <div className="grid gap-3 grid-cols-3">
          <div className="sd-card px-4 py-3">
            <p className="text-xs text-espresso-muted">Pending</p>
            <p className="text-2xl font-semibold text-status-cleaning">{counts.PENDING || 0}</p>
          </div>
          <div className="sd-card px-4 py-3">
            <p className="text-xs text-espresso-muted">Preparing</p>
            <p className="text-2xl font-semibold text-terracotta">{counts.PREPARING || 0}</p>
          </div>
          <div className="sd-card px-4 py-3">
            <p className="text-xs text-espresso-muted">Ready to Serve</p>
            <p className="text-2xl font-semibold text-sage">{counts.READY || 0}</p>
          </div>
        </div>
      )}

      {/* KOT Cards Grid */}
      {loading ? (
        <Loader label="Loading kitchen tickets..." />
      ) : kots.length === 0 ? (
        <div className="sd-card p-12 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-beige/60 text-espresso-muted">
            <ChefHat className="h-6 w-6" />
          </div>
          <p className="text-sm font-medium text-espresso">Kitchen queue is clear</p>
          <p className="mt-1 text-xs text-espresso-muted">
            New tickets sent from tables or room service will appear here automatically.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {kots.map((kot) => (
            <article
              key={kot.id}
              className={`sd-card flex flex-col justify-between border-t-4 p-5 ${
                ACCENT_STYLES[kot.status] || 'border-t-beige'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-2 pb-3 border-b border-beige-border">
                  <div>
                    <div className="flex items-center gap-2">
                      {kot.orderType === 'ROOM_SERVICE' ? (
                        <span className="inline-flex items-center gap-1 rounded-lg bg-terracotta-soft px-2 py-0.5 text-xs font-semibold text-terracotta-hover">
                          <BedDouble className="h-3.5 w-3.5" />
                          Room {kot.roomNumberSnapshot || '—'}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-lg bg-espresso px-2 py-0.5 text-xs font-semibold text-ivory">
                          <UtensilsCrossed className="h-3 w-3" />
                          Table {kot.tableNumberSnapshot || '—'}
                        </span>
                      )}
                      <StatusBadge status={kot.status} />
                    </div>
                    <p className="mt-1.5 text-xs font-medium text-espresso-muted">
                      {kot.kotNumber}
                    </p>
                  </div>
                  <div className="text-right text-xs text-espresso-muted">
                    <p className="flex items-center justify-end gap-1 font-semibold text-espresso">
                      <Clock className="h-3.5 w-3.5 text-terracotta" />
                      {formatElapsedMinutes(kot.createdAt)}
                    </p>
                    <p>{formatTime(kot.createdAt)}</p>
                  </div>
                </div>

                <ul className="my-3.5 space-y-2">
                  {kot.items.map((item) => (
                    <li key={item.id} className="text-sm">
                      <p className="font-semibold text-espresso">
                        <span className="mr-1.5 inline-flex h-5 min-w-[20px] items-center justify-center rounded bg-beige/80 px-1 text-xs font-bold text-espresso">
                          {item.quantity}
                        </span>
                        {item.itemNameSnapshot}
                      </p>
                      {item.notes && (
                        <p className="ml-7 mt-0.5 text-xs italic text-status-occupied">
                          ↳ {item.notes}
                        </p>
                      )}
                    </li>
                  ))}
                </ul>

                {kot.instructions && (
                  <div className="mb-4 rounded-xl border border-status-cleaning/25 bg-[#FBF4E7] px-3 py-2 text-xs text-espresso">
                    <span className="font-semibold">Kitchen Note:</span> {kot.instructions}
                  </div>
                )}
              </div>

              {/* Action Controls */}
              {kot.status !== 'SERVED' && kot.status !== 'CANCELLED' && (
                <div className="flex flex-wrap gap-2 border-t border-beige-border pt-3">
                  {kot.status === 'PENDING' && (
                    <button
                      type="button"
                      disabled={updatingId === kot.id}
                      onClick={() => handleStatusChange(kot.id, 'PREPARING')}
                      className="sd-btn-primary flex-1 py-2 text-xs"
                    >
                      Start Preparing
                    </button>
                  )}
                  {kot.status === 'PREPARING' && (
                    <button
                      type="button"
                      disabled={updatingId === kot.id}
                      onClick={() => handleStatusChange(kot.id, 'READY')}
                      className="inline-flex flex-1 items-center justify-center rounded-xl bg-sage px-3 py-2 text-xs font-medium text-ivory transition-colors hover:opacity-90 disabled:opacity-60"
                    >
                      Mark Ready
                    </button>
                  )}
                  {kot.status === 'READY' && (
                    <button
                      type="button"
                      disabled={updatingId === kot.id}
                      onClick={() => handleStatusChange(kot.id, 'SERVED')}
                      className="inline-flex flex-1 items-center justify-center rounded-xl bg-sage px-3 py-2 text-xs font-medium text-ivory transition-colors hover:opacity-90 disabled:opacity-60"
                    >
                      Mark Served
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={updatingId === kot.id}
                    onClick={() => handleStatusChange(kot.id, 'CANCELLED')}
                    className="sd-btn-secondary py-2 px-3 text-xs text-status-cancelled"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

export default KitchenDisplay;
