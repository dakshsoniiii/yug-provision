import React, { useState } from 'react';
import {
  MapPin,
  Navigation,
  ExternalLink,
  Clock,
  Star,
  Store,
  Copy,
  Check,
  Layers,
  ZoomIn,
  ZoomOut,
  Truck,
} from 'lucide-react';

const SHOP_LAT = 22.4153779;
const SHOP_LNG = 74.5713901;
const SHOP_MAP_SHARE_URL = 'https://share.google/XKLeeYLiypDTEpdwf';
const SHOP_DIRECTIONS_URL = `https://www.google.com/maps/dir/?api=1&destination=${SHOP_LAT},${SHOP_LNG}`;
const SHOP_ADDRESS_DEFAULT = 'CH8C+5H2, Kila Jobat Rd, Jobat, MP 457990';

export default function StoreMapSection({ settings = {}, areas = [], compact = false }) {
  const [mapType, setMapType] = useState('m'); // 'm' (Map) | 'k' (Satellite)
  const [zoom, setZoom] = useState(17);
  const [selectedWard, setSelectedWard] = useState('pickup');
  const [copied, setCopied] = useState(false);

  const displayAddress = settings.address || SHOP_ADDRESS_DEFAULT;
  const openHours = settings.open_hours || '7:30 AM – 10:00 PM (Daily)';
  const isOpen = settings.store_open !== '0';

  const embedUrl = `https://maps.google.com/maps?q=Yug%20provision%20CH8C%2B5H2%20Kila%20Jobat%20Rd%20Jobat%20MP&ll=${SHOP_LAT},${SHOP_LNG}&z=${zoom}&t=${mapType}&output=embed`;

  const activeArea = areas.find((a) => String(a.id) === String(selectedWard) || a.name === selectedWard);

  function copyAddress() {
    navigator.clipboard?.writeText(`Yug Provision, ${displayAddress}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="rounded-3xl overflow-hidden border border-[#eaedeb] bg-white shadow-lg">
      {/* Top Interactive Controls Bar */}
      <div className="bg-[#013d35] text-white px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-2xl bg-[#a6e75b] text-[#013d35] flex items-center justify-center shrink-0 shadow-sm">
            <MapPin className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-black text-sm sm:text-base tracking-tight truncate">
                Visit Yug Provision Store • Jobat
              </h3>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/15 text-[#a6e75b] text-[10px] font-black">
                <Star className="w-3 h-3 fill-[#a6e75b]" /> 5.0 Google Maps
              </span>
            </div>
            <p className="text-[11px] text-emerald-100/80 truncate">{displayAddress}</p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {/* Map / Satellite Toggle */}
          <div className="inline-flex rounded-full bg-white/10 p-0.5 border border-white/15 text-[11px] font-extrabold">
            <button
              type="button"
              onClick={() => setMapType('m')}
              className={`px-3 py-1 rounded-full transition cursor-pointer flex items-center gap-1 ${
                mapType === 'm' ? 'bg-[#a6e75b] text-[#013d35]' : 'text-white/80 hover:text-white'
              }`}
            >
              <Layers className="w-3 h-3" /> Map
            </button>
            <button
              type="button"
              onClick={() => setMapType('k')}
              className={`px-3 py-1 rounded-full transition cursor-pointer ${
                mapType === 'k' ? 'bg-[#a6e75b] text-[#013d35]' : 'text-white/80 hover:text-white'
              }`}
            >
              Satellite
            </button>
          </div>

          {/* Zoom Controls */}
          <div className="inline-flex rounded-full bg-white/10 p-0.5 border border-white/15">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(19, z + 1))}
              className="p-1.5 rounded-full hover:bg-white/15 text-white cursor-pointer"
              title="Zoom in"
              aria-label="Zoom in map"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(13, z - 1))}
              className="p-1.5 rounded-full hover:bg-white/15 text-white cursor-pointer"
              title="Zoom out"
              aria-label="Zoom out map"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Main Split: Interactive Map + Delivery / Pickup Info Panel */}
      <div className={`grid grid-cols-1 ${compact ? 'lg:grid-cols-12' : 'lg:grid-cols-12'}`}>
        {/* Google Maps Interactive Iframe */}
        <div className={`relative bg-[#e8f0ec] ${compact ? 'lg:col-span-7 min-h-[300px] sm:min-h-[360px]' : 'lg:col-span-8 min-h-[320px] sm:min-h-[410px]'}`}>
          <iframe
            title="Yug Provision Store Location Map — Kila Jobat Rd, Jobat, MP 457990"
            src={embedUrl}
            className="w-full h-full min-h-[300px] sm:min-h-[380px] border-0"
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            allowFullScreen
          />

          {/* Floating Quick Status Badge */}
          <div className="absolute top-3 left-3 pointer-events-none flex flex-wrap items-center gap-1.5">
            <span
              className={`px-3 py-1 rounded-full text-[11px] font-black shadow-md backdrop-blur-xs ${
                isOpen ? 'bg-[#013d35]/95 text-[#a6e75b]' : 'bg-rose-600/95 text-white'
              }`}
            >
              ● {isOpen ? 'Open Now' : 'Currently Closed'} • {openHours}
            </span>
          </div>
        </div>

        {/* Right Interactive Store & Ward Checker Card */}
        <div className={`${compact ? 'lg:col-span-5' : 'lg:col-span-4'} p-4 sm:p-5 bg-[#f8faf6] border-t lg:border-t-0 lg:border-l border-[#eaedeb] flex flex-col justify-between gap-4`}>
          <div className="space-y-3.5">
            <div className="p-3.5 rounded-2xl bg-white border border-[#eaedeb] space-y-2 shadow-2xs">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-[10px] font-black uppercase tracking-wider text-emerald-700">
                    Store Pin • Plus Code CH8C+5H2
                  </div>
                  <div className="font-black text-sm text-[#0b221e] mt-0.5">
                    {settings.store_name || 'Yug Provision'} ({settings.store_name_hi || 'युग प्रोविज़न'})
                  </div>
                  <p className="text-xs text-slate-600 mt-0.5 leading-snug">{displayAddress}</p>
                </div>
                <button
                  type="button"
                  onClick={copyAddress}
                  className="px-2.5 py-1.5 rounded-xl bg-[#f4f6f4] hover:bg-[#e9f8d5] text-[#013d35] text-[10px] font-black inline-flex items-center gap-1 shrink-0 cursor-pointer transition"
                  title="Copy shop address"
                >
                  {copied ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                  {copied ? 'Copied' : 'Copy'}
                </button>
              </div>
              <div className="flex items-center gap-2 text-[11px] text-slate-500 pt-1 border-t border-slate-100">
                <Clock className="w-3.5 h-3.5 text-[#013d35] shrink-0" />
                <span>Open All 7 Days: <b className="text-[#0b221e]">{openHours}</b></span>
              </div>
            </div>

            {/* Interactive Ward Delivery / Pickup Estimator */}
            <div className="space-y-2">
              <div className="text-[11px] font-black text-[#013d35] uppercase tracking-wider flex items-center gap-1.5">
                <Truck className="w-3.5 h-3.5" /> Check Delivery / Pickup Time
              </div>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setSelectedWard('pickup')}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold border cursor-pointer transition inline-flex items-center gap-1 ${
                    selectedWard === 'pickup'
                      ? 'bg-[#013d35] text-[#a6e75b] border-[#013d35]'
                      : 'bg-white text-slate-700 border-[#e2e6e3] hover:border-[#013d35]/50'
                  }`}
                >
                  <Store className="w-3 h-3" /> Self Store Pickup
                </button>
                {areas.map((a) => {
                  const active = String(selectedWard) === String(a.id);
                  return (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => setSelectedWard(a.id)}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-bold border cursor-pointer transition ${
                        active
                          ? 'bg-[#013d35] text-[#a6e75b] border-[#013d35]'
                          : 'bg-white text-slate-600 border-[#e2e6e3] hover:border-[#013d35]/50'
                      }`}
                    >
                      {a.name.split('/')[0].split('(')[0].trim()}
                    </button>
                  );
                })}
              </div>

              <div className="p-3 rounded-2xl bg-[#e9f8d5]/70 border border-[#c2f277] text-xs text-[#013d35]">
                {selectedWard === 'pickup' || !activeArea ? (
                  <div className="space-y-0.5">
                    <div className="font-black flex items-center justify-between">
                      <span>🏬 Ready for Counter Pickup</span>
                      <span className="px-2 py-0.5 rounded-full bg-[#013d35] text-[#a6e75b] text-[10px]">₹0 Fee</span>
                    </div>
                    <p className="text-[11px] text-[#013d35]/85">
                      Order online and pick up packed bags from Kila Jobat Rd counter in 10–15 mins — zero minimum order!
                    </p>
                  </div>
                ) : (
                  <div className="space-y-0.5">
                    <div className="font-black flex items-center justify-between gap-2">
                      <span className="truncate">🛵 {activeArea.name}</span>
                      <span className="px-2 py-0.5 rounded-full bg-[#013d35] text-[#a6e75b] text-[10px] shrink-0">
                        {activeArea.eta}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#013d35]/85">
                      Delivery Fee: <b>{activeArea.fee === 0 ? 'FREE' : `₹${activeArea.fee}`}</b> (Free above ₹{settings.free_delivery_above || 299}) • Min Order ₹{activeArea.min_order}
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Action CTAs */}
          <div className="grid grid-cols-2 gap-2 pt-1">
            <a
              href={SHOP_DIRECTIONS_URL}
              target="_blank"
              rel="noreferrer"
              className="py-2.5 px-3 rounded-full bg-[#a6e75b] hover:bg-[#95db45] text-[#013d35] font-black text-xs flex items-center justify-center gap-1.5 shadow-sm transition"
            >
              <Navigation className="w-3.5 h-3.5" /> Get Directions
            </a>
            <a
              href={SHOP_MAP_SHARE_URL}
              target="_blank"
              rel="noreferrer"
              className="py-2.5 px-3 rounded-full bg-[#013d35] hover:bg-[#012d27] text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-sm transition"
            >
              <ExternalLink className="w-3.5 h-3.5 text-[#a6e75b]" /> Google Maps
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
