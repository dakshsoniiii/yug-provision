import React, { useState } from 'react';
import { X, Plus, Minus, Trash2, Tag, Truck, Sparkles, ArrowRight, ShoppingBag, Loader2 } from 'lucide-react';
import ProductThumb from './ProductThumb';
import { apiFetch } from '../api';

export default function CartDrawer({
  open,
  onClose,
  cart,
  onUpdateQty,
  onClearCart,
  settings,
  coupons,
  appliedCoupon,
  setAppliedCoupon,
  onProceedCheckout,
}) {
  const [couponInput, setCouponInput] = useState('');
  const [couponError, setCouponError] = useState('');
  const [applying, setApplying] = useState(false);

  if (!open) return null;

  const freeAbove = Number(settings.free_delivery_above || 299);
  const hasOutOfStock = cart.some((item) => Number(item.stock ?? 1) <= 0);
  const subtotal = cart.reduce((sum, item) => sum + item.price * item.qty, 0);
  const mrpTotal = cart.reduce((sum, item) => sum + (item.mrp || item.price) * item.qty, 0);
  const itemSavings = Math.max(0, mrpTotal - subtotal);

  let couponDiscount = 0;
  if (appliedCoupon && subtotal >= appliedCoupon.min_order) {
    couponDiscount =
      appliedCoupon.type === 'percent'
        ? Math.round((subtotal * appliedCoupon.value) / 100)
        : appliedCoupon.value;
    if (appliedCoupon.max_discount > 0) {
      couponDiscount = Math.min(couponDiscount, appliedCoupon.max_discount);
    }
  }

  const remainingForFree = Math.max(0, freeAbove - subtotal);
  const progressPct = Math.min(100, Math.round((subtotal / freeAbove) * 100));

  async function handleApplyCoupon(codeToTry) {
    const code = (codeToTry || couponInput).trim();
    if (!code) return;
    setApplying(true);
    setCouponError('');
    try {
      const res = await apiFetch('/coupons/validate', {
        method: 'POST',
        body: { code, subtotal },
      });
      setAppliedCoupon(res.coupon);
      setCouponInput(res.coupon.code);
    } catch (err) {
      setCouponError(err.message);
      setAppliedCoupon(null);
    } finally {
      setApplying(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/50 backdrop-blur-xs">
      <div className="fixed inset-0" onClick={onClose} />
      <div className="relative z-10 w-full max-w-md bg-white h-full flex flex-col shadow-2xl">
        {/* Header */}
        <div className="px-5 pb-4 safe-pt-drawer border-b border-[#e8e8ed] flex items-center justify-between bg-white text-[#02060c]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-orange-50 text-[#ff5200] flex items-center justify-center">
              <ShoppingBag className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-black text-base leading-tight">Your Cart</h2>
              <p className="text-xs text-[#1ba672] font-bold">⚡ {cart.reduce((s, i) => s + i.qty, 0)} items • {settings.delivery_promise}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {cart.length > 0 && (
              <button
                onClick={onClearCart}
                className="text-xs px-2.5 py-1 rounded-lg bg-[#f4f5f7] hover:bg-slate-200 font-bold text-[#686b78] cursor-pointer"
              >
                Clear
              </button>
            )}
            <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-[#f4f5f7] cursor-pointer">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Free Delivery Progress */}
        {cart.length > 0 && (
          <div className="px-5 py-3 bg-emerald-50 border-b border-emerald-100">
            <div className="flex items-center gap-2 text-xs font-semibold text-emerald-800 mb-1.5">
              <Truck className="w-4 h-4 text-emerald-600 shrink-0" />
              {remainingForFree > 0 ? (
                <span>Add ₹{remainingForFree} more for <b>FREE Delivery</b> in Jobat!</span>
              ) : (
                <span className="text-emerald-700">🎉 Yay! You unlocked <b>FREE Doorstep Delivery</b>!</span>
              )}
            </div>
            <div className="h-1.5 w-full bg-emerald-200 rounded-full overflow-hidden">
              <div
                className="h-full bg-emerald-600 rounded-full transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        )}

        {/* Cart Items */}
        <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3">
          {cart.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12 px-6">
              <div className="w-20 h-20 rounded-full bg-emerald-50 flex items-center justify-center text-4xl mb-4">
                🛒
              </div>
              <h3 className="font-bold text-slate-800 text-lg">Your basket is empty</h3>
              <p className="text-sm text-slate-500 mt-1">
                Add Atta, Dal, Oil, Tea, Snacks or daily essentials from Yug Provision Jobat.
              </p>
              <button
                onClick={onClose}
                className="mt-5 px-5 py-2.5 rounded-xl bg-emerald-600 text-white font-semibold text-sm hover:bg-emerald-700 cursor-pointer"
              >
                Start Shopping
              </button>
            </div>
          ) : (
            cart.map((item) => {
              const key = item.cartKey || `${item.id}:${item.unit}`;
              return (
              <div
                key={key}
                className="flex items-center gap-3 p-2.5 rounded-xl border border-slate-100 bg-white shadow-2xs"
              >
                <ProductThumb product={item} className="w-16 h-16 rounded-lg shrink-0" />
                <div className="flex-1 min-w-0">
                  <h4 className="font-semibold text-sm text-slate-800 truncate">{item.name}</h4>
                  <div className="flex items-center gap-1.5">
                    <p className="text-xs font-bold text-[#013d35]">{item.unit}</p>
                    {Number(item.stock ?? 1) <= 0 && (
                      <span className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 text-[10px] font-black">Out of Stock</span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 mt-1">
                    <span className="font-bold text-sm text-slate-900">₹{item.price * item.qty}</span>
                    {item.mrp > item.price && (
                      <span className="text-xs text-slate-400 line-through">₹{item.mrp * item.qty}</span>
                    )}
                  </div>
                </div>
                <div className="flex flex-col items-end gap-1.5">
                  <div className="flex items-center bg-[#013d35] text-[#a6e75b] rounded-lg overflow-hidden shadow-xs">
                    <button
                      onClick={() => onUpdateQty(key, item.qty - 1)}
                      className="p-1.5 hover:bg-emerald-900 cursor-pointer"
                      aria-label="Decrease"
                    >
                      {item.qty === 1 ? <Trash2 className="w-3.5 h-3.5" /> : <Minus className="w-3.5 h-3.5" />}
                    </button>
                    <span className="px-2.5 text-xs font-black text-white">{item.qty}</span>
                    <button
                      onClick={() => onUpdateQty(key, item.qty + 1)}
                      disabled={Number(item.stock ?? 1) <= 0 || item.qty >= Number(item.stock ?? 99)}
                      className="p-1.5 hover:bg-emerald-900 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                      aria-label="Increase"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
            })
          )}
        </div>

        {/* Coupons & Summary */}
        {cart.length > 0 && (
          <div className="border-t border-slate-200 bg-slate-50 px-4 pt-4 safe-pb-drawer space-y-3">
            {/* Coupon Box */}
            <div className="bg-white rounded-xl p-3 border border-slate-200">
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Tag className="w-4 h-4 text-emerald-600 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                    placeholder="Coupon code (e.g. JOBAT50)"
                    className="w-full pl-9 pr-3 py-1.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-500 uppercase"
                  />
                </div>
                <button
                  onClick={() => handleApplyCoupon()}
                  disabled={applying}
                  className="px-3.5 py-1.5 bg-slate-900 text-white text-xs font-bold rounded-lg hover:bg-slate-800 cursor-pointer disabled:opacity-70 flex items-center justify-center gap-1.5 min-w-[68px]"
                >
                  {applying ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : 'Apply'}
                </button>
              </div>
              {couponError && <p className="text-xs text-rose-600 mt-1.5">{couponError}</p>}
              {appliedCoupon && (
                <div className="flex items-center justify-between text-xs text-emerald-700 font-semibold mt-1.5">
                  <span>✓ {appliedCoupon.code} applied (-₹{couponDiscount})</span>
                  <button onClick={() => setAppliedCoupon(null)} className="underline text-slate-500 cursor-pointer">
                    Remove
                  </button>
                </div>
              )}
              {coupons?.length > 0 && !appliedCoupon && (
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {coupons.map((cp) => (
                    <button
                      key={cp.code}
                      onClick={() => {
                        setCouponInput(cp.code);
                        handleApplyCoupon(cp.code);
                      }}
                      className="text-[11px] px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 font-semibold cursor-pointer"
                      title={cp.description}
                    >
                      {cp.code}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Bill Breakdown */}
            <div className="space-y-1 text-sm">
              <div className="flex justify-between text-slate-600">
                <span>Items Total</span>
                <span>₹{subtotal}</span>
              </div>
              {couponDiscount > 0 && (
                <div className="flex justify-between text-emerald-700 font-medium">
                  <span>Coupon Discount</span>
                  <span>-₹{couponDiscount}</span>
                </div>
              )}
              <div className="flex justify-between text-slate-600">
                <span>Delivery Charge</span>
                <span className={remainingForFree === 0 ? 'text-emerald-700 font-bold' : ''}>
                  {remainingForFree === 0 ? 'FREE' : 'Calculated at checkout'}
                </span>
              </div>
              {(itemSavings + couponDiscount) > 0 && (
                <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700 bg-emerald-100/70 px-2.5 py-1.5 rounded-lg">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Total Savings on this order: ₹{itemSavings + couponDiscount}</span>
                </div>
              )}
            </div>

            {hasOutOfStock && (
              <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold">
                One or more items in your cart are currently Out of Stock. Remove them to proceed with checkout.
              </div>
            )}

            <button
              onClick={onProceedCheckout}
              disabled={hasOutOfStock}
              className="w-full py-3.5 px-4 rounded-full bg-[#a6e75b] hover:bg-[#95db45] disabled:bg-slate-200 disabled:text-slate-400 disabled:cursor-not-allowed text-[#013d35] font-black text-sm flex items-center justify-between shadow-md cursor-pointer transition"
            >
              <span>{hasOutOfStock ? 'Remove Out-of-Stock Items' : `Proceed to Checkout • ₹${Math.max(0, subtotal - couponDiscount)}`}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
