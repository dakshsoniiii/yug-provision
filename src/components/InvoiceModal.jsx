import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X, Printer, Download, Share2, Loader2, CheckCircle2 } from 'lucide-react';
import BrandLogo from './BrandLogo';
import { buildStandaloneInvoiceHtml, downloadInvoicePng, fetchLogoDataUrl, shareInvoicePngDataUrl } from '../utils/invoiceHtml';

export default function InvoiceModal({ open, onClose, order, settings }) {
  const [downloading, setDownloading] = useState(false);
  const [pngPreview, setPngPreview] = useState(null);
  const [sharing, setSharing] = useState(false);

  useEffect(() => {
    if (!open) setPngPreview(null);
  }, [open]);

  if (!open || !order) return null;

  const isPickup = order.fulfillment_type === 'pickup';
  const items = order.items || [];
  const totalMrpSavings = items.reduce(
    (s, it) => s + Math.max(0, (Number(it.mrp) || Number(it.price)) - Number(it.price)) * Number(it.qty),
    0
  );
  const totalSavings = totalMrpSavings + (Number(order.discount) || 0);

  async function handleDownloadPng() {
    setDownloading(true);
    try {
      const result = await downloadInvoicePng(order, settings);
      if (result?.dataUrl) {
        setPngPreview(result);
      }
    } finally {
      setDownloading(false);
    }
  }

  async function handleShareAgain() {
    if (!pngPreview?.dataUrl) return;
    setSharing(true);
    try {
      await shareInvoicePngDataUrl(pngPreview.dataUrl, order, settings);
    } catch (_) {
    } finally {
      setSharing(false);
    }
  }

  async function handlePrintPdf() {
    const logoData = await fetchLogoDataUrl();
    const html = buildStandaloneInvoiceHtml(order, settings, logoData);
    const win = window.open('', '_blank', 'width=860,height=900');
    if (win) {
      win.document.open();
      win.document.write(html);
      win.document.close();
      win.onload = () => {
        win.focus();
        win.print();
      };
    } else {
      window.print();
    }
  }

  return createPortal(
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center sm:p-4 bg-black/70 backdrop-blur-xs"
    >
      <div className="bg-white rounded-t-3xl sm:rounded-3xl w-full max-w-3xl shadow-2xl overflow-hidden max-h-[94vh] flex flex-col animate-slide-up">
        {/* Top Action Bar */}
        <div className="px-5 py-3.5 bg-slate-900 text-white flex flex-wrap items-center justify-between gap-2 shrink-0 no-print">
          <div className="font-black text-sm">Invoice Preview • #{order.order_number}</div>
          <div className="flex items-center gap-2">
            <button
              onClick={handleDownloadPng}
              disabled={downloading}
              className="px-3.5 py-1.5 rounded-full bg-[#a6e75b] hover:bg-[#95db45] text-[#013d35] text-xs font-black flex items-center gap-1.5 cursor-pointer disabled:opacity-75"
            >
              {downloading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
              {downloading ? 'Preparing Bill...' : 'Save / Download Bill (PNG)'}
            </button>
            <button
              onClick={handlePrintPdf}
              className="px-3.5 py-1.5 rounded-full bg-white text-slate-900 text-xs font-black flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" /> Print / Save PDF
            </button>
            <button onClick={onClose} className="p-1.5 rounded-full bg-white/15 hover:bg-white/25 cursor-pointer" aria-label="Close Invoice">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Branded Invoice Sheet */}
        <div className="overflow-y-auto p-4 sm:p-6 bg-[#f4f6f4] space-y-4">
          {pngPreview && (
            <div className="p-4 rounded-2xl bg-[#e9f8d5] border-2 border-[#013d35] space-y-3 no-print">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-black text-[#013d35]">
                  <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                  <span>
                    Bill PNG Ready! iPhone me niche image par <b>Long Press → Save to Photos</b> karein, ya <b>Save / Share</b> dabayein:
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  {typeof navigator !== 'undefined' && navigator.share && (
                    <button
                      type="button"
                      disabled={sharing}
                      onClick={handleShareAgain}
                      className="px-3 py-1.5 rounded-full bg-[#013d35] text-[#a6e75b] text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      {sharing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Share2 className="w-3.5 h-3.5" />}
                      Save to Photos / Files
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setPngPreview(null)}
                    className="px-2.5 py-1 rounded-full bg-white text-slate-700 text-xs font-bold cursor-pointer"
                  >
                    Hide
                  </button>
                </div>
              </div>
              <img
                src={pngPreview.dataUrl}
                alt={`Invoice ${order.order_number}`}
                className="w-full max-h-72 object-contain rounded-xl border border-[#013d35]/20 bg-white shadow-sm"
              />
            </div>
          )}
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
            <div className="bg-[#013d35] text-white p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1.5">
                <BrandLogo variant="dark" size="md" />
                <div className="text-xs text-emerald-100/85 leading-relaxed">
                  {settings.address}
                  <br />
                  Phone: {settings.phone} • UPI: {settings.upi_id}
                </div>
              </div>
              <div className="text-left sm:text-right">
                <span className="inline-block px-3 py-1 rounded-full bg-[#a6e75b] text-[#013d35] text-[11px] font-black tracking-wide">
                  RETAIL INVOICE
                </span>
                <div className="text-xl font-black mt-1.5">#{order.order_number}</div>
                <div className="text-xs text-[#a6e75b]">{order.created_at}</div>
              </div>
            </div>

            <div className="p-5 sm:p-6 space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-3.5 rounded-xl bg-[#f8faf9] border border-[#e5eae7] space-y-1">
                  <div className="text-[10px] font-black uppercase tracking-wider text-[#013d35]">Billed To</div>
                  <div className="font-black text-sm text-slate-900">{order.customer_name}</div>
                  <div>Mobile: +91 {order.customer_phone}</div>
                  {isPickup ? (
                    <div className="font-bold text-emerald-700">🏪 Self Store Pickup (Jobat Counter)</div>
                  ) : (
                    <div>
                      {order.address}{order.landmark ? ` (${order.landmark})` : ''}, {order.area}
                    </div>
                  )}
                </div>

                <div className="p-3.5 rounded-xl bg-[#f8faf9] border border-[#e5eae7] space-y-1">
                  <div className="text-[10px] font-black uppercase tracking-wider text-[#013d35]">Order &amp; Payment</div>
                  <div><b>Fulfillment:</b> {isPickup ? 'Self Store Pickup' : 'Doorstep Delivery'}</div>
                  <div><b>Slot:</b> {order.delivery_slot}</div>
                  <div><b>Payment:</b> {order.payment_method} ({order.payment_status})</div>
                  <div><b>Status:</b> {order.status}</div>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="bg-[#013d35] text-[#a6e75b]">
                      <th className="p-2.5 rounded-l-lg text-left">#</th>
                      <th className="p-2.5 text-left">Item Name</th>
                      <th className="p-2.5 text-left">Weight / Unit</th>
                      <th className="p-2.5 text-center">Qty</th>
                      <th className="p-2.5 text-right">Rate</th>
                      <th className="p-2.5 rounded-r-lg text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {order.order_type === 'parchhi' && items.length === 0 ? (
                      <tr>
                        <td className="p-2.5 text-slate-400">1</td>
                        <td className="p-2.5">
                          <div className="font-bold text-slate-900">Kirana Parchhi List</div>
                          <pre className="whitespace-pre-wrap font-sans text-[11px] text-slate-600 mt-0.5">
                            {order.parchhi_text || 'Handwritten Parchhi Items'}
                          </pre>
                        </td>
                        <td className="p-2.5">As per list</td>
                        <td className="p-2.5 text-center font-bold">1</td>
                        <td className="p-2.5 text-right">₹{Number(order.total || 0).toFixed(2)}</td>
                        <td className="p-2.5 text-right font-black">₹{Number(order.total || 0).toFixed(2)}</td>
                      </tr>
                    ) : (
                      items.map((it, idx) => {
                        const mrp = Number(it.mrp) || Number(it.price);
                        const price = Number(it.price);
                        const qty = Number(it.qty) || 1;
                        return (
                          <tr key={it.id || idx}>
                            <td className="p-2.5 text-slate-400">{idx + 1}</td>
                            <td className="p-2.5 font-bold text-slate-900">{it.product_name}</td>
                            <td className="p-2.5 font-bold text-[#013d35]">{it.unit || '-'}</td>
                            <td className="p-2.5 text-center font-black">{qty}</td>
                            <td className="p-2.5 text-right">
                              ₹{price.toFixed(2)}
                              {mrp > price && <div className="text-[10px] text-slate-400 line-through">₹{mrp.toFixed(2)}</div>}
                            </td>
                            <td className="p-2.5 text-right font-black text-slate-900">₹{(price * qty).toFixed(2)}</td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              <div className="flex flex-wrap items-end justify-between gap-4 pt-2">
                {totalSavings > 0 ? (
                  <div className="px-4 py-2.5 rounded-xl bg-[#e9f8d5] text-[#013d35] text-xs font-extrabold">
                    🎉 Total Savings: ₹{totalSavings.toFixed(2)}
                  </div>
                ) : (
                  <div />
                )}

                <div className="w-full sm:w-72 p-4 rounded-xl bg-[#f8faf9] border border-[#e5eae7] space-y-1.5 text-xs">
                  {order.subtotal > 0 && (
                    <div className="flex justify-between text-slate-600">
                      <span>Subtotal</span>
                      <span>₹{Number(order.subtotal).toFixed(2)}</span>
                    </div>
                  )}
                  {order.discount > 0 && (
                    <div className="flex justify-between text-emerald-700 font-bold">
                      <span>Coupon ({order.coupon_code})</span>
                      <span>-₹{Number(order.discount).toFixed(2)}</span>
                    </div>
                  )}
                  {order.order_type !== 'parchhi' && (
                    <div className="flex justify-between text-slate-600">
                      <span>{isPickup ? 'Store Pickup' : 'Delivery Charge'}</span>
                      <span>{Number(order.delivery_fee) === 0 ? 'FREE' : `₹${Number(order.delivery_fee).toFixed(2)}`}</span>
                    </div>
                  )}
                  <div className="border-t-2 border-[#013d35] pt-2 flex justify-between text-base font-black text-[#013d35]">
                    <span>Grand Total</span>
                    <span>₹{Number(order.total || 0).toFixed(2)}</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-[#f8faf5] border-t border-slate-200 px-5 py-3 text-center text-[11px] text-slate-600">
              Dhanyawad! Thank you for shopping with <b>{settings.store_name}</b>, Jobat 🙏
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
