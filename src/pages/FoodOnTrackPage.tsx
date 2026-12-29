import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Plus, Minus, Search, ShoppingBag, Utensils } from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { FoodItem, FoodOrder, FoodOrderStatus } from '../shared/types';

const ORDER_STAGES: FoodOrderStatus[] = [
  'Order Placed',
  'Restaurant Accepted',
  'Preparing',
  'Ready for Delivery',
  'Delivered',
];

export function FoodOnTrackPage() {
  const { passenger, activeJourney } = useApp();
  const pid = passenger?.passengerId ?? 'RS-PASS-1001';

  const [menu, setMenu] = useState<FoodItem[]>([]);
  const [orders, setOrders] = useState<FoodOrder[]>([]);
  const [category, setCategory] = useState<'All' | 'Veg' | 'Non-Veg'>('All');
  const [search, setSearch] = useState('');
  const [deliveryStation, setDeliveryStation] = useState('Katpadi');
  const [coachNumber, setCoachNumber] = useState(activeJourney?.seat?.coachNumber ?? 'S3');
  const [berthNumber, setBerthNumber] = useState(String(activeJourney?.seat?.berthNumber ?? '42'));
  const [cart, setCart] = useState<Record<string, number>>({});
  const [orderNotice, setOrderNotice] = useState('');
  const [orderError, setOrderError] = useState('');

  const loadData = useCallback(async () => {
    const [mRes, oRes] = await Promise.all([
      fetch('/api/food/menu'),
      fetch(`/api/food/orders/${encodeURIComponent(pid)}`),
    ]);
    if (mRes.ok) {
      const mData = (await mRes.json()) as { items: FoodItem[] };
      setMenu(mData.items ?? []);
    }
    if (oRes.ok) {
      const oData = (await oRes.json()) as { orders: FoodOrder[] };
      setOrders(oData.orders ?? []);
    }
  }, [pid]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filteredMenu = menu.filter((item) => {
    const catOk = category === 'All' || item.category === category;
    const q = search.trim().toLowerCase();
    const searchOk =
      !q || item.name.toLowerCase().includes(q) || item.cuisine.toLowerCase().includes(q) || item.vendorName.toLowerCase().includes(q);
    return catOk && searchOk;
  });

  const updateCart = (itemId: string, delta: number) => {
    setCart((prev) => {
      const nextQty = (prev[itemId] ?? 0) + delta;
      if (nextQty <= 0) {
        const copy = { ...prev };
        delete copy[itemId];
        return copy;
      }
      return { ...prev, [itemId]: nextQty };
    });
  };

  const cartEntries = Object.entries(cart)
    .map(([id, qty]) => ({ item: menu.find((m) => m.itemId === id), qty }))
    .filter((x): x is { item: FoodItem; qty: number } => Boolean(x.item));

  const cartTotal = cartEntries.reduce((acc, x) => acc + x.item.priceInr * x.qty, 0);

  const handleCheckout = async () => {
    setOrderNotice('');
    setOrderError('');
    if (cartEntries.length === 0) return;

    const journeyId = activeJourney?.journey.journeyId ?? 'JRN-1001';
    const res = await fetch('/api/food/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        passengerId: pid,
        journeyId,
        coachNumber,
        berthNumber: Number(berthNumber),
        deliveryStation,
        items: cartEntries.map((x) => ({ itemId: x.item.itemId, quantity: x.qty })),
      }),
    });
    const data = (await res.json()) as { order?: FoodOrder; error?: string };
    if (!res.ok || !data.order) {
      setOrderError(data.error ?? 'Failed to place order.');
      return;
    }
    setCart({});
    setOrderNotice(`Sandbox order ${data.order.orderId} placed for ${deliveryStation} delivery!`);
    await loadData();
  };

  const handleAdvanceOrder = async (orderId: string) => {
    await fetch(`/api/food/orders/${encodeURIComponent(orderId)}/advance`, { method: 'POST' });
    await loadData();
  };

  return (
    <div className="max-w-[1400px] mx-auto w-full px-4 lg:px-8 py-8 space-y-8">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-orange-600">
            Station-Linked Catering · Sandbox Demonstration Checkout
          </p>
          <h1 className="font-display text-2xl lg:text-3xl font-extrabold text-slate-900 mt-1">
            FOOD ON TRACK
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Browse Veg &amp; Non-Veg meals, choose a delivery station on your verified journey, and track kitchen preparation.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search dishes or vendors..."
              aria-label="Search food items"
              className="pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-xs bg-white w-56"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
            {(['All', 'Veg', 'Non-Veg'] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  category === cat ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>
      </div>

      {orderNotice && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-900 flex items-center gap-2">
          <CheckCircle2 className="w-5 h-5 text-emerald-600" />
          <span>{orderNotice}</span>
        </div>
      )}
      {orderError && (
        <div role="alert" className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800">
          {orderError}
        </div>
      )}

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Menu Grid */}
        <div className="lg:col-span-8 grid sm:grid-cols-2 gap-5">
          {filteredMenu.map((item) => {
            const qty = cart[item.itemId] ?? 0;
            return (
              <div
                key={item.itemId}
                className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm flex flex-col justify-between"
              >
                <div>
                  <div className="h-44 bg-gradient-to-br from-amber-50 to-orange-100 relative overflow-hidden">
                    {item.imageUrl ? (
                      <img
                        src={item.imageUrl}
                        alt={item.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center text-orange-800 p-4 text-center">
                        <Utensils className="w-9 h-9 mb-2 opacity-75" />
                        <span className="font-display font-bold text-sm">{item.name}</span>
                      </div>
                    )}
                  </div>
                  <div className="p-4 space-y-1.5">
                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span className={item.category === 'Veg' ? 'text-emerald-700 font-semibold' : 'text-rose-700 font-semibold'}>
                        {item.category} · {item.cuisine}
                      </span>
                      <span className="font-mono-tabular">{item.prepMinutes} min</span>
                    </div>
                    <h2 className="font-display text-base font-bold text-slate-900">{item.name}</h2>
                    <p className="text-xs text-slate-600 leading-relaxed">{item.description}</p>
                    <p className="text-[11px] text-slate-500 pt-1">Vendor: {item.vendorName}</p>
                  </div>
                </div>

                <div className="px-4 pb-4 pt-2 flex items-center justify-between border-t border-slate-100">
                  <span className="font-mono-tabular text-base font-bold text-slate-900">
                    Rs. {item.priceInr}
                  </span>
                  {qty === 0 ? (
                    <button
                      type="button"
                      onClick={() => updateCart(item.itemId, 1)}
                      className="px-3.5 py-1.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-semibold"
                    >
                      Add to Cart
                    </button>
                  ) : (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => updateCart(item.itemId, -1)}
                        aria-label={`Remove one ${item.name}`}
                        className="p-1.5 rounded-lg border border-slate-300 hover:bg-slate-100"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="font-mono-tabular text-sm font-bold">{qty}</span>
                      <button
                        type="button"
                        onClick={() => updateCart(item.itemId, 1)}
                        aria-label={`Add one ${item.name}`}
                        className="p-1.5 rounded-lg border border-slate-300 hover:bg-slate-100"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Cart & Delivery Details */}
        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-5">
          <h2 className="font-display text-lg font-bold text-slate-900 flex items-center gap-2">
            <ShoppingBag className="w-5 h-5 text-orange-500" /> Delivery &amp; Cart
          </h2>

          <div className="space-y-3 text-xs">
            <div>
              <label htmlFor="f-station" className="block font-semibold text-slate-700 mb-1">
                Delivery Station
              </label>
              <select
                id="f-station"
                value={deliveryStation}
                onChange={(e) => setDeliveryStation(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
              >
                <option value="Bengaluru">Bengaluru</option>
                <option value="Jolarpettai">Jolarpettai</option>
                <option value="Katpadi">Katpadi</option>
                <option value="Chennai">Chennai</option>
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label htmlFor="f-coach" className="block font-semibold text-slate-700 mb-1">
                  Coach
                </label>
                <input
                  id="f-coach"
                  type="text"
                  value={coachNumber}
                  onChange={(e) => setCoachNumber(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-mono-tabular"
                />
              </div>
              <div>
                <label htmlFor="f-berth" className="block font-semibold text-slate-700 mb-1">
                  Berth
                </label>
                <input
                  id="f-berth"
                  type="number"
                  value={berthNumber}
                  onChange={(e) => setBerthNumber(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-mono-tabular"
                />
              </div>
            </div>
          </div>

          <div className="border-t border-slate-100 pt-4 space-y-2">
            {cartEntries.length === 0 ? (
              <p className="text-xs text-slate-500">Your meal cart is empty. Add items from the menu.</p>
            ) : (
              cartEntries.map(({ item, qty }) => (
                <div key={item.itemId} className="flex items-center justify-between text-xs">
                  <span className="text-slate-800">{item.name} × {qty}</span>
                  <span className="font-mono-tabular font-semibold">Rs. {item.priceInr * qty}</span>
                </div>
              ))
            )}
          </div>

          <div className="border-t border-slate-100 pt-4 space-y-3">
            <div className="flex items-center justify-between font-bold text-slate-900">
              <span>Total (Sandbox)</span>
              <span className="font-mono-tabular">Rs. {cartTotal}</span>
            </div>
            <button
              type="button"
              disabled={cartEntries.length === 0}
              onClick={handleCheckout}
              className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-white text-sm font-semibold transition-colors"
            >
              Pay via Sandbox &amp; Place Order
            </button>
          </div>
        </div>
      </div>

      {/* Active Food Orders & 5-Stage Tracker */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
        <h2 className="font-display text-lg font-bold text-slate-900">Order Tracking</h2>
        {orders.length === 0 ? (
          <p className="text-sm text-slate-500">No active orders yet.</p>
        ) : (
          <div className="space-y-4">
            {orders.map((order) => {
              const stageIdx = ORDER_STAGES.indexOf(order.orderStatus);
              return (
                <div key={order.orderId} className="p-4 rounded-2xl border border-slate-200 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-display font-bold text-slate-900 text-sm">
                        {order.orderId} · {order.vendorName} · Station: {order.deliveryStation}
                      </p>
                      <p className="text-xs text-slate-600 font-mono-tabular">
                        Train {order.trainNumber} · Coach {order.coachNumber} Berth {order.berthNumber} · Rs. {order.amountInr} ({order.paymentStatus})
                      </p>
                    </div>
                    {order.orderStatus !== 'Delivered' && (
                      <button
                        type="button"
                        onClick={() => handleAdvanceOrder(order.orderId)}
                        className="px-3 py-1.5 rounded-lg bg-blue-700 text-white text-xs font-semibold hover:bg-blue-800"
                      >
                        Advance Demo Status
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                    {ORDER_STAGES.map((st, idx) => (
                      <div
                        key={st}
                        className={`p-2 rounded-lg text-center text-xs font-medium border ${
                          idx <= stageIdx
                            ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                            : 'bg-slate-50 border-slate-200 text-slate-500'
                        }`}
                      >
                        {st}
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
