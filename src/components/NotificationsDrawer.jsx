import React, { useState } from 'react';
import { X, Bell, BellRing, CheckCheck, Sparkles, ArrowRight, Loader2 } from 'lucide-react';

const TYPE_STYLE = {
  bill_ready: { label: 'Bill Ready', cls: 'bg-amber-100 text-amber-900' },
  order: { label: 'Order Update', cls: 'bg-emerald-100 text-emerald-800' },
  offer: { label: 'Hot Offer', cls: 'bg-rose-100 text-rose-700' },
  event: { label: 'Store Event', cls: 'bg-[#e9f8d5] text-[#013d35]' },
  info: { label: 'Update', cls: 'bg-slate-100 text-slate-700' },
};

export default function NotificationsDrawer({
  open,
  onClose,
  notifications,
  unreadCount,
  permission,
  onRequestPermission,
  onMarkRead,
  onMarkAllRead,
  onAction,
}) {
  const [enabling, setEnabling] = useState(false);
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/55 backdrop-blur-xs">
      <div className="fixed inset-0" onClick={onClose} />
      <div className="relative z-10 w-full max-w-md bg-white h-full flex flex-col shadow-2xl animate-slide-up">
        {/* Header */}
        <div className="px-5 pb-4 safe-pt-drawer bg-[#013d35] text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#a6e75b] text-[#013d35] flex items-center justify-center">
              <Bell className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-black text-base leading-tight">Notifications ({unreadCount} unread)</h2>
              <p className="text-[11px] text-[#a6e75b]">Live Order Alerts, Parchhi Bills &amp; Jobat Offers</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {unreadCount > 0 && (
              <button
                onClick={onMarkAllRead}
                className="px-2.5 py-1 rounded-full bg-white/15 hover:bg-white/25 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
              >
                <CheckCheck className="w-3.5 h-3.5" /> Read all
              </button>
            )}
            <button onClick={onClose} className="p-1.5 rounded-full hover:bg-white/15 cursor-pointer">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Device Push Opt-In Banner (Android/Desktop + iPhone Safari Support) */}
        {permission === 'ios-safari-tab' ? (
          <div className="px-4 py-3 bg-[#e9f8d5] border-b border-[#013d35]/15 space-y-2">
            <div className="flex items-start justify-between gap-2">
              <div className="text-xs text-[#013d35]">
                <b>📱 iPhone Lock-Screen Alerts Setup:</b>
                <p className="text-[11px] text-slate-700 mt-0.5 leading-snug">
                  Safari me niche <b>Share (⬆️)</b> dabake <b>"Add to Home Screen"</b> karein — iPhone notifications turant ON ho jayenge!
                </p>
              </div>
              <button
                onClick={onRequestPermission}
                className="px-3 py-1.5 rounded-full bg-[#013d35] text-[#a6e75b] text-[10px] font-black shrink-0 cursor-pointer"
              >
                🔊 Test Alert
              </button>
            </div>
          </div>
        ) : permission !== 'granted' && permission !== 'unsupported' ? (
          <div className="px-4 py-3 bg-[#e9f8d5] border-b border-[#013d35]/15 flex items-center justify-between gap-3">
            <div className="text-xs text-[#013d35]">
              <b>Get Alerts on Your Phone / Browser!</b>
              <p className="text-[11px] text-slate-600">
                {permission === 'denied'
                  ? 'Browser site settings me jaakar Notifications ko Allow karein.'
                  : 'Instant popup when your order packs or bill is ready.'}
              </p>
            </div>
            {permission !== 'denied' && (
              <button
                disabled={enabling}
                onClick={async () => {
                  setEnabling(true);
                  try { await onRequestPermission(); } finally { setEnabling(false); }
                }}
                className="px-3.5 py-2 rounded-full bg-[#013d35] text-[#a6e75b] text-[11px] font-black shrink-0 flex items-center gap-1 cursor-pointer disabled:opacity-75"
              >
                {enabling ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <BellRing className="w-3.5 h-3.5" />}
                {enabling ? 'Enabling...' : 'Enable'}
              </button>
            )}
          </div>
        ) : null}

        {/* Notifications List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#f6f7f6]">
          {notifications.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12 px-6">
              <div className="w-16 h-16 rounded-full bg-white flex items-center justify-center text-3xl shadow-xs mb-3">
                🔔
              </div>
              <h3 className="font-black text-[#0b221e] text-base">No notifications yet</h3>
              <p className="text-xs text-slate-500 mt-1">
                Live order status, Parchhi bills, and special Jobat store offers will pop up here instantly!
              </p>
            </div>
          ) : (
            notifications.map((n) => {
              const badge = TYPE_STYLE[n.type] || TYPE_STYLE.info;
              return (
                <div
                  key={n.id}
                  onClick={() => !n.is_read && onMarkRead(n.id)}
                  className={`rounded-2xl border overflow-hidden transition shadow-2xs ${
                    n.is_read ? 'bg-white border-[#eaedeb]' : 'bg-white border-[#013d35] ring-2 ring-[#a6e75b]/40'
                  }`}
                >
                  {n.image_url && (
                    <img
                      src={n.image_url}
                      alt={n.title}
                      className="w-full h-40 object-cover border-b border-[#eaedeb]"
                    />
                  )}
                  <div className="p-3.5 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${badge.cls}`}>
                        {badge.label}
                      </span>
                      <div className="flex items-center gap-1.5">
                        {!n.is_read && <span className="w-2 h-2 rounded-full bg-[#ff5200]" />}
                        <span className="text-[10px] text-slate-400">{n.created_at}</span>
                      </div>
                    </div>

                    <h4 className="font-black text-sm text-[#0b221e] leading-snug">{n.title}</h4>
                    <p className="text-xs text-slate-600 leading-relaxed">{n.message}</p>

                    {n.cta_label && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onMarkRead(n.id);
                          onAction(n);
                          onClose();
                        }}
                        className="mt-1 px-4 py-1.5 rounded-full bg-[#013d35] hover:bg-[#012d27] text-[#a6e75b] text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Sparkles className="w-3 h-3" /> {n.cta_label} <ArrowRight className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
