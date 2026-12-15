import React, { useState, useEffect } from 'react';
import { X, Search, PhoneCall, Bike, RotateCcw, PackageCheck, Store, Loader2 } from 'lucide-react';
import { apiFetch } from '../api';

const DELIVERY_STEPS = [
  { key: 'Placed', label: 'Order Placed', icon: '🧾' },
  { key: 'Packing', label: 'Packing Items', icon: '📦' },
  { key: 'Out for Delivery', label: 'On the Way', icon: '🛵' },
  { key: 'Delivered', label: 'Delivered', icon: '✅' },
];

const PICKUP_STEPS = [
  { key: 'Placed', label: 'Order Placed', icon: '🧾' },
  { key: 'Packing', label: 'Packing Items', icon: '📦' },
  { key: 'Ready for Pickup', label: 'Ready at Shop', icon: '🏪' },
  { key: 'Delivered', label: 'Picked Up', icon: '✅' },
];

export default function TrackOrderModal({ open, onClose, initialQuery = '', settings = {}, onRepeatOrder, onPayOrder, onOpenInvoice }) {
  const [query, setQuery] = useState(initialQuery);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (initialQuery) setQuery(initialQuery);
  }, [initialQuery]);

  if (!open) return null;

  async function runSearch(qText) {
    if (!qText.trim()) return;
    setLoading(true);
    setError('');
    try {
      const res = await apiFetch(`/orders/track?query=${encodeURIComponent(qText.trim())}`);
      setOrders(res);
      setSearched(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  function handleSearch(e) {
    e.preventDefault();
    runSearch(query);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-slate-900/60 backdrop-blur-xs">
      <div className="bg-white rounded-t-3xl sm:rounded-3xl w-full max-w-xl shadow-2xl overflow-hidden max-h-[92vh] flex flex-col animate-slide-up">
        <div className="px-6 py-4 bg-[#013d35] text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <PackageCheck className="w-5 h-5 text-[#a6e75b]" />
            <div>
              <h2 className="font-extrabold text-base">Live Order Tracker</h2>
              <p className="text-xs text-emerald-100/80">Enter Order ID (YP-xxxxxx) or 10-digit mobile</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-xl hover:bg-white/15 cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-4 overflow-y-auto">
          <form onSubmit={handleSearch} className="flex gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="e.g. YP-123456 or 9876543210"
                className="w-full pl-10 pr-3 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-[#013d35]"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="px-5 py-2.5 rounded-xl bg-[#a6e75b] hover:bg-[#95db45] text-[#013d35] font-black text-sm cursor-pointer disabled:opacity-75 inline-flex items-center gap-1.5"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              {loading ? 'Tracking...' : 'Track'}
            </button>
          </form>

          {error && <p className="text-xs text-rose-600 font-semibold">{error}</p>}

          {searched && orders.length === 0 && (
            <div className="text-center py-10 text-slate-500 text-sm">
              No orders found for "{query}". Check your Order ID or mobile number.
            </div>
          )}

          <div className="space-y-4">
            {orders.map((order) => {
              const isPickup = order.fulfillment_type === 'pickup';
              const steps = isPickup ? PICKUP_STEPS : DELIVERY_STEPS;
              const currentStep = steps.findIndex((s) => s.key === order.status);
              const isPaid = String(order.payment_status || '').startsWith('Paid');
              const canPay = order.total > 0 && !isPaid && order.status !== 'Cancelled';

              return (
                <div key={order.id} className="border border-slate-200 rounded-2xl p-4 space-y-3.5 bg-slate-50">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-black text-slate-900">#{order.order_number}</span>
                      {isPickup && (
                        <span className="px-2 py-0.5 rounded-full bg-[#e9f8d5] text-[#013d35] text-[10px] font-black">
                          🏪 PICKUP
                        </span>
                      )}
                      <span className="text-xs text-slate-500">{order.created_at}</span>
                    </div>
                    <span
                      className={`px-3 py-1 rounded-full text-xs font-extrabold ${
                        order.status === 'Delivered'
                          ? 'bg-emerald-100 text-emerald-700'
                          : order.status === 'Cancelled'
                          ? 'bg-rose-100 text-rose-700'
                          : 'bg-[#013d35] text-[#a6e75b]'
                      }`}
                    >
                      {order.status}
                    </span>
                  </div>

                  {order.status !== 'Cancelled' && (
                    <div className="grid grid-cols-4 gap-1.5 pt-1">
                      {steps.map((step, idx) => {
                        const done = currentStep >= idx;
                        const active = currentStep === idx;
                        return (
                          <div key={step.key} className="text-center">
                            <div className="text-base mb-1">{step.icon}</div>
                            <div
                              className={`h-1.5 rounded-full mb-1.5 transition-all ${
                                done ? 'bg-[#013d35]' : 'bg-slate-200'
                              } ${active ? 'animate-pulse' : ''}`}
                            />
                            <span className={`text-[10px] font-bold block ${done ? 'text-[#013d35]' : 'text-slate-400'}`}>
                              {step.label}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {order.status !== 'Delivered' && order.status !== 'Cancelled' && (
                    <div className="p-3 rounded-xl bg-white border border-emerald-200 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <div className="w-9 h-9 rounded-full bg-[#e9f8d5] text-[#013d35] flex items-center justify-center">
                          {isPickup ? <Store className="w-5 h-5" /> : <Bike className="w-5 h-5" />}
                        </div>
                        <div>
                          <div className="text-xs font-extrabold text-slate-900">
                            {isPickup ? `${settings.store_name || 'Yug Provision'} Counter` : settings.delivery_partner_name || 'Raju Bhai (Yug Express)'}
                          </div>
                          <div className="text-[11px] text-emerald-700 font-semibold">
                            {isPickup ? settings.address : `Assigned for ${order.area} • ${order.delivery_slot}`}
                          </div>
                        </div>
                      </div>
                      <a
                        href={`tel:${isPickup ? settings.phone : settings.delivery_partner_phone || settings.phone || '9876543210'}`}
                        className="px-3 py-1.5 rounded-xl bg-[#013d35] text-[#a6e75b] text-xs font-bold flex items-center gap-1"
                      >
                        <PhoneCall className="w-3.5 h-3.5" /> Call
                      </a>
                    </div>
                  )}

                  <div className="text-xs text-slate-600 space-y-1">
                    <p><b>Customer:</b> {order.customer_name} • {order.address}</p>
                    <p>
                      <b>Payment:</b> {order.payment_method} ({order.payment_status}) • <b>Total:</b>{' '}
                      {order.total > 0 ? `₹${order.total}` : 'Parchhi (Bill pending from store)'}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {canPay && onPayOrder && (
                      <button
                        onClick={() => {
                          onClose();
                          onPayOrder(order);
                        }}
                        className="flex-1 py-2.5 px-4 rounded-full bg-[#a6e75b] hover:bg-[#95db45] text-[#013d35] font-black text-xs cursor-pointer shadow-sm"
                      >
                        💳 Pay ₹{order.total} Now via UPI
                      </button>
                    )}
                    {onOpenInvoice && (
                      <button
                        onClick={() => {
                          onClose();
                          onOpenInvoice(order);
                        }}
                        className="py-2.5 px-4 rounded-full bg-white border border-slate-300 text-slate-800 font-extrabold text-xs cursor-pointer"
                      >
                        🧾 Download Invoice
                      </button>
                    )}
                  </div>

                  {order.items?.length > 0 && (
                    <div className="bg-white rounded-xl p-3 border border-slate-200 text-xs space-y-1.5">
                      {order.items.map((it) => (
                        <div key={it.id} className="flex justify-between">
                          <span>{it.product_name} ({it.unit}) × {it.qty}</span>
                          <span className="font-bold">₹{it.price * it.qty}</span>
                        </div>
                      ))}
                      {onRepeatOrder && (
                        <button
                          onClick={() => {
                            onRepeatOrder(order.items);
                            onClose();
                          }}
                          className="w-full mt-2 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-[#013d35] font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" /> Repeat This Order
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
