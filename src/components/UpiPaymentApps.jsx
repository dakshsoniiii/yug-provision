import React, { useState } from 'react';
import { Smartphone, QrCode, Check, Loader2 } from 'lucide-react';

export function detectUpiPlatform() {
  if (typeof navigator === 'undefined') {
    return { isAndroid: false, isIOS: false, isStandalone: false };
  }
  const ua = navigator.userAgent || '';
  const isAndroid = /Android/i.test(ua);
  const isIOS =
    /iPad|iPhone|iPod/i.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1) ||
    (typeof CSS !== 'undefined' && Boolean(CSS.supports?.('-webkit-touch-callout', 'none')));
  const isStandalone =
    typeof window !== 'undefined' &&
    (Boolean(window.matchMedia?.('(display-mode: standalone)')?.matches) || window.navigator.standalone === true);
  return { isAndroid, isIOS, isStandalone };
}

export function buildUpiQuery({ upiId, storeName, amount, orderNumber }) {
  const formattedAmt = Number(amount || 0).toFixed(2);
  return `pa=${encodeURIComponent(upiId || 'yugprovision@upi')}&pn=${encodeURIComponent(
    (storeName || 'Yug Provision').trim()
  )}&am=${encodeURIComponent(formattedAmt)}&cu=INR&tn=${encodeURIComponent(orderNumber || 'YugProvision')}`;
}

export function buildUpiAppLinks(params) {
  const q = buildUpiQuery(params);
  const { isAndroid, isIOS } = detectUpiPlatform();

  // Android supports intent:// (explicit app package with system chooser fallback) + upi:// chooser
  if (isAndroid) {
    return {
      isAndroid,
      isIOS,
      anyUpiUrl: `upi://pay?${q}`,
      apps: [
        {
          id: 'gpay',
          name: 'Google Pay',
          short: 'GPay',
          url: `intent://pay?${q}#Intent;scheme=upi;package=com.google.android.apps.nbu.paisa.user;end`,
          bg: 'bg-[#e8f0fe] text-[#1a73e8] border-[#c2d7fa]',
        },
        {
          id: 'phonepe',
          name: 'PhonePe',
          short: 'PhonePe',
          url: `intent://pay?${q}#Intent;scheme=upi;package=com.phonepe.app;end`,
          bg: 'bg-[#f3e8ff] text-[#5f259f] border-[#dec5fc]',
        },
        {
          id: 'paytm',
          name: 'Paytm',
          short: 'Paytm',
          url: `intent://pay?${q}#Intent;scheme=upi;package=net.one97.paytm;end`,
          bg: 'bg-[#e0f4ff] text-[#00baf2] border-[#b5e4fc]',
        },
        {
          id: 'all',
          name: 'All UPI Apps',
          short: 'BHIM / Any',
          url: `upi://pay?${q}`,
          bg: 'bg-[#e9f8d5] text-[#013d35] border-[#bfe895]',
        },
      ],
    };
  }

  // iPhone / iPad Safari, Chrome iOS & Add-to-Home-Screen PWA:
  // NEVER emit Android-only `intent://` or dead bare `upi://`; use exact `/upi/pay?` iOS schemes!
  return {
    isAndroid,
    isIOS,
    anyUpiUrl: `bhim://upi/pay?${q}`,
    apps: [
      {
        id: 'gpay',
        name: 'Google Pay',
        short: 'GPay (iOS)',
        url: `tez://upi/pay?${q}`,
        fallbackUrl: `gpay://upi/pay?${q}`,
        bg: 'bg-[#e8f0fe] text-[#1a73e8] border-[#c2d7fa]',
      },
      {
        id: 'phonepe',
        name: 'PhonePe',
        short: 'PhonePe',
        url: `phonepe://upi/pay?${q}`,
        bg: 'bg-[#f3e8ff] text-[#5f259f] border-[#dec5fc]',
      },
      {
        id: 'paytm',
        name: 'Paytm',
        short: 'Paytm',
        url: `paytmmp://upi/pay?${q}`,
        bg: 'bg-[#e0f4ff] text-[#00baf2] border-[#b5e4fc]',
      },
      {
        id: 'bhim',
        name: 'BHIM UPI',
        short: 'BHIM App',
        url: `bhim://upi/pay?${q}`,
        bg: 'bg-[#e9f8d5] text-[#013d35] border-[#bfe895]',
      },
    ],
  };
}

