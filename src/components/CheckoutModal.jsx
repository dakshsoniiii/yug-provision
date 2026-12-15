import React, { useState, useEffect } from 'react';
import { X, MapPin, Phone, User, Clock, CreditCard, CheckCircle2, Printer, MessageCircle, QrCode, Plus, Store, Bike, Loader2 } from 'lucide-react';
import QRCode from 'qrcode';
import { apiFetch } from '../api';
import InvoiceModal from './InvoiceModal';
import UpiPaymentApps from './UpiPaymentApps';

export default function CheckoutModal({
  open,
  onClose,
  cart,
  areas,
  selectedArea,
  settings,
  appliedCoupon,
  userBundle,
  onOrderSuccess,
  onOpenInvoice,
}) {
  const user = userBundle?.user;
  const savedAddresses = userBundle?.addresses || [];
  const defaultAddr = savedAddresses.find((a) => a.is_default) || savedAddresses[0];

  const [fulfillment, setFulfillment] = useState('delivery'); // 'delivery' | 'pickup'
  const [selectedAddrId, setSelectedAddrId] = useState(defaultAddr?.id || 'new');
  const [form, setForm] = useState({
    customer_name: user?.name || '',
    customer_phone: user?.phone || '',
    area: defaultAddr?.area || selectedArea || areas[0]?.name || 'Main Market & Jawahar Marg',
    address: defaultAddr?.address || '',
    landmark: defaultAddr?.landmark || '',
    delivery_slot: 'Express (15-25 mins)',
    payment_method: 'COD',
    notes: '',
    save_address: true,
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [placedOrder, setPlacedOrder] = useState(null);
  const [qrUrl, setQrUrl] = useState('');
  const [invoiceOpen, setInvoiceOpen] = useState(false);

  useEffect(() => {
    if (!open) {
      setPlacedOrder(null);
      setError('');
      setInvoiceOpen(false);
    }
  }, [open]);

  useEffect(() => {
    if (open && user) {
      const def = savedAddresses.find((a) => a.is_default) || savedAddresses[0];
      setSelectedAddrId(def ? def.id : 'new');
      setForm((prev) => ({
        ...prev,
        customer_name: user.name || prev.customer_name,
        customer_phone: user.phone || prev.customer_phone,
        area: def?.area || selectedArea || prev.area,
        address: def?.address || '',
        landmark: def?.landmark || '',
      }));
    }
  }, [open, user, savedAddresses, selectedArea]);

  useEffect(() => {
    if (placedOrder && placedOrder.payment_method === 'UPI_NOW' && settings.upi_id) {
      const upiUrl = `upi://pay?pa=${encodeURIComponent(settings.upi_id)}&pn=${encodeURIComponent(settings.store_name || 'Yug Provision')}&am=${placedOrder.total}&cu=INR&tn=${encodeURIComponent(placedOrder.order_number)}`;
      QRCode.toDataURL(upiUrl, { width: 180, margin: 1 }).then(setQrUrl).catch(() => {});
    }
  }, [placedOrder, settings]);

  if (!open) return null;

  const isPickup = fulfillment === 'pickup';
  const freeAbove = Number(settings.free_delivery_above || 299);
  const subtotal = cart.reduce((s, i) => s + i.price * i.qty, 0);
  const areaObj = areas.find((a) => a.name === form.area) || areas[0];
  const deliveryFee = isPickup ? 0 : subtotal >= freeAbove ? 0 : Number(areaObj?.fee ?? settings.default_delivery_fee ?? 20);

  let discount = 0;
  if (appliedCoupon && subtotal >= appliedCoupon.min_order) {
    discount =
      appliedCoupon.type === 'percent'
        ? Math.round((subtotal * appliedCoupon.value) / 100)
        : appliedCoupon.value;
    if (appliedCoupon.max_discount > 0) discount = Math.min(discount, appliedCoupon.max_discount);
  }
  const grandTotal = Math.max(0, subtotal - discount + deliveryFee);

  function selectSavedAddress(addr) {
    setSelectedAddrId(addr.id);
    setForm((prev) => ({
      ...prev,
      area: addr.area,
      address: addr.address,
      landmark: addr.landmark || '',
    }));
  }

  async function handlePlaceOrder(e) {
    e.preventDefault();
    setError('');
    if (!/^[6-9]\d{9}$/.test(form.customer_phone.trim())) {
      setError('Please enter a valid 10-digit Indian mobile number.');
      return;
    }
    setSubmitting(true);
    try {
      if (!isPickup && selectedAddrId === 'new' && form.save_address && form.address.trim()) {
        await apiFetch('/auth/addresses', {
          method: 'POST',
          body: {
            label: savedAddresses.length === 0 ? 'Home' : 'Other',
            area: form.area,
            address: form.address,
            landmark: form.landmark,
            is_default: savedAddresses.length === 0,
          },
        }).catch(() => {});
      }

      const order = await apiFetch('/orders', {
        method: 'POST',
        body: {
          ...form,
          fulfillment_type: fulfillment,
          delivery_slot: isPickup && form.delivery_slot === 'Express (15-25 mins)' ? 'Store Pickup (Ready in 10-15 mins)' : form.delivery_slot,
          coupon_code: appliedCoupon?.code || '',
          items: cart.map((c) => ({ product_id: c.id, variant_label: c.unit, qty: c.qty })),
        },
      });
      setPlacedOrder(order);
      onOrderSuccess(order);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  function handleClose() {
    setPlacedOrder(null);
    setError('');
    onClose();
  }

  function getWhatsAppLink(order) {
    const lines = [
      `Namaste *${settings.store_name}*! 🙏`,
      `New ${order.fulfillment_type === 'pickup' ? 'STORE PICKUP' : 'DELIVERY'} Order: *#${order.order_number}*`,
      `Name: ${order.customer_name} (${order.customer_phone})`,
      order.fulfillment_type === 'pickup'
        ? `Pickup From: ${settings.address}`
        : `Address: ${order.address}, ${order.area}, Jobat`,
      `Slot: ${order.delivery_slot} | Payment: ${order.payment_method}`,
      `--- Items ---`,
      ...(order.items || []).map((i) => `• ${i.product_name} (${i.unit}) x ${i.qty} = ₹${i.price * i.qty}`),
      `*Total Payable: ₹${order.total}*`,
    ];
    const waNumber = (settings.whatsapp || '919876543210').replace(/\D/g, '');
    return `https://wa.me/${waNumber}?text=${encodeURIComponent(lines.join('\n'))}`;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-black/60 backdrop-blur-xs">
      <div className="bg-white rounded-t-3xl sm:rounded-3xl w-full max-w-2xl shadow-2xl overflow-hidden max-h-[94vh] flex flex-col animate-slide-up">
        <div className="px-5 py-4 bg-[#013d35] text-white flex items-center justify-between shrink-0">
          <div>
            <h2 className="font-black text-lg">
              {placedOrder ? 'Order Confirmed! 🎉' : 'Fast Checkout — Jobat'}
            </h2>
            <p className="text-xs text-[#a6e75b] font-semibold">
              {placedOrder ? `Order #${placedOrder.order_number}` : `${settings.store_name} • ${user?.name || ''}`}
            </p>
          </div>
          <button onClick={handleClose} className="p-1.5 rounded-xl bg-white/15 hover:bg-white/25 cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        {placedOrder ? (
          <div className="p-5 sm:p-6 overflow-y-auto space-y-5">
            <div className="text-center space-y-2">
              <CheckCircle2 className="w-16 h-16 text-[#1ba672] mx-auto" />
              <h3 className="text-xl font-black text-[#02060c]">
                Dhanyawad, {placedOrder.customer_name}!
              </h3>
              <p className="text-sm text-[#686b78]">
                {placedOrder.fulfillment_type === 'pickup' ? (
                  <>Your <b>Self Store Pickup</b> order <b className="text-[#013d35]">#{placedOrder.order_number}</b> is received! Pick up from {settings.address}.</>
                ) : (
                  <>Order <b className="text-[#013d35]">#{placedOrder.order_number}</b> saved in your Account History. Expected delivery: <b>{placedOrder.delivery_slot}</b>.</>
                )}
              </p>
            </div>

            {placedOrder.payment_method === 'UPI_NOW' && settings.upi_id && (
              <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-3">
                <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    {qrUrl && <img src={qrUrl} alt="UPI QR" className="w-24 h-24 rounded-xl bg-white p-1 border" />}
                    <div>
                      <p className="font-bold text-sm text-[#013d35] flex items-center gap-1.5">
                        <QrCode className="w-4 h-4" /> Scan or Choose UPI App
                      </p>
                      <p className="text-xs text-slate-700 mt-1">
                        UPI ID: <b className="select-all">{settings.upi_id}</b> • Amount: <b>₹{placedOrder.total}</b>
                      </p>
                    </div>
                  </div>
                </div>
                <UpiPaymentApps
                  upiId={settings.upi_id}
                  storeName={settings.store_name}
                  amount={placedOrder.total}
                  orderNumber={placedOrder.order_number}
                  qrDataUrl={qrUrl}
                />
              </div>
            )}

            <div className="border border-[#e8e8ed] rounded-2xl p-4 bg-[#f9f9fb] space-y-2 text-sm">
              <div className="flex justify-between font-bold text-[#02060c] border-b border-[#e8e8ed] pb-2">
                <span>{settings.store_name} — Jobat</span>
                <span>#{placedOrder.order_number}</span>
              </div>
              <p className="text-xs text-[#686b78]">
                <b>{placedOrder.fulfillment_type === 'pickup' ? 'Pickup Location:' : 'Deliver to:'}</b>{' '}
                {placedOrder.address}, {placedOrder.area} ({placedOrder.customer_phone})
              </p>
              <div className="divide-y divide-[#e8e8ed] max-h-40 overflow-y-auto">
                {(placedOrder.items || []).map((item) => (
                  <div key={item.id} className="py-1.5 flex justify-between text-xs">
                    <span>{item.product_name} ({item.unit}) × {item.qty}</span>
                    <span className="font-bold">₹{item.price * item.qty}</span>
                  </div>
                ))}
              </div>
              <div className="border-t border-[#e8e8ed] pt-2 flex justify-between font-black text-base text-[#02060c]">
                <span>Total ({placedOrder.payment_method})</span>
                <span>₹{placedOrder.total}</span>
              </div>
            </div>

            <div className="flex flex-wrap gap-3">
              <a
                href={getWhatsAppLink(placedOrder)}
                target="_blank"
                rel="noreferrer"
                className="flex-1 py-3 px-4 rounded-full bg-[#1ba672] hover:bg-emerald-700 text-white font-bold text-sm flex items-center justify-center gap-2"
              >
                <MessageCircle className="w-4 h-4" /> Send on WhatsApp
              </a>
              <button
                type="button"
                onClick={() => (onOpenInvoice ? onOpenInvoice(placedOrder) : setInvoiceOpen(true))}
                className="py-3 px-4 rounded-full bg-[#013d35] text-[#a6e75b] font-black text-sm flex items-center gap-2 cursor-pointer"
              >
                <Printer className="w-4 h-4" /> Download / Print Invoice
              </button>
              <button
                onClick={handleClose}
                className="w-full py-3 rounded-full bg-[#02060c] text-white font-bold text-sm cursor-pointer"
              >
                Continue Shopping
              </button>
            </div>
            <InvoiceModal
              open={invoiceOpen}
              onClose={() => setInvoiceOpen(false)}
              order={placedOrder}
              settings={settings}
            />
          </div>
        ) : (
          <form onSubmit={handlePlaceOrder} className="p-5 sm:p-6 overflow-y-auto space-y-4">
            {error && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">
                {error}
              </div>
            )}

            {/* Fulfillment Mode Toggle: Doorstep Delivery vs Self Store Pickup */}
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setFulfillment('delivery')}
                className={`p-3 rounded-2xl border text-left transition cursor-pointer flex items-center gap-2.5 ${
                  !isPickup
                    ? 'border-[#013d35] bg-[#e9f8d5] ring-2 ring-[#013d35]/20'
                    : 'border-[#e8e8ed] bg-white'
                }`}
              >
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${!isPickup ? 'bg-[#013d35] text-[#a6e75b]' : 'bg-slate-100 text-slate-600'}`}>
                  <Bike className="w-5 h-5" />
                </div>
                <div>
                  <div className="font-black text-xs text-[#0b221e]">Doorstep Delivery</div>
                  <div className="text-[10px] text-slate-600">15-25 mins at your home</div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setFulfillment('pickup')}
                className={`p-3 rounded-2xl border text-left transition cursor-pointer flex items-center gap-2.5 ${
                  isPickup
                    ? 'border-[#013d35] bg-[#e9f8d5] ring-2 ring-[#013d35]/20'
                    : 'border-[#e8e8ed] bg-white'
                }`}
              >
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${isPickup ? 'bg-[#013d35] text-[#a6e75b]' : 'bg-slate-100 text-slate-600'}`}>
                  <Store className="w-5 h-5" />
                </div>
                <div>
                  <div className="font-black text-xs text-[#0b221e]">Self Store Pickup</div>
                  <div className="text-[10px] text-emerald-700 font-bold">FREE • Ready in 10 mins</div>
                </div>
              </button>
            </div>

            {isPickup && (
              <div className="p-3.5 rounded-2xl bg-[#f4f6f4] border border-[#013d35]/20 flex items-start gap-2.5 text-xs">
                <MapPin className="w-4 h-4 text-[#013d35] shrink-0 mt-0.5" />
                <div>
                  <div className="font-black text-[#0b221e]">Pickup from: {settings.store_name}</div>
                  <div className="text-slate-600">{settings.address} • Timings: {settings.open_hours}</div>
                </div>
              </div>
            )}

            {/* Saved Addresses 1-Tap Picker (Delivery only) */}
            {!isPickup && savedAddresses.length > 0 && (
              <div className="space-y-2">
                <label className="block text-xs font-extrabold text-[#02060c]">Select Saved Address</label>
                <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
                  {savedAddresses.map((ad) => (
                    <button
                      type="button"
                      key={ad.id}
                      onClick={() => selectSavedAddress(ad)}
                      className={`shrink-0 max-w-[230px] p-3 rounded-2xl border text-left cursor-pointer transition ${
                        selectedAddrId === ad.id
                          ? 'border-[#1ba672] bg-emerald-50/50 ring-2 ring-emerald-500/20'
                          : 'border-[#e8e8ed] bg-white'
                      }`}
                    >
                      <div className="font-extrabold text-xs text-[#02060c]">{ad.label}</div>
                      <div className="text-[11px] text-[#686b78] truncate">{ad.address}</div>
                      <div className="text-[10px] text-[#1ba672] font-bold truncate">{ad.area}</div>
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedAddrId('new');
                      setForm((prev) => ({ ...prev, address: '', landmark: '' }));
                    }}
                    className={`shrink-0 px-4 py-3 rounded-2xl border border-dashed text-xs font-bold flex items-center gap-1 cursor-pointer ${
                      selectedAddrId === 'new' ? 'border-[#013d35] bg-[#e9f8d5] text-[#013d35]' : 'border-slate-300 text-[#686b78]'
                    }`}
                  >
                    <Plus className="w-4 h-4" /> New Address
                  </button>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#02060c] mb-1">Full Name *</label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    required
                    value={form.customer_name}
                    onChange={(e) => setForm({ ...form, customer_name: e.target.value })}
                    className="w-full pl-9 pr-3 py-2 text-sm border border-[#e8e8ed] rounded-xl focus:outline-none focus:border-[#013d35]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#02060c] mb-1">Mobile / WhatsApp *</label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    required
                    type="tel"
                    maxLength={10}
                    value={form.customer_phone}
                    onChange={(e) => setForm({ ...form, customer_phone: e.target.value.replace(/\D/g, '') })}
                    className="w-full pl-9 pr-3 py-2 text-sm border border-[#e8e8ed] rounded-xl focus:outline-none focus:border-[#013d35]"
                  />
                </div>
              </div>
            </div>

            {!isPickup && selectedAddrId === 'new' && (
              <>
                <div>
                  <label className="block text-xs font-bold text-[#02060c] mb-1">Jobat Locality / Ward *</label>
                  <div className="relative">
                    <MapPin className="w-4 h-4 text-[#013d35] absolute left-3 top-2.5" />
                    <select
                      value={form.area}
                      onChange={(e) => setForm({ ...form, area: e.target.value })}
                      className="w-full pl-9 pr-3 py-2 text-sm border border-[#e8e8ed] rounded-xl bg-white"
                    >
                      {areas.map((a) => (
                        <option key={a.id} value={a.name}>
                          {a.name} ({a.eta} • {a.fee === 0 ? 'Free' : `₹${a.fee}`})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-[#02060c] mb-1">House / Shop No. &amp; Street *</label>
                    <input
                      required
                      value={form.address}
                      onChange={(e) => setForm({ ...form, address: e.target.value })}
                      placeholder="e.g. Ward 5, Near Shiv Mandir"
                      className="w-full px-3 py-2 text-sm border border-[#e8e8ed] rounded-xl"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#02060c] mb-1">Landmark (Optional)</label>
                    <input
                      value={form.landmark}
                      onChange={(e) => setForm({ ...form, landmark: e.target.value })}
                      placeholder="Near School / Petrol Pump"
                      className="w-full px-3 py-2 text-sm border border-[#e8e8ed] rounded-xl"
                    />
                  </div>
                </div>
              </>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#02060c] mb-1">
                  {isPickup ? 'Pickup Time' : 'Delivery Slot'}
                </label>
                <div className="relative">
                  <Clock className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <select
                    value={form.delivery_slot}
                    onChange={(e) => setForm({ ...form, delivery_slot: e.target.value })}
                    className="w-full pl-9 pr-3 py-2 text-sm border border-[#e8e8ed] rounded-xl bg-white"
                  >
                    {isPickup ? (
                      <>
                        <option>Ready in 10-15 mins</option>
                        <option>Within 1 Hour</option>
                        <option>Evening Pickup (5:00 PM - 8:30 PM)</option>
                      </>
                    ) : (
                      <>
                        <option>Express (15-25 mins)</option>
                        <option>Morning (8:00 AM - 11:00 AM)</option>
                        <option>Afternoon (12:00 PM - 4:00 PM)</option>
                        <option>Evening (5:00 PM - 8:30 PM)</option>
                      </>
                    )}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#02060c] mb-1">Payment Method</label>
                <div className="relative">
                  <CreditCard className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <select
                    value={form.payment_method}
                    onChange={(e) => setForm({ ...form, payment_method: e.target.value })}
                    className="w-full pl-9 pr-3 py-2 text-sm border border-[#e8e8ed] rounded-xl bg-white"
                  >
                    <option value="COD">{isPickup ? 'Pay Cash / UPI at Shop Counter' : 'Cash on Delivery (COD)'}</option>
                    {!isPickup && <option value="UPI_DELIVERY">UPI / QR Scan on Delivery</option>}
                    <option value="UPI_NOW">Pay Now via UPI QR ({settings.upi_id})</option>
                    <option value="KHATA">Monthly Khata (Regular Customers)</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-[#f4f5f7] space-y-1.5 text-sm">
              <div className="flex justify-between text-[#686b78]">
                <span>Subtotal ({cart.reduce((s, i) => s + i.qty, 0)} items)</span>
                <span>₹{subtotal}</span>
              </div>
              {discount > 0 && (
                <div className="flex justify-between text-[#1ba672] font-bold">
                  <span>Coupon ({appliedCoupon.code})</span>
                  <span>-₹{discount}</span>
                </div>
              )}
              <div className="flex justify-between text-[#686b78]">
                <span>{isPickup ? 'Self Store Pickup' : `Delivery (${form.area})`}</span>
                <span className={deliveryFee === 0 ? 'text-[#1ba672] font-extrabold' : ''}>
                  {deliveryFee === 0 ? 'FREE' : `₹${deliveryFee}`}
                </span>
              </div>
              <div className="border-t border-[#e8e8ed] pt-2 flex justify-between font-black text-base text-[#02060c]">
                <span>To Pay</span>
                <span>₹{grandTotal}</span>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3.5 rounded-full bg-[#a6e75b] hover:bg-[#95db45] text-[#013d35] font-black text-base shadow-md cursor-pointer disabled:opacity-75 flex items-center justify-center gap-2 transition-opacity"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  Placing Order...
                </>
              ) : isPickup ? (
                `Confirm Store Pickup • ₹${grandTotal}`
              ) : (
                `Place Delivery Order • ₹${grandTotal}`
              )}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
