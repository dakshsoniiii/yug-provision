import React, { useState, useEffect } from 'react';
import { X, QrCode, CheckCircle2, Copy, Check, Loader2 } from 'lucide-react';
import QRCode from 'qrcode';
import { apiFetch } from '../api';
import UpiPaymentApps, { buildUpiQuery } from './UpiPaymentApps';

export default function PayOrderModal({ open, onClose, order, settings, onPaymentSuccess }) {
  const [qrUrl, setQrUrl] = useState('');
  const [utr, setUtr] = useState('');
  const [copied, setCopied] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [err, setErr] = useState('');

  const upiId = settings.upi_id || 'yugprovision@upi';
  const upiLink = order
    ? `upi://pay?${buildUpiQuery({ upiId, storeName: settings.store_name || 'Yug Provision', amount: order.total, orderNumber: order.order_number })}`
    : '';

  useEffect(() => {
    if (open && upiLink) {
      QRCode.toDataURL(upiLink, { width: 220, margin: 1 })
        .then(setQrUrl)
        .catch(() => setQrUrl(''));
    }
  }, [open, upiLink]);

  if (!open || !order) return null;

  async function handleConfirmPaid(e) {
    e.preventDefault();
    setSubmitting(true);
    setErr('');
    try {
      const updated = await apiFetch(`/orders/${order.id}/pay`, {
        method: 'POST',
        body: { payment_method: 'UPI_NOW', payment_ref: utr || 'UPI_PAID' },
      });
      onPaymentSuccess(updated);
      onClose();
    } catch (error) {
      setErr(error.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center sm:p-4 bg-black/60 backdrop-blur-xs"
    >
      <div className="bg-white rounded-t-3xl sm:rounded-3xl w-full max-w-md shadow-2xl overflow-hidden animate-slide-up max-h-[92vh] flex flex-col">
        <div className="px-5 py-4 bg-[#013d35] text-white flex items-center justify-between">
          <div className="flex items-center gap-2">
            <QrCode className="w-5 h-5 text-[#a6e75b]" />
            <div>
              <h2 className="font-black text-base">Pay Order Bill</h2>
              <p className="text-xs text-[#a6e75b]">#{order.order_number} • ₹{order.total}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-xl bg-white/15 hover:bg-white/25 cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleConfirmPaid} className="p-5 sm:p-6 overflow-y-auto space-y-4 text-center">
          {err && <div className="p-2.5 rounded-xl bg-rose-50 text-rose-700 text-xs font-bold">{err}</div>}

          <div className="p-4 rounded-2xl bg-[#f7f8f7] border border-[#eaedeb] space-y-2">
            <div className="text-xs font-bold text-slate-500">Scan with GPay, PhonePe, Paytm or BHIM</div>
            {qrUrl && (
              <img src={qrUrl} alt="UPI QR Code" className="w-44 h-44 mx-auto rounded-xl border border-[#eaedeb] bg-white p-1.5" />
            )}
            <div className="text-2xl font-black text-[#0b221e]">₹{order.total}</div>
            <div className="flex items-center justify-center gap-2 text-xs">
              <span className="font-bold text-slate-700 select-all">{upiId}</span>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(upiId);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1800);
                }}
                className="px-2 py-0.5 rounded bg-white border border-slate-200 text-[10px] font-bold flex items-center gap-1 cursor-pointer"
              >
                {copied ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                {copied ? 'Copied' : 'Copy'}
              </button>
            </div>
          </div>

          <UpiPaymentApps
            upiId={upiId}
            storeName={settings.store_name || 'Yug Provision'}
            amount={order.total}
            orderNumber={order.order_number}
            qrDataUrl={qrUrl}
            compact
          />

          <div className="text-left space-y-1.5 pt-1 border-t border-slate-100">
            <label className="block text-xs font-bold text-slate-600">
              After paying, enter UPI Transaction / UTR ID (Optional)
            </label>
            <input
              value={utr}
              onChange={(e) => setUtr(e.target.value)}
              placeholder="e.g. 432198765432"
              className="w-full px-3.5 py-2.5 text-sm border border-[#eaedeb] rounded-xl focus:outline-none focus:border-[#013d35]"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 rounded-full bg-[#013d35] hover:bg-[#012d27] text-white font-black text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-75"
          >
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin text-[#a6e75b]" />
                Confirming Payment...
              </>
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4 text-[#a6e75b]" />
                I Have Paid — Confirm Payment
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
