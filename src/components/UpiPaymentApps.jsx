import React from 'react';
import { Smartphone } from 'lucide-react';

export function buildUpiQuery({ upiId, storeName, amount, orderNumber }) {
  return `pa=${encodeURIComponent(upiId || 'yugprovision@upi')}&pn=${encodeURIComponent(
    storeName || 'Yug Provision'
  )}&am=${encodeURIComponent(amount)}&cu=INR&tn=${encodeURIComponent(orderNumber || 'YugProvision')}`;
}

export function buildUpiAppLinks(params) {
  const q = buildUpiQuery(params);
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
  const isIOS = /iPad|iPhone|iPod/.test(ua);

  const gpayUrl = isIOS
    ? `tez://upi/pay?${q}`
    : `intent://pay?${q}#Intent;scheme=upi;package=com.google.android.apps.nbu.paisa.user;end`;
  const phonepeUrl = isIOS
    ? `phonepe://pay?${q}`
    : `intent://pay?${q}#Intent;scheme=upi;package=com.phonepe.app;end`;
  const paytmUrl = isIOS
    ? `paytmmp://pay?${q}`
    : `intent://pay?${q}#Intent;scheme=upi;package=net.one97.paytm;end`;
  const anyUpiUrl = `upi://pay?${q}`;

  return {
    anyUpiUrl,
    apps: [
      { id: 'gpay', name: 'Google Pay', short: 'GPay', url: gpayUrl, bg: 'bg-[#e8f0fe] text-[#1a73e8] border-[#c2d7fa]' },
      { id: 'phonepe', name: 'PhonePe', short: 'PhonePe', url: phonepeUrl, bg: 'bg-[#f3e8ff] text-[#5f259f] border-[#dec5fc]' },
      { id: 'paytm', name: 'Paytm', short: 'Paytm', url: paytmUrl, bg: 'bg-[#e0f4ff] text-[#00baf2] border-[#b5e4fc]' },
      { id: 'all', name: 'All UPI Apps', short: 'BHIM / Any', url: anyUpiUrl, bg: 'bg-[#e9f8d5] text-[#013d35] border-[#bfe895]' },
    ],
  };
}

export default function UpiPaymentApps({ upiId, storeName, amount, orderNumber, compact = false }) {
  const { apps } = buildUpiAppLinks({ upiId, storeName, amount, orderNumber });

  return (
    <div className="space-y-2 text-left">
      <div className="text-[11px] font-extrabold text-slate-600 flex items-center gap-1.5">
        <Smartphone className="w-3.5 h-3.5 text-[#013d35]" />
        Choose Your UPI App to Pay ₹{amount}:
      </div>
      <div className={`grid ${compact ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-4'} gap-2`}>
        {apps.map((app) => (
          <a
            key={app.id}
            href={app.url}
            className={`px-3 py-2.5 rounded-xl border font-extrabold text-xs flex flex-col items-center justify-center gap-0.5 text-center shadow-2xs active:scale-95 transition-transform ${app.bg}`}
          >
            <span>{app.name}</span>
            <span className="text-[10px] font-semibold opacity-80">{app.short}</span>
          </a>
        ))}
      </div>
    </div>
  );
}
