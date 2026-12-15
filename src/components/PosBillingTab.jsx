import React, { useState, useMemo } from 'react';
import { Search, Plus, Minus, Trash2, Printer, CheckCircle2, Receipt, Loader2 } from 'lucide-react';
import { apiFetch } from '../api';
import ProductThumb from './ProductThumb';

export default function PosBillingTab({ adminPin, products, onBillCreated }) {
  const [search, setSearch] = useState('');
  const [billItems, setBillItems] = useState([]);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('COD');
  const [saving, setSaving] = useState(false);
  const [lastOrder, setLastOrder] = useState(null);

  const inStockProducts = useMemo(
    () => products.filter((p) => Number(p.stock ?? 0) > 0 && p.is_active !== 0),
    [products]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return inStockProducts;
    return inStockProducts.filter((p) =>
      `${p.name} ${p.name_hi} ${p.brand} ${p.category_slug || ''} ${p.subcategory_slug || ''}`.toLowerCase().includes(q)
    );
  }, [inStockProducts, search]);

  function addItem(prod) {
    const availStock = Number(prod.stock ?? 0);
    if (availStock <= 0) return;
    setBillItems((prev) => {
      const ex = prev.find((i) => i.id === prod.id);
      if (ex) {
        if (ex.qty >= availStock) return prev;
        return prev.map((i) => (i.id === prod.id ? { ...i, qty: i.qty + 1 } : i));
      }
      return [...prev, { ...prod, qty: 1 }];
    });
  }

  function updateQty(id, qty) {
    if (qty <= 0) {
      setBillItems((prev) => prev.filter((i) => i.id !== id));
    } else {
      const liveProd = inStockProducts.find((p) => p.id === id);
      const maxStock = Number(liveProd?.stock ?? 99);
      setBillItems((prev) => prev.map((i) => (i.id === id ? { ...i, qty: Math.min(maxStock, qty) } : i)));
    }
  }

  const grandTotal = billItems.reduce((s, i) => s + i.price * i.qty, 0);

  async function handleCheckoutPos(e) {
    e.preventDefault();
    if (billItems.length === 0) return;
    setSaving(true);
    try {
      const order = await apiFetch('/admin/orders/pos', {
        method: 'POST',
        adminPin,
        body: {
          customer_name: customerName || 'Walk-in Customer',
          customer_phone: customerPhone || '0000000000',
          payment_method: paymentMethod,
          items: billItems.map((b) => ({ id: b.id, qty: b.qty })),
        },
      });
      setLastOrder(order);
      setBillItems([]);
      setCustomerName('');
      setCustomerPhone('');
      onBillCreated(order);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
      {/* Left: Fast Product Picker */}
      <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-4 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="font-black text-slate-900 text-base flex items-center gap-2">
              <Receipt className="w-4 h-4 text-emerald-600" /> Quick Counter / Phone POS
            </h3>
            <p className="text-xs text-slate-500">Showing all in-stock items — tap to add to instant counter bill</p>
          </div>
          <span className="px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-extrabold shrink-0">
            {filtered.length} In Stock
          </span>
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            autoFocus
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search product by English/Hindi name or brand..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-500"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2.5 max-h-[540px] overflow-y-auto pr-1">
          {filtered.length === 0 ? (
            <div className="col-span-full py-10 text-center text-xs text-slate-400">
              No matching in-stock products found.
            </div>
          ) : (
            filtered.map((p) => {
              const inBillQty = billItems.find((b) => b.id === p.id)?.qty || 0;
              const atMax = inBillQty >= Number(p.stock ?? 0);
              return (
                <button
                  key={p.id}
                  onClick={() => addItem(p)}
                  disabled={atMax}
                  className="p-2.5 rounded-xl border border-slate-200 hover:border-emerald-500 hover:bg-emerald-50/40 disabled:opacity-50 text-left transition cursor-pointer flex items-center gap-2.5"
                >
                  <ProductThumb product={p} className="w-14 h-14 rounded-lg shrink-0 border border-slate-100 bg-white" hideBrand />
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="font-bold text-xs text-slate-900 line-clamp-2 leading-tight">{p.name}</div>
                    <div className="text-[10px] text-slate-500 truncate">{p.unit} • Stock: {p.stock}</div>
                    <div className="flex items-center justify-between pt-0.5">
                      <span className="font-black text-sm text-emerald-700">₹{p.price}</span>
                      <span className="px-2 py-0.5 rounded-md bg-emerald-600 text-white text-[10px] font-bold">
                        {inBillQty > 0 ? `+ Add (${inBillQty})` : '+ Add'}
                      </span>
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Right: Current Counter Bill */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col justify-between space-y-4">
        <div className="space-y-3">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
            <h4 className="font-extrabold text-sm text-slate-900">Current Bill ({billItems.reduce((s, i) => s + i.qty, 0)})</h4>
            {billItems.length > 0 && (
              <button onClick={() => setBillItems([])} className="text-xs text-rose-600 font-bold cursor-pointer">
                Clear
              </button>
            )}
          </div>

          {lastOrder && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs flex items-center justify-between">
              <span className="font-bold text-emerald-800 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" /> Bill #{lastOrder.order_number} (₹{lastOrder.total}) saved!
              </span>
              <button
                onClick={() => onBillCreated(lastOrder, true)}
                className="px-2.5 py-1 rounded-lg bg-slate-900 text-white font-bold flex items-center gap-1 cursor-pointer"
              >
                <Printer className="w-3 h-3" /> Print
              </button>
            </div>
          )}

          <div className="divide-y divide-slate-100 max-h-60 overflow-y-auto">
            {billItems.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-400">
                Tap products on the left to build a counter bill
              </div>
            ) : (
              billItems.map((it) => (
                <div key={it.id} className="py-2 flex items-center justify-between gap-2 text-xs">
                  <ProductThumb product={it} className="w-9 h-9 rounded-lg shrink-0 border border-slate-100" hideBrand />
                  <div className="min-w-0 flex-1">
                    <div className="font-bold text-slate-800 truncate">{it.name}</div>
                    <div className="text-[10px] text-slate-400">₹{it.price} × {it.qty} ({it.unit})</div>
                  </div>
                  <div className="flex items-center gap-1">
                    <button onClick={() => updateQty(it.id, it.qty - 1)} className="p-1 rounded bg-slate-100 cursor-pointer">
                      {it.qty === 1 ? <Trash2 className="w-3 h-3 text-rose-500" /> : <Minus className="w-3 h-3" />}
                    </button>
                    <span className="w-5 text-center font-bold">{it.qty}</span>
                    <button
                      onClick={() => updateQty(it.id, it.qty + 1)}
                      disabled={it.qty >= Number(it.stock ?? 99)}
                      className="p-1 rounded bg-slate-100 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                  </div>
                  <div className="font-black w-14 text-right">₹{it.price * it.qty}</div>
                </div>
              ))
            )}
          </div>
        </div>

        <form onSubmit={handleCheckoutPos} className="space-y-2.5 border-t border-slate-100 pt-3">
          <div className="grid grid-cols-2 gap-2 text-xs">
            <input
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="Customer Name"
              className="px-2.5 py-2 border border-slate-200 rounded-xl"
            />
            <input
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value.replace(/\D/g, ''))}
              maxLength={10}
              placeholder="Phone (Optional)"
              className="px-2.5 py-2 border border-slate-200 rounded-xl"
            />
          </div>
          <select
            value={paymentMethod}
            onChange={(e) => setPaymentMethod(e.target.value)}
            className="w-full px-3 py-2 text-xs font-bold border border-slate-200 rounded-xl bg-white"
          >
            <option value="COD">Cash Paid at Counter</option>
            <option value="UPI_NOW">UPI / QR Paid</option>
            <option value="KHATA">Add to Monthly Khata</option>
          </select>

          <button
            type="submit"
            disabled={billItems.length === 0 || saving}
            className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-sm shadow-lg cursor-pointer disabled:opacity-40 flex items-center justify-center gap-2"
          >
            {saving && <Loader2 className="w-4 h-4 animate-spin" />}
            {saving ? 'Generating Bill...' : `Complete Bill • ₹${grandTotal}`}
          </button>
        </form>
      </div>
    </div>
  );
}