export default function UpiPaymentApps({ upiId, storeName, amount, orderNumber, qrDataUrl = '', compact = false }) {
  const { isIOS, isAndroid, apps } = buildUpiAppLinks({ upiId, storeName, amount, orderNumber });
  const [savingQr, setSavingQr] = useState(false);
  const [copiedMsg, setCopiedMsg] = useState('');

  async function handleSaveOrShareQr() {
    if (!qrDataUrl) return;
    setSavingQr(true);
    try {
      navigator.clipboard?.writeText(upiId || '').catch(() => {});
      const resp = await fetch(qrDataUrl);
      const blob = await resp.blob();
      const fileName = `YugProvision-UPI-QR-${orderNumber || 'Pay'}.png`;
      const file = new File([blob], fileName, { type: 'image/png' });

      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: `Pay ₹${amount} — Yug Provision`,
          text: `UPI ID: ${upiId} | Amount: ₹${amount}`,
        });
      } else {
        const href = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = href;
        a.download = fileName;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(href), 5000);
      }
      setCopiedMsg('UPI ID copied & QR ready!');
      setTimeout(() => setCopiedMsg(''), 3000);
    } catch (_) {
    } finally {
      setSavingQr(false);
    }
  }

  return (
    <div className="space-y-2.5 text-left">
      <div className="text-[11px] font-extrabold text-slate-600 flex items-center justify-between gap-1.5">
        <span className="flex items-center gap-1.5">
          <Smartphone className="w-3.5 h-3.5 text-[#013d35]" />
          Choose Your UPI App to Pay ₹{amount}:
        </span>
        {copiedMsg && (
          <span className="text-[10px] text-emerald-700 font-bold flex items-center gap-0.5">
            <Check className="w-3 h-3" /> {copiedMsg}
          </span>
        )}
      </div>

      <div className={`grid ${compact ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-4'} gap-2`}>
        {apps.map((app) => (
          <a
            key={app.id}
            href={app.url}
            target={isIOS ? '_top' : undefined}
            rel="noreferrer"
            onClick={() => {
              // Auto-copy UPI ID so even if an iOS app strips P2P query params, user can paste & pay in 1 sec!
              navigator.clipboard?.writeText(upiId || '').catch(() => {});
              setCopiedMsg(`UPI ID copied!`);
              setTimeout(() => setCopiedMsg(''), 3000);
            }}
            className={`px-3 py-2.5 rounded-xl border font-extrabold text-xs flex flex-col items-center justify-center gap-0.5 text-center shadow-2xs active:scale-95 transition-transform ${app.bg}`}
          >
            <span>{app.name}</span>
            <span className="text-[10px] font-semibold opacity-80">{app.short}</span>
          </a>
        ))}
      </div>

      {(isIOS || !isAndroid) && qrDataUrl && (
        <div className="p-2.5 rounded-xl bg-amber-50/90 border border-amber-200 flex flex-wrap items-center justify-between gap-2 text-[11px] text-amber-950">
          <span className="leading-snug flex-1">
            <b>iPhone / Safari Tip:</b> Agar Apple direct app open block kare, <b>Save QR</b> dabake Photos me save karein &amp; GPay/PhonePe/Paytm se Scan → Upload from Gallery karein!
          </span>
          <button
            type="button"
            disabled={savingQr}
            onClick={handleSaveOrShareQr}
            className="px-3 py-1.5 rounded-lg bg-[#013d35] text-[#a6e75b] font-black text-[11px] inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
          >
            {savingQr ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <QrCode className="w-3.5 h-3.5" />}
            {savingQr ? 'Saving...' : 'Save QR to Photos'}
          </button>
        </div>
      )}
    </div>
  );
}
