import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Search,
  Plus,
  Minus,
  Trash2,
  ChefHat,
  Save,
  Receipt,
  Clock,
  Users,
  CheckCircle2,
  Leaf,
} from 'lucide-react';
import { toast } from 'sonner';
import { tableService } from '../../services/tableService.js';
import { menuService } from '../../services/menuService.js';
import { orderService } from '../../services/orderService.js';
import { getErrorMessage } from '../../services/api.js';
import { useSocket } from '../../hooks/useSocket.js';
import { formatCurrency } from '../../utils/formatCurrency.js';
import { formatElapsedMinutes, formatTime } from '../../utils/dateUtils.js';
import { Loader } from '../../components/common/Loader.jsx';
import { StatusBadge } from '../../components/common/StatusBadge.jsx';

const makeIdempotencyKey = (prefix) =>
  `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

export function TableDetails() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [table, setTable] = useState(null);
  const [categories, setCategories] = useState([]);
  const [menuItems, setMenuItems] = useState([]);
  const [loading, setLoading] = useState(true);

  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [search, setSearch] = useState('');
  const [vegOnly, setVegOnly] = useState(false);

  const [draftItems, setDraftItems] = useState([]);
  const [orderNotes, setOrderNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sendingKotId, setSendingKotId] = useState(null);

  const loadData = useCallback(
    async ({ silent = false } = {}) => {
      if (!silent) setLoading(true);
      try {
        const [tableData, catData, menuData] = await Promise.all([
          tableService.getTableById(id),
          menuService.getCategories(),
          menuService.getMenuItems({ availableOnly: true }),
        ]);
        setTable(tableData);
        setCategories(catData);
        setMenuItems(menuData);
      } catch (error) {
        toast.error(getErrorMessage(error, 'Could not load table dining session'));
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [id]
  );

  useEffect(() => {
    loadData();
  }, [loadData]);

  useSocket({
    'order:updated': (payload) => {
      if (!payload?.diningSessionId || payload.diningSessionId === table?.activeSession?.id) {
        loadData({ silent: true });
      }
    },
    'kot:updated': () => loadData({ silent: true }),
    'table:updated': (payload) => {
      if (!payload?.tableId || payload.tableId === id) {
        loadData({ silent: true });
      }
    },
  });

  const activeSession = table?.activeSession || null;

  const filteredMenu = useMemo(() => {
    return menuItems.filter((item) => {
      if (selectedCategory !== 'ALL' && item.categoryId !== selectedCategory) return false;
      if (vegOnly && !item.isVeg) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        const matchesName = item.name.toLowerCase().includes(q);
        const matchesDesc = (item.description || '').toLowerCase().includes(q);
        if (!matchesName && !matchesDesc) return false;
      }
      return true;
    });
  }, [menuItems, selectedCategory, vegOnly, search]);

  const draftSubtotal = useMemo(() => {
    return draftItems.reduce((sum, item) => sum + Number(item.price) * item.quantity, 0);
  }, [draftItems]);

  const sessionRunningTotal = useMemo(() => {
    if (!activeSession?.orders) return 0;
    return activeSession.orders
      .filter((order) => order.status !== 'CANCELLED')
      .reduce((sum, order) => sum + Number(order.subtotal || 0), 0);
  }, [activeSession]);

  const addToDraft = (menuItem) => {
    setDraftItems((prev) => {
      const existing = prev.find((item) => item.menuItemId === menuItem.id);
      if (existing) {
        return prev.map((item) =>
          item.menuItemId === menuItem.id ? { ...item, quantity: item.quantity + 1 } : item
        );
      }
      return [
        ...prev,
        {
          menuItemId: menuItem.id,
          name: menuItem.name,
          price: Number(menuItem.price),
          quantity: 1,
          notes: '',
        },
      ];
    });
  };

  const updateDraftQty = (menuItemId, delta) => {
    setDraftItems((prev) =>
      prev
        .map((item) =>
          item.menuItemId === menuItemId
            ? { ...item, quantity: Math.max(0, item.quantity + delta) }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const updateDraftNote = (menuItemId, notes) => {
    setDraftItems((prev) =>
      prev.map((item) => (item.menuItemId === menuItemId ? { ...item, notes } : item))
    );
  };

  const submitDraftOrder = async ({ sendToKitchen = false } = {}) => {
    if (!activeSession) {
      toast.error('Open a dining session before placing orders.');
      return;
    }
    if (draftItems.length === 0) {
      toast.error('Add at least one menu item to the order.');
      return;
    }

    setSubmitting(true);
    try {
      const createdOrder = await orderService.createOrder({
        type: 'DINE_IN',
        diningSessionId: activeSession.id,
        notes: orderNotes.trim() || null,
        idempotencyKey: makeIdempotencyKey('ord'),
        items: draftItems.map((item) => ({
          menuItemId: item.menuItemId,
          quantity: item.quantity,
          notes: item.notes.trim() || null,
        })),
      });

      if (sendToKitchen) {
        await orderService.createKot({
          orderId: createdOrder.id,
          instructions: orderNotes.trim() || null,
          idempotencyKey: makeIdempotencyKey('kot'),
        });
        toast.success(`Order ${createdOrder.orderNumber} saved and sent to kitchen (KOT)`);
      } else {
        toast.success(`Order ${createdOrder.orderNumber} saved`);
      }

      setDraftItems([]);
      setOrderNotes('');
      loadData({ silent: true });
    } catch (error) {
      toast.error(getErrorMessage(error, 'Failed to place order'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleSendExistingOrderToKot = async (order) => {
    setSendingKotId(order.id);
    try {
      const kot = await orderService.createKot({
        orderId: order.id,
        instructions: order.notes || null,
        idempotencyKey: makeIdempotencyKey('kot'),
      });
      toast.success(`KOT ${kot.kotNumber} sent to kitchen`);
      loadData({ silent: true });
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not send order to kitchen'));
    } finally {
      setSendingKotId(null);
    }
  };

  const handleRemoveUnsentItem = async (order, itemId) => {
    try {
      if (order.items.length === 1) {
        await orderService.updateOrderStatus(order.id, 'CANCELLED');
        toast.success(`Order ${order.orderNumber} cancelled`);
      } else {
        await orderService.updateOrder(order.id, { removeItemIds: [itemId] });
        toast.success('Item removed from order');
      }
      loadData({ silent: true });
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not remove item'));
    }
  };

  if (loading) {
    return <Loader label="Loading dining session & menu..." />;
  }

  if (!table) {
    return (
      <div className="sd-card p-8 text-center">
        <p className="text-sm text-espresso-muted mb-4">Table not found.</p>
        <Link to="/restaurant/tables" className="sd-btn-primary">
          <ArrowLeft className="h-4 w-4" />
          Back to Floor Map
        </Link>
      </div>
    );
  }

  if (!activeSession) {
    return (
      <div className="sd-card mx-auto max-w-lg p-8 text-center space-y-4">
        <StatusBadge status={table.status} />
        <h2 className="font-display text-3xl text-espresso">Table {table.tableNumber}</h2>
        <p className="text-sm text-espresso-muted">
          There is no active dining session on this table yet. Open a session from the floor map to
          start taking orders.
        </p>
        <div className="flex justify-center gap-2">
          <Link to="/restaurant/tables" className="sd-btn-primary">
            <ArrowLeft className="h-4 w-4" />
            Return to Floor Map
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="flex items-start gap-3">
          <button
            type="button"
            onClick={() => navigate('/restaurant/tables')}
            className="mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-beige-border bg-white text-espresso hover:bg-beige/60"
            aria-label="Back to tables"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-3xl text-espresso">Table {table.tableNumber}</h2>
              <StatusBadge status={table.status} />
              <span className="text-xs font-medium text-espresso-muted">{table.section}</span>
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-4 text-xs text-espresso-muted">
              <span className="flex items-center gap-1">
                <Users className="h-3.5 w-3.5" />
                {activeSession.guestCount} guests
              </span>
              <span className="flex items-center gap-1">
                <Clock className="h-3.5 w-3.5" />
                Open {formatElapsedMinutes(activeSession.startedAt)} (since{' '}
                {formatTime(activeSession.startedAt)})
              </span>
              <span>Opened by {activeSession.openedBy?.fullName}</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="rounded-xl border border-beige-border bg-white px-4 py-2 text-right">
            <p className="text-[11px] font-medium uppercase tracking-wider text-espresso-muted">
              Session Total
            </p>
            <p className="text-lg font-semibold text-espresso">
              {formatCurrency(sessionRunningTotal)}
            </p>
          </div>
          <Link to="/billing/restaurant" className="sd-btn-secondary">
            <Receipt className="h-4 w-4" />
            Proceed to Bill
          </Link>
        </div>
      </div>

      {/* Main Split Workspace */}
      <div className="grid gap-6 lg:grid-cols-12 items-start">
        {/* Left: Menu Browser */}
        <div className="lg:col-span-7 space-y-4">
          <div className="sd-card p-4 space-y-3">
            <div className="flex flex-col gap-3 sm:flex-row">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-espresso-light" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search menu items..."
                  className="sd-input pl-9"
                />
              </div>
              <button
                type="button"
                onClick={() => setVegOnly((prev) => !prev)}
                className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors ${
                  vegOnly
                    ? 'border-sage bg-sage-soft text-sage'
                    : 'border-beige-border bg-white text-espresso-muted hover:text-espresso'
                }`}
              >
                <Leaf className="h-3.5 w-3.5" />
                Veg Only
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setSelectedCategory('ALL')}
                className={`rounded-xl px-3 py-1.5 text-xs font-medium transition-colors ${
                  selectedCategory === 'ALL'
                    ? 'bg-espresso text-ivory'
                    : 'bg-beige/55 text-espresso-muted hover:text-espresso'
                }`}
              >
                All Categories
              </button>
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`rounded-xl px-3 py-1.5 text-xs font-medium transition-colors ${
                    selectedCategory === cat.id
                      ? 'bg-espresso text-ivory'
                      : 'bg-beige/55 text-espresso-muted hover:text-espresso'
                  }`}
                >
                  {cat.name}
                </button>
              ))}
            </div>
          </div>

          {filteredMenu.length === 0 ? (
            <div className="sd-card p-8 text-center text-sm text-espresso-muted">
              No available menu items match your search.
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {filteredMenu.map((item) => {
                const inDraft = draftItems.find((d) => d.menuItemId === item.id);
                return (
                  <div
                    key={item.id}
                    className="sd-card flex flex-col justify-between p-4 transition-colors hover:border-terracotta/45"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-start gap-2 min-w-0">
                          <span
                            className={`mt-1 h-2.5 w-2.5 shrink-0 rounded-full border ${
                              item.isVeg
                                ? 'border-sage bg-sage'
                                : 'border-status-occupied bg-status-occupied'
                            }`}
                            title={item.isVeg ? 'Vegetarian' : 'Non-Vegetarian'}
                          />
                          <h4 className="text-sm font-semibold text-espresso leading-snug">
                            {item.name}
                          </h4>
                        </div>
                        <span className="shrink-0 text-sm font-semibold text-espresso">
                          {formatCurrency(item.price)}
                        </span>
                      </div>
                      {item.description && (
                        <p className="mt-1.5 line-clamp-2 text-xs text-espresso-muted">
                          {item.description}
                        </p>
                      )}
                    </div>

                    <div className="mt-4 flex items-center justify-between">
                      <span className="text-[11px] font-medium text-espresso-light">
                        {item.category?.name}
                      </span>
                      {inDraft ? (
                        <div className="flex items-center gap-2 rounded-xl border border-terracotta/30 bg-terracotta-soft/50 px-2 py-1">
                          <button
                            type="button"
                            onClick={() => updateDraftQty(item.id, -1)}
                            className="rounded p-0.5 text-terracotta hover:bg-terracotta hover:text-ivory"
                            aria-label={`Decrease quantity of ${item.name}`}
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="w-5 text-center text-xs font-semibold text-espresso">
                            {inDraft.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateDraftQty(item.id, 1)}
                            className="rounded p-0.5 text-terracotta hover:bg-terracotta hover:text-ivory"
                            aria-label={`Increase quantity of ${item.name}`}
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => addToDraft(item)}
                          className="inline-flex items-center gap-1 rounded-xl bg-beige/70 px-3 py-1.5 text-xs font-semibold text-espresso transition-colors hover:bg-terracotta hover:text-ivory"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          Add
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: New Order Cart + Existing Session Orders */}
        <div className="lg:col-span-5 space-y-5">
          {/* New Order Panel */}
          <div className="sd-card overflow-hidden">
            <div className="border-b border-beige-border bg-white px-5 py-3.5 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-espresso">New Order</h3>
              <span className="text-xs text-espresso-muted">
                {draftItems.reduce((sum, i) => sum + i.quantity, 0)} items
              </span>
            </div>

            <div className="p-5 space-y-4">
              {draftItems.length === 0 ? (
                <p className="rounded-xl bg-beige/40 py-6 text-center text-xs text-espresso-muted">
                  Select dishes from the menu to create a new order for this table.
                </p>
              ) : (
                <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
                  {draftItems.map((item) => (
                    <div
                      key={item.menuItemId}
                      className="rounded-xl border border-beige-border bg-ivory-soft p-3 space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-espresso">{item.name}</p>
                          <p className="text-xs text-espresso-muted">
                            {formatCurrency(item.price)} each
                          </p>
                        </div>
                        <span className="text-sm font-semibold text-espresso">
                          {formatCurrency(item.price * item.quantity)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <input
                          type="text"
                          value={item.notes}
                          onChange={(e) => updateDraftNote(item.menuItemId, e.target.value)}
                          placeholder="Kitchen note (e.g., less spicy)"
                          className="flex-1 rounded-lg border border-beige-border bg-white px-2.5 py-1 text-xs text-espresso focus:border-terracotta focus:outline-none"
                        />
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => updateDraftQty(item.menuItemId, -1)}
                            className="rounded-lg border border-beige-border bg-white p-1 text-espresso hover:bg-beige/60"
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <span className="w-5 text-center text-xs font-semibold">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateDraftQty(item.menuItemId, 1)}
                            className="rounded-lg border border-beige-border bg-white p-1 text-espresso hover:bg-beige/60"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div>
                <input
                  type="text"
                  value={orderNotes}
                  onChange={(e) => setOrderNotes(e.target.value)}
                  placeholder="Overall kitchen instructions (optional)"
                  className="sd-input py-2 text-xs"
                />
              </div>

              <div className="flex items-center justify-between border-t border-beige-border pt-3 text-sm">
                <span className="font-medium text-espresso-muted">Order Subtotal</span>
                <span className="text-base font-semibold text-espresso">
                  {formatCurrency(draftSubtotal)}
                </span>
              </div>

              <div className="grid gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  disabled={submitting || draftItems.length === 0}
                  onClick={() => submitDraftOrder({ sendToKitchen: false })}
                  className="sd-btn-secondary"
                >
                  <Save className="h-4 w-4" />
                  Save Order
                </button>
                <button
                  type="button"
                  disabled={submitting || draftItems.length === 0}
                  onClick={() => submitDraftOrder({ sendToKitchen: true })}
                  className="sd-btn-primary"
                >
                  <ChefHat className="h-4 w-4" />
                  Send KOT
                </button>
              </div>
            </div>
          </div>

          {/* Existing Orders in this Session */}
          <div className="space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-espresso-muted">
              Session Orders ({activeSession.orders?.length || 0})
            </h3>

            {!activeSession.orders?.length ? (
              <div className="sd-card p-5 text-center text-xs text-espresso-muted">
                No orders placed yet in this dining session.
              </div>
            ) : (
              activeSession.orders.map((order) => {
                const unsentCount = order.items.filter((i) => !i.isSentToKitchen).length;
                return (
                  <div key={order.id} className="sd-card p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-espresso">{order.orderNumber}</p>
                        <p className="text-xs text-espresso-muted">
                          {formatTime(order.createdAt)} · {order.createdBy?.fullName}
                        </p>
                      </div>
                      <StatusBadge status={order.status} />
                    </div>

                    <ul className="divide-y divide-beige-border/70 text-xs">
                      {order.items.map((item) => (
                        <li key={item.id} className="flex items-center justify-between gap-2 py-2">
                          <div className="min-w-0">
                            <p className="font-medium text-espresso">
                              {item.quantity}× {item.itemNameSnapshot}
                            </p>
                            {item.notes && (
                              <p className="text-[11px] italic text-espresso-muted">
                                Note: {item.notes}
                              </p>
                            )}
                            {item.isSentToKitchen ? (
                              <span className="mt-0.5 inline-flex items-center gap-1 text-[10px] font-medium text-sage">
                                <CheckCircle2 className="h-3 w-3" /> Sent to Kitchen
                              </span>
                            ) : (
                              <span className="text-[10px] font-medium text-status-cleaning">
                                Not sent yet
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="font-semibold text-espresso">
                              {formatCurrency(item.lineTotal)}
                            </span>
                            {!item.isSentToKitchen && order.status !== 'CANCELLED' && (
                              <button
                                type="button"
                                onClick={() => handleRemoveUnsentItem(order, item.id)}
                                className="rounded p-1 text-espresso-light hover:bg-[#F5E4E4] hover:text-status-cancelled"
                                title="Remove unsent item"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </li>
                      ))}
                    </ul>

                    <div className="flex items-center justify-between border-t border-beige-border pt-2.5 text-xs">
                      <span className="font-semibold text-espresso">
                        Subtotal: {formatCurrency(order.subtotal)}
                      </span>
                      {unsentCount > 0 && order.status !== 'CANCELLED' && (
                        <button
                          type="button"
                          disabled={sendingKotId === order.id}
                          onClick={() => handleSendExistingOrderToKot(order)}
                          className="sd-btn-primary py-1.5 px-3 text-xs"
                        >
                          <ChefHat className="h-3.5 w-3.5" />
                          {sendingKotId === order.id ? 'Sending...' : `Send ${unsentCount} to KOT`}
                        </button>
                      )}
                    </div>

                    {order.kots?.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {order.kots.map((kot) => (
                          <span
                            key={kot.id}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-beige/55 px-2 py-1 text-[11px] font-medium text-espresso"
                          >
                            {kot.kotNumber}
                            <StatusBadge status={kot.status} />
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default TableDetails;
