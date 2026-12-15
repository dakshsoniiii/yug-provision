import React, { useState, useEffect } from 'react';
import { X, FileText, Upload, CheckCircle2, MessageCircle, Bike, Store, Loader2 } from 'lucide-react';
import { apiFetch, uploadFiles } from '../api';

export default function ParchhiModal({ open, onClose, areas, selectedArea, settings, userBundle, onOrderCreated }) {
  const user = userBundle?.user;
  const defAddr = userBundle?.addresses?.find((a) => a.is_default) || userBundle?.addresses?.[0];
  const [fulfillment, setFulfillment] = useState('delivery');
  const [form, setForm] = useState({
    customer_name: user?.name || '',
    customer_phone: user?.phone || '',
    area: defAddr?.area || selectedArea || areas[0]?.name || 'Main Market & Jawahar Marg',
    address: defAddr?.address || '',
    parchhi_text: '',
    parchhi_image: '',
    delivery_slot: 'Express (20-30 mins)',
  });

  useEffect(() => {
    if (open && user) {
      const def = userBundle?.addresses?.find((a) => a.is_default) || userBundle?.addresses?.[0];
      setForm((prev) => ({
        ...prev,
        customer_name: user.name || prev.customer_name,
        customer_phone: user.phone || prev.customer_phone,
        area: def?.area || selectedArea || prev.area,
        address: def?.address || prev.address,
      }));
    }
  }, [open, user, userBundle, selectedArea]);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [doneOrder, setDoneOrder] = useState(null);

  useEffect(() => {
    if (!open) {
      setDoneOrder(null);
      setError('');
    }
  }, [open]);

  if (!open) return null;

  async function handlePhotoUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const res = await uploadFiles([file]);
      setForm((prev) => ({ ...prev, parchhi_image: res.files[0].url }));
    } catch (err) {
      setError(err.message);
    } finally {
      setUploading(false);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    if (!form.parchhi_text.trim() && !form.parchhi_image) {
      setError('Please write your kirana list OR upload a photo of your parchhi.');
      return;
    }
    setSubmitting(true);
    try {
      const order = await apiFetch('/orders', {
        method: 'POST',
        body: {
          ...form,
          fulfillment_type: fulfillment,
          order_type: 'parchhi',
          payment_method: 'COD',
        },
      });
      setDoneOrder(order);
      onOrderCreated(order);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  function closeAndReset() {
    setDoneOrder(null);
    setError('');
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
      <div className="bg-white rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden my-auto">
        <div className="px-6 py-4 bg-amber-600 text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <FileText className="w-5 h-5" />
            <div>
              <h2 className="font-bold text-base">Send Kirana Parchhi / List Order</h2>
              <p className="text-xs text-amber-100">Type items or upload handwritten list photo</p>
            </div>
          </div>
          <button onClick={closeAndReset} className="p-1.5 rounded-lg hover:bg-white/15 cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        {doneOrder ? (
          <div className="p-6 text-center space-y-4">
            <CheckCircle2 className="w-14 h-14 text-emerald-600 mx-auto" />
            <h3 className="font-bold text-lg text-slate-900">Parchhi Sent! #{doneOrder.order_number}</h3>
            <p className="text-sm text-slate-600">
              Yug Provision team will pack your list, confirm the exact bill amount on call/WhatsApp, and deliver to <b>{doneOrder.area}</b>.
            </p>
            <div className="flex gap-3">
              <a
                href={`https://wa.me/${(settings.whatsapp || '919876543210').replace(/\D/g, '')}?text=${encodeURIComponent(
                  `Namaste Yug Provision! I sent Parchhi Order #${doneOrder.order_number}.\nName: ${doneOrder.customer_name}\nList:\n${doneOrder.parchhi_text || 'Photo uploaded'}`
                )}`}
                target="_blank"
                rel="noreferrer"
                className="flex-1 py-2.5 rounded-xl bg-green-600 text-white font-bold text-sm flex items-center justify-center gap-2"
              >
                <MessageCircle className="w-4 h-4" /> Ping on WhatsApp
              </a>
              <button
                onClick={closeAndReset}
                className="px-5 py-2.5 rounded-xl bg-slate-900 text-white font-bold text-sm cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-6 space-y-4">
            {error && <div className="p-3 rounded-xl bg-rose-50 text-rose-700 text-xs font-semibold">{error}</div>}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                required
                placeholder="Your Name *"
                value={form.customer_name}
                onChange={(e) => setForm({ ...form, customer_name: e.target.value })}
                className="px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-amber-500"
              />
              <input
                required
                type="tel"
                maxLength={10}
                placeholder="Mobile Number *"
                value={form.customer_phone}
                onChange={(e) => setForm({ ...form, customer_phone: e.target.value.replace(/\D/g, '') })}
                className="px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-amber-500"
              />
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <button
                type="button"
                onClick={() => setFulfillment('delivery')}
                className={`p-2.5 rounded-xl border font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                  fulfillment === 'delivery' ? 'border-[#013d35] bg-[#e9f8d5] text-[#013d35]' : 'border-slate-200 text-slate-600'
                }`}
              >
                <Bike className="w-4 h-4" /> Home Delivery
              </button>
              <button
                type="button"
                onClick={() => setFulfillment('pickup')}
                className={`p-2.5 rounded-xl border font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                  fulfillment === 'pickup' ? 'border-[#013d35] bg-[#e9f8d5] text-[#013d35]' : 'border-slate-200 text-slate-600'
                }`}
              >
                <Store className="w-4 h-4" /> Store Pickup (Free)
              </button>
            </div>

            {fulfillment === 'delivery' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <select
                  value={form.area}
                  onChange={(e) => setForm({ ...form, area: e.target.value })}
                  className="px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white focus:outline-none focus:border-amber-500"
                >
                  {areas.map((a) => (
                    <option key={a.id} value={a.name}>{a.name}</option>
                  ))}
                </select>
                <input
                  required
                  placeholder="House / Street Address *"
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  className="px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-amber-500"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Write Kirana List (Hindi / English)
              </label>
              <textarea
                rows={4}
                value={form.parchhi_text}
                onChange={(e) => setForm({ ...form, parchhi_text: e.target.value })}
                placeholder={`Example:\n1. Aashirvaad Atta 10kg - 1\n2. Fortune Oil 1L - 2\n3. Cheeni 2kg\n4. Surf Excel 1kg`}
                className="w-full p-3 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-amber-500"
              />
            </div>

            <div>
              <label className="flex items-center justify-center gap-2 p-3 border-2 border-dashed border-amber-300 rounded-xl bg-amber-50/50 hover:bg-amber-50 cursor-pointer text-sm font-semibold text-amber-800">
                {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                {uploading ? 'Uploading photo...' : form.parchhi_image ? '✓ Parchhi Photo Uploaded (Change)' : 'Or Upload Handwritten Parchhi Photo'}
                <input type="file" accept="image/*" className="hidden" onChange={handlePhotoUpload} />
              </label>
              {form.parchhi_image && (
                <img src={form.parchhi_image} alt="Parchhi" className="mt-2 h-24 rounded-lg border object-cover" />
              )}
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-sm shadow-md cursor-pointer disabled:opacity-75 flex items-center justify-center gap-2"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Sending Parchhi...
                </>
              ) : (
                'Send Kirana List to Yug Provision'
              )}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
