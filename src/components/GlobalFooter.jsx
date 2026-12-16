import React, { useState } from 'react';
import {
  ClipboardList,
  Gift,
  Wallet,
  Truck,
  ChevronDown,
  MapPin,
  Phone,
  MessageCircle,
} from 'lucide-react';
import BrandLogo from './BrandLogo';
import StoreMapSection from './StoreMapSection';

function buildFaqs(settings) {
  const hours = settings?.open_hours || '7:30 AM – 10:00 PM (Daily)';
  return [
    {
      q: 'How fast does Yug Provision deliver in Jobat?',
      a: `Express orders in Main Market, Jawahar Marg, Gandhi Chowk, Bus Stand, Old Jobat, Mandi Area, and Mission Compound are delivered within 15–30 minutes during store hours (${hours}).`,
    },
    {
      q: 'Can I buy multiple weight packs like 500g, 1kg, 5kg, or 10kg?',
      a: 'Yes! Every staple product card lets you switch pack sizes (e.g. 500g, 1kg, 5kg, 10kg, 1L, 5L Tin) directly on the card before adding to your cart.',
    },
    {
      q: 'How does Kirana Parchhi / Handwritten List Order work?',
      a: 'Tap "Parchhi" in the menu, type your monthly list or upload a photo of your handwritten slip. Yug Provision packs everything and confirms the exact wholesale bill before delivery.',
    },
    {
      q: 'Is Monthly Khata and UPI payment available?',
      a: 'Yes! Choose Cash on Delivery (COD), Pay via UPI (GPay / PhonePe / Paytm), or Monthly Khata for registered Jobat families.',
    },
  ];
}

