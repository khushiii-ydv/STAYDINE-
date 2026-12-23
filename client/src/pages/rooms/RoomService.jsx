import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { BedDouble, Search, Plus, Minus, ChefHat, Leaf, LogOut } from 'lucide-react';
import { toast } from 'sonner';
import { roomService } from '../../services/roomService.js';
import { menuService } from '../../services/menuService.js';
import { getErrorMessage } from '../../services/api.js';
import { useSocket } from '../../hooks/useSocket.js';
import { formatCurrency } from '../../utils/formatCurrency.js';
import { formatTime } from '../../utils/dateUtils.js';
import { Loader } from '../../components/common/Loader.jsx';
import { StatusBadge } from '../../components/common/StatusBadge.jsx';

export function RoomService() {
  const [searchParams] = useSearchParams();
  const initialStayId = searchParams.get('stayId') || '';

  const [stays, setStays] = useState([]);
  const [categories, setCategories] = useState([]);
  const [menuItems, setMenuItems] = useState([]);
  const [loading, setLoading] = useState(true);

  const [selectedStayId, setSelectedStayId] = useState(initialStayId);
  const [stayOrders, setStayOrders] = useState([]);

  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [search, setSearch] = useState('');
  const [vegOnly, setVegOnly] = useState(false);

  const [cart, setCart] = useState([]);
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadBase = useCallback(async () => {
    setLoading(true);
    try {
      const [stayData, catData, menuData] = await Promise.all([
        roomService.getActiveStays(),
        menuService.getCategories(),
        menuService.getMenuItems({ availableOnly: true }),
      ]);
      setStays(stayData);
      setCategories(catData);
      setMenuItems(menuData);
      if (!selectedStayId && stayData.length > 0) {
        setSelectedStayId(initialStayId || stayData[0].id);
      }
    } catch (error) {
      toast.error(getErrorMessage(error, 'Failed to load room service desk'));
    } finally {
      setLoading(false);
    }
  }, [initialStayId, selectedStayId]);

  useEffect(() => {
    loadBase();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadOrdersForStay = useCallback(async (stayId) => {
    if (!stayId) {
      setStayOrders([]);
      return;
    }
    try {
      const orders = await roomService.getRoomServiceOrders(stayId);
      setStayOrders(orders);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not load room service orders'));
    }
  }, []);

  useEffect(() => {
    loadOrdersForStay(selectedStayId);
  }, [selectedStayId, loadOrdersForStay]);

  useSocket({
    'order:updated': () => {
      if (selectedStayId) loadOrdersForStay(selectedStayId);
    },
    'kot:updated': () => {
      if (selectedStayId) loadOrdersForStay(selectedStayId);
    },
  });

  const selectedStay = stays.find((s) => s.id === selectedStayId);

  const filteredMenu = useMemo(() => {
    return menuItems.filter((item) => {
      if (selectedCategory !== 'ALL' && item.categoryId !== selectedCategory) return false;
      if (vegOnly && !item.isVeg) return false;
      if (search.trim() && !item.name.toLowerCase().includes(search.trim().toLowerCase())) {
        return false;
      }
      return true;
    });
  }, [menuItems, selectedCategory, vegOnly, search]);

  const addToCart = (item) => {
    setCart((prev) => {
      const existing = prev.find((c) => c.menuItemId === item.id);
      if (existing) {
        return prev.map((c) =>
          c.menuItemId === item.id ? { ...c, quantity: c.quantity + 1 } : c
        );
      }
      return [...prev, { menuItemId: item.id, name: item.name, price: Number(item.price), quantity: 1 }];
    });
  };

  const updateQty = (menuItemId, delta) => {
    setCart((prev) =>
      prev
        .map((c) => (c.menuItemId === menuItemId ? { ...c, quantity: c.quantity + delta } : c))
        .filter((c) => c.quantity > 0)
    );
  };

  const cartSubtotal = cart.reduce((sum, i) => sum + i.price * i.quantity, 0);

  const handlePlaceOrder = async () => {
    if (!selectedStay) {
      toast.error('Select an active guest stay first.');
      return;
    }
    if (cart.length === 0) {
      toast.error('Add at least one dish to the room-service order.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await roomService.createRoomServiceOrder({
        guestStayId: selectedStay.id,
        notes: notes.trim() || null,
        sendToKitchen: true,
        idempotencyKey: `rs-${selectedStay.id}-${Date.now()}`,
        items: cart.map((c) => ({ menuItemId: c.menuItemId, quantity: c.quantity })),
      });
      toast.success(
        `Order ${res.order.orderNumber} charged to Stay ${selectedStay.stayNumber} & sent to Kitchen`
      );
      setCart([]);
      setNotes('');
      loadOrdersForStay(selectedStay.id);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not place room service order'));
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <Loader label="Loading room service menu..." />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-3xl text-espresso">Room Service</h2>
          <p className="mt-1 text-sm text-espresso-muted">
            Orders link directly to the exact active GuestStay ID and post to the consolidated
            checkout invoice.
          </p>
        </div>
        {selectedStay && (
          <Link to={`/rooms/check-out/${selectedStay.id}`} className="sd-btn-secondary">
            <LogOut className="h-4 w-4" />
            View Checkout Folio
          </Link>
        )}
      </div>

      {/* Active Stay Selector */}
      <div className="sd-panel p-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-3 flex-1">
          <BedDouble className="h-5 w-5 text-terracotta shrink-0" />
          {stays.length === 0 ? (
            <p className="text-sm text-espresso-muted">
              No active checked-in rooms right now.{' '}
              <Link to="/rooms/check-in" className="text-terracotta font-medium underline">
                Check in a guest
              </Link>{' '}
              to take room-service orders.
            </p>
          ) : (
            <select
              value={selectedStayId}
              onChange={(e) => setSelectedStayId(e.target.value)}
              className="sd-input max-w-md"
            >
              {stays.map((stay) => (
                <option key={stay.id} value={stay.id}>
                  Room {stay.room?.roomNumber} · {stay.guest?.fullName} (Stay {stay.stayNumber})
                </option>
              ))}
            </select>
          )}
        </div>
        {selectedStay && (
          <span className="text-xs font-medium text-espresso-muted">
            Room Service Total:{' '}
            <strong className="text-espresso">
              {formatCurrency(
                stayOrders
                  .filter((o) => o.status !== 'CANCELLED')
                  .reduce((sum, o) => sum + Number(o.subtotal || 0), 0)
              )}
            </strong>
          </span>
        )}
      </div>

      {selectedStay && (
        <div className="grid gap-6 lg:grid-cols-12 items-start">
          {/* Menu Browser */}
          <div className="lg:col-span-7 space-y-4">
            <div className="sd-card p-4 space-y-3">
              <div className="flex gap-3">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-espresso-light" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search dishes..."
                    className="sd-input pl-9"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setVegOnly((v) => !v)}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 text-xs font-semibold ${
                    vegOnly
                      ? 'border-sage bg-sage-soft text-sage'
                      : 'border-beige-border bg-white text-espresso-muted'
                  }`}
                >
                  <Leaf className="h-3.5 w-3.5" /> Veg
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedCategory('ALL')}
                  className={`rounded-xl px-3 py-1.5 text-xs font-medium ${
                    selectedCategory === 'ALL' ? 'bg-espresso text-ivory' : 'bg-beige/60 text-espresso'
                  }`}
                >
                  All
                </button>
                {categories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setSelectedCategory(cat.id)}
                    className={`rounded-xl px-3 py-1.5 text-xs font-medium ${
                      selectedCategory === cat.id
                        ? 'bg-espresso text-ivory'
                        : 'bg-beige/60 text-espresso'
                    }`}
                  >
                    {cat.name}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              {filteredMenu.map((item) => (
                <div key={item.id} className="sd-card flex flex-col justify-between p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2">
                      <span
                        className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                          item.isVeg ? 'bg-sage' : 'bg-status-occupied'
                        }`}
                      />
                      <p className="text-sm font-semibold text-espresso">{item.name}</p>
                    </div>
                    <span className="text-sm font-semibold text-espresso">
                      {formatCurrency(item.price)}
                    </span>
                  </div>
                  <div className="mt-3 flex justify-end">
                    <button
                      type="button"
                      onClick={() => addToCart(item)}
                      className="inline-flex items-center gap-1 rounded-xl bg-beige/70 px-3 py-1.5 text-xs font-semibold text-espresso hover:bg-terracotta hover:text-ivory"
                    >
                      <Plus className="h-3.5 w-3.5" /> Add
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Cart & Stay Order History */}
          <div className="lg:col-span-5 space-y-5">
            <div className="sd-card p-5 space-y-4">
              <h3 className="text-sm font-semibold text-espresso">
                New Order · Room {selectedStay.room?.roomNumber}
              </h3>
              {cart.length === 0 ? (
                <p className="rounded-xl bg-beige/40 py-6 text-center text-xs text-espresso-muted">
                  Add items from the menu to send to the kitchen and post to the guest's stay.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {cart.map((c) => (
                    <div
                      key={c.menuItemId}
                      className="flex items-center justify-between rounded-xl border border-beige-border bg-ivory-soft px-3 py-2 text-xs"
                    >
                      <div>
                        <p className="font-semibold text-espresso">{c.name}</p>
                        <p className="text-espresso-muted">{formatCurrency(c.price * c.quantity)}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => updateQty(c.menuItemId, -1)}
                          className="rounded border border-beige-border bg-white p-1"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="font-semibold">{c.quantity}</span>
                        <button
                          type="button"
                          onClick={() => updateQty(c.menuItemId, 1)}
                          className="rounded border border-beige-border bg-white p-1"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Delivery instructions (e.g., extra cutlery)..."
                className="sd-input py-2 text-xs"
              />
              <div className="flex justify-between border-t border-beige-border pt-3 text-sm font-semibold">
                <span>Order Subtotal</span>
                <span>{formatCurrency(cartSubtotal)}</span>
              </div>
              <button
                type="button"
                disabled={submitting || cart.length === 0}
                onClick={handlePlaceOrder}
                className="sd-btn-primary w-full"
              >
                <ChefHat className="h-4 w-4" />
                {submitting ? 'Sending...' : 'Charge to Stay & Send KOT'}
              </button>
            </div>

            <div className="space-y-2.5">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-espresso-muted">
                Posted Stay Orders ({stayOrders.length})
              </h3>
              {stayOrders.map((order) => (
                <div key={order.id} className="sd-card p-3.5 text-xs space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-espresso">{order.orderNumber}</span>
                    <StatusBadge status={order.status} />
                  </div>
                  <p className="text-espresso-muted">
                    {order.items?.map((i) => `${i.quantity}× ${i.itemNameSnapshot}`).join(', ')}
                  </p>
                  <div className="flex justify-between text-espresso-muted pt-1 border-t border-beige-border/60">
                    <span>{formatTime(order.createdAt)}</span>
                    <span className="font-semibold text-espresso">
                      {formatCurrency(order.subtotal)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default RoomService;
