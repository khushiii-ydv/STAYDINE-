import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, RefreshCw, Eye, ChefHat, UtensilsCrossed, BedDouble } from 'lucide-react';
import { toast } from 'sonner';
import { orderService } from '../../services/orderService.js';
import { getErrorMessage } from '../../services/api.js';
import { useSocket } from '../../hooks/useSocket.js';
import { formatCurrency } from '../../utils/formatCurrency.js';
import { formatDateTime } from '../../utils/dateUtils.js';
import { Loader } from '../../components/common/Loader.jsx';
import { Modal } from '../../components/common/Modal.jsx';
import { StatusBadge } from '../../components/common/StatusBadge.jsx';

export function OrderManagement() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [sendingKot, setSendingKot] = useState(false);

  const loadOrders = useCallback(
    async ({ silent = false } = {}) => {
      if (!silent) setLoading(true);
      try {
        const { orders: data } = await orderService.getOrders({
          status: statusFilter || undefined,
          type: typeFilter || undefined,
          search: search.trim() || undefined,
          limit: 50,
        });
        setOrders(data);
      } catch (error) {
        toast.error(getErrorMessage(error, 'Failed to load orders'));
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [statusFilter, typeFilter, search]
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      loadOrders();
    }, 200);
    return () => clearTimeout(timer);
  }, [loadOrders]);

  useSocket({
    'order:updated': () => loadOrders({ silent: true }),
    'kot:updated': () => loadOrders({ silent: true }),
  });

  const handleSendToKot = async (order) => {
    setSendingKot(true);
    try {
      const kot = await orderService.createKot({
        orderId: order.id,
        instructions: order.notes || null,
        idempotencyKey: `kot-${order.id}-${Date.now()}`,
      });
      toast.success(`KOT ${kot.kotNumber} sent to kitchen`);
      const refreshed = await orderService.getOrderById(order.id);
      setSelectedOrder(refreshed);
      loadOrders({ silent: true });
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not send KOT'));
    } finally {
      setSendingKot(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-3xl text-espresso">Order Management</h2>
          <p className="mt-1 text-sm text-espresso-muted">
            Track all dine-in and room-service orders with item price snapshots and kitchen ticket
            status.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => loadOrders()} className="sd-btn-secondary">
            <RefreshCw className="h-4 w-4" />
            Refresh
          </button>
          <Link to="/restaurant/tables" className="sd-btn-primary">
            <UtensilsCrossed className="h-4 w-4" />
            Open Floor Map
          </Link>
        </div>
      </div>

      {/* Filters */}
      <div className="sd-panel flex flex-col gap-3 p-3.5 md:flex-row md:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-espresso-light" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by order #, table #, or room #..."
            className="sd-input pl-9"
          />
        </div>
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="sd-input md:w-44"
        >
          <option value="">All Order Types</option>
          <option value="DINE_IN">Dine-In</option>
          <option value="ROOM_SERVICE">Room Service</option>
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="sd-input md:w-44"
        >
          <option value="">All Statuses</option>
          <option value="OPEN">Open</option>
          <option value="IN_KITCHEN">In Kitchen</option>
          <option value="SERVED">Served</option>
          <option value="BILLED">Billed</option>
          <option value="CANCELLED">Cancelled</option>
        </select>
      </div>

      {/* Table */}
      <div className="sd-card overflow-x-auto">
        {loading ? (
          <Loader label="Loading orders..." />
        ) : orders.length === 0 ? (
          <div className="p-10 text-center text-sm text-espresso-muted">
            No orders found matching your filters.
          </div>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="border-b border-beige-border bg-beige/45 text-xs uppercase tracking-wider text-espresso-muted">
              <tr>
                <th className="px-5 py-3.5">Order #</th>
                <th className="px-5 py-3.5">Source</th>
                <th className="px-5 py-3.5">Items</th>
                <th className="px-5 py-3.5">Subtotal</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5">Created</th>
                <th className="px-5 py-3.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-beige-border/70">
              {orders.map((order) => (
                <tr key={order.id} className="hover:bg-ivory-soft">
                  <td className="px-5 py-3.5 font-semibold text-espresso">{order.orderNumber}</td>
                  <td className="px-5 py-3.5">
                    {order.type === 'ROOM_SERVICE' ? (
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-espresso">
                        <BedDouble className="h-3.5 w-3.5 text-terracotta" />
                        Room {order.guestStay?.room?.roomNumber || '—'}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-espresso">
                        <UtensilsCrossed className="h-3.5 w-3.5 text-sage" />
                        Table {order.diningSession?.table?.tableNumber || '—'}
                      </span>
                    )}
                  </td>
                  <td className="px-5 py-3.5 text-espresso-muted">
                    {order.items?.reduce((sum, i) => sum + i.quantity, 0) || 0} items
                  </td>
                  <td className="px-5 py-3.5 font-semibold text-espresso">
                    {formatCurrency(order.subtotal)}
                  </td>
                  <td className="px-5 py-3.5">
                    <StatusBadge status={order.status} />
                  </td>
                  <td className="px-5 py-3.5 text-xs text-espresso-muted">
                    {formatDateTime(order.createdAt)}
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <button
                      type="button"
                      onClick={() => setSelectedOrder(order)}
                      className="inline-flex items-center gap-1 rounded-lg border border-beige-border bg-white px-2.5 py-1.5 text-xs font-medium text-espresso hover:bg-beige/60"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      Details
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Order Detail Modal */}
      <Modal
        open={Boolean(selectedOrder)}
        onClose={() => setSelectedOrder(null)}
        title={selectedOrder?.orderNumber || 'Order Details'}
        subtitle={
          selectedOrder
            ? `${selectedOrder.type === 'ROOM_SERVICE' ? `Room ${selectedOrder.guestStay?.room?.roomNumber || ''}` : `Table ${selectedOrder.diningSession?.table?.tableNumber || ''}`} · Created ${formatDateTime(selectedOrder.createdAt)}`
            : ''
        }
        size="lg"
        footer={
          selectedOrder && (
            <>
              {selectedOrder.diningSession?.table?.id && (
                <Link
                  to={`/restaurant/tables/${selectedOrder.diningSession.table.id}`}
                  className="sd-btn-secondary"
                >
                  Open Table
                </Link>
              )}
              {selectedOrder.items?.some((i) => !i.isSentToKitchen) &&
                selectedOrder.status !== 'CANCELLED' &&
                selectedOrder.status !== 'BILLED' && (
                  <button
                    type="button"
                    disabled={sendingKot}
                    onClick={() => handleSendToKot(selectedOrder)}
                    className="sd-btn-primary"
                  >
                    <ChefHat className="h-4 w-4" />
                    {sendingKot ? 'Sending...' : 'Send Unsent to Kitchen'}
                  </button>
                )}
            </>
          )
        }
      >
        {selectedOrder && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <StatusBadge status={selectedOrder.status} />
              <span className="text-sm font-semibold text-espresso">
                Subtotal: {formatCurrency(selectedOrder.subtotal)}
              </span>
            </div>

            {selectedOrder.notes && (
              <div className="sd-panel px-4 py-2.5 text-xs text-espresso">
                <span className="font-semibold">Instructions:</span> {selectedOrder.notes}
              </div>
            )}

            <div className="rounded-xl border border-beige-border bg-white overflow-hidden">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-beige-border bg-beige/40 text-espresso-muted">
                  <tr>
                    <th className="px-4 py-2.5">Item</th>
                    <th className="px-4 py-2.5">Unit Price</th>
                    <th className="px-4 py-2.5">Qty</th>
                    <th className="px-4 py-2.5">Kitchen</th>
                    <th className="px-4 py-2.5 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-beige-border/70">
                  {selectedOrder.items.map((item) => (
                    <tr key={item.id}>
                      <td className="px-4 py-2.5">
                        <p className="font-medium text-espresso">{item.itemNameSnapshot}</p>
                        {item.notes && (
                          <p className="italic text-espresso-muted">Note: {item.notes}</p>
                        )}
                      </td>
                      <td className="px-4 py-2.5 text-espresso-muted">
                        {formatCurrency(item.unitPriceSnapshot)}
                      </td>
                      <td className="px-4 py-2.5">{item.quantity}</td>
                      <td className="px-4 py-2.5">
                        <span
                          className={
                            item.isSentToKitchen
                              ? 'text-sage font-medium'
                              : 'text-status-cleaning font-medium'
                          }
                        >
                          {item.isSentToKitchen ? 'Sent' : 'Pending KOT'}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-right font-semibold text-espresso">
                        {formatCurrency(item.lineTotal)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {selectedOrder.kots?.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-espresso-muted">
                  Kitchen Order Tickets
                </h4>
                <div className="grid gap-2 sm:grid-cols-2">
                  {selectedOrder.kots.map((kot) => (
                    <div
                      key={kot.id}
                      className="rounded-xl border border-beige-border bg-white p-3 text-xs"
                    >
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="font-semibold text-espresso">{kot.kotNumber}</span>
                        <StatusBadge status={kot.status} />
                      </div>
                      <p className="text-espresso-muted">
                        {kot.items?.map((i) => `${i.quantity}× ${i.itemNameSnapshot}`).join(', ')}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}

export default OrderManagement;