export default function GlobalFooter({
  settings,
  categories,
  areas,
  onNavigate,
  onSelectCategory,
  onOpenParchhi,
  onOpenCart,
  onOpenTrack,
}) {
  const [openFaq, setOpenFaq] = useState(0);
  const faqs = buildFaqs(settings);

  return (
    <div className="mt-10">
      {/* Signature Lime-Green Editorial Section */}
      <section className="bg-[#c2f277] text-[#013d35] pt-10 pb-8">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 space-y-7">
          <div className="text-center space-y-2 max-w-xl mx-auto">
            <h2 className="text-2xl sm:text-4xl font-black leading-tight">
              We always provide you the best in town
            </h2>
            <p className="text-xs sm:text-sm font-medium text-[#013d35]/80">
              Jobat’s #1 online kirana mart for pure chakki atta, desi dals, cooking oils, dry fruits, pooja samagri & monthly rashan.
            </p>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            {[
              { title: 'Kirana Parchhi Order', icon: ClipboardList, act: onOpenParchhi },
              { title: 'Monthly Rashan Kits', icon: Gift, act: () => onSelectCategory('combos') },
              { title: 'Pay UPI, COD or Khata', icon: Wallet, act: onOpenCart },
              { title: '20-Min Jobat Delivery', icon: Truck, act: onOpenTrack },
            ].map((box) => {
              const Icon = box.icon;
              return (
                <button
                  key={box.title}
                  onClick={box.act}
                  className="rounded-3xl bg-[#013d35] hover:bg-[#012d27] text-white p-5 sm:p-6 text-left flex flex-col justify-between min-h-[145px] sm:min-h-[180px] transition cursor-pointer group shimmer-card"
                >
                  <div className="font-extrabold text-sm sm:text-base leading-snug">{box.title}</div>
                  <div className="flex justify-end pt-3">
                    <Icon className="w-11 h-11 sm:w-14 sm:h-14 text-[#a6e75b] stroke-[1.5] group-hover:scale-110 transition-transform" />
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* SEO FAQ & Jobat Locality Coverage Hub */}
      <section className="bg-[#f8faf5] border-t border-[#eaedeb] py-8">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* FAQs */}
          <div className="lg:col-span-6 space-y-3">
            <h3 className="font-black text-lg text-[#0b221e]">Frequently Asked Questions — Jobat Grocery Delivery</h3>
            <div className="space-y-2">
              {faqs.map((f, idx) => (
                <div key={f.q} className="bg-white rounded-2xl border border-[#eaedeb] overflow-hidden">
                  <button
                    onClick={() => setOpenFaq(openFaq === idx ? -1 : idx)}
                    className="w-full px-4 py-3 text-left flex items-center justify-between gap-2 text-xs sm:text-sm font-extrabold text-[#0b221e] cursor-pointer"
                  >
                    <span>{f.q}</span>
                    <ChevronDown className={`w-4 h-4 shrink-0 transition-transform ${openFaq === idx ? 'rotate-180' : ''}`} />
                  </button>
                  {openFaq === idx && (
                    <div className="px-4 pb-3 text-xs text-slate-600 leading-relaxed">{f.a}</div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Rich Semantic Local SEO Hub */}
          <div className="lg:col-span-6 space-y-3">
            <h3 className="font-black text-lg text-[#0b221e]">
              Online Kirana &amp; Supermarket Across Jobat, Alirajpur (MP 457990)
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              <strong>Yug Provision (युग प्रोविज़न जोबट)</strong> delivers fresh groceries, chakki atta, MP Sharbati wheat, arhar toor dal, moong dal, chana dal, basmati rice, Indori poha, Fortune sunflower &amp; soya oil, mustard oil, Amul &amp; Patanjali pure cow ghee, Everest &amp; MDH spices, Amul taaza milk, paneer, butter, Ratlami sev namkeen, Parle-G &amp; Good Day biscuits, Tata Tea Gold, Nescafe coffee, sugar, desi jaggery, almonds, cashews, Dettol, Colgate, Surf Excel, Vim, Harpic, Lizol, and Mangaldeep pooja samagri to every doorstep in Jobat.
            </p>
            <div className="flex flex-wrap gap-1.5 pt-1">
              {areas.map((a) => (
                <span key={a.id} className="px-2.5 py-1 rounded-full bg-white border border-[#eaedeb] text-[11px] font-semibold text-slate-700 inline-flex items-center gap-1">
                  <MapPin className="w-3 h-3 text-[#013d35]" /> {a.name}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Interactive Google Maps Store Pin & Delivery Coverage */}
        <div className="max-w-7xl mx-auto px-3 sm:px-6 pt-8">
          <StoreMapSection settings={settings} areas={areas} compact />
        </div>
      </section>

      {/* Main Global Multi-Column Footer (Present on ALL Pages, ZERO Admin Links) */}
      <footer className="bg-[#013d35] text-white border-t border-emerald-900">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 py-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 text-xs">
          <div className="space-y-3">
            <BrandLogo variant="dark" size="md" />
            <p className="text-emerald-100/80 leading-relaxed">
              {settings.address}
              <br />
              Open Daily: {settings.open_hours}
            </p>
            <div className="flex items-center gap-2 pt-1">
              <a
                href={`tel:${settings.phone}`}
                className="px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 font-bold inline-flex items-center gap-1"
              >
                <Phone className="w-3.5 h-3.5 text-[#a6e75b]" /> {settings.phone}
              </a>
              <a
                href={`https://wa.me/${(settings.whatsapp || '').replace(/\D/g, '')}`}
                target="_blank"
                rel="noreferrer"
                className="px-3 py-1.5 rounded-full bg-[#a6e75b] text-[#013d35] font-black inline-flex items-center gap-1"
              >
                <MessageCircle className="w-3.5 h-3.5" /> WhatsApp
              </a>
            </div>
          </div>

          <div className="space-y-2.5">
            <h4 className="font-black text-sm text-[#a6e75b]">Top Categories</h4>
            <ul className="space-y-1.5 text-emerald-100/85">
              {categories.slice(0, 6).map((c) => (
                <li key={c.id}>
                  <button onClick={() => onSelectCategory(c.slug)} className="hover:text-[#a6e75b] cursor-pointer">
                    {c.icon} {c.name}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="space-y-2.5">
            <h4 className="font-black text-sm text-[#a6e75b]">Customer Services</h4>
            <ul className="space-y-1.5 text-emerald-100/85">
              <li><button onClick={() => onNavigate('home')} className="hover:text-[#a6e75b] cursor-pointer">Home Storefront</button></li>
              <li><button onClick={() => onNavigate('categories')} className="hover:text-[#a6e75b] cursor-pointer">All Categories</button></li>
              <li><button onClick={() => onNavigate('reorder')} className="hover:text-[#a6e75b] cursor-pointer">My Wishlist &amp; Reorder</button></li>
              <li><button onClick={onOpenParchhi} className="hover:text-[#a6e75b] cursor-pointer">Send Kirana Parchhi</button></li>
              <li><button onClick={onOpenTrack} className="hover:text-[#a6e75b] cursor-pointer">Track Live Order</button></li>
              <li><button onClick={() => onNavigate('account')} className="hover:text-[#a6e75b] cursor-pointer">My Account &amp; Addresses</button></li>
            </ul>
          </div>

          <div className="space-y-2.5">
            <h4 className="font-black text-sm text-[#a6e75b]">Company &amp; Legal</h4>
            <ul className="space-y-1.5 text-emerald-100/85">
              <li><button onClick={() => onNavigate('about')} className="hover:text-[#a6e75b] cursor-pointer">About Yug Provision</button></li>
              <li><button onClick={() => onNavigate('contact')} className="hover:text-[#a6e75b] cursor-pointer">Contact Us &amp; Bulk Orders</button></li>
              <li><button onClick={() => onNavigate('privacy')} className="hover:text-[#a6e75b] cursor-pointer">Privacy Policy</button></li>
              <li><button onClick={() => onNavigate('delete-account')} className="hover:text-[#a6e75b] cursor-pointer">Delete Account &amp; Data</button></li>
              <li><button onClick={() => onNavigate('terms')} className="hover:text-[#a6e75b] cursor-pointer">Terms &amp; Conditions</button></li>
            </ul>
            <div className="pt-2">
              <div className="text-[10px] uppercase tracking-wider text-emerald-200/70 mb-1.5 font-bold">Accepted Payments</div>
              <div className="flex flex-wrap gap-1.5">
                {['COD', 'UPI QR', 'GPay', 'PhonePe', 'Khata'].map((pay) => (
                  <span key={pay} className="px-2 py-0.5 rounded bg-white/10 text-[10px] font-bold">
                    {pay}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="border-t border-white/10 py-4 px-4 text-center text-[11px] text-emerald-100/70">
          © {new Date().getFullYear()} {settings.store_name} ({settings.store_name_hi}), Jobat, Alirajpur (MP) 457990. All Rights Reserved.
        </div>
      </footer>
    </div>
  );
}
