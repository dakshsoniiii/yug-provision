import React, { useState } from 'react';
import {
  MapPin,
  Phone,
  Clock,
  MessageCircle,
  Send,
  CheckCircle2,
  ShieldCheck,
  Truck,
  Award,
  FileText,
  ArrowLeft,
  Loader2,
} from 'lucide-react';
import { apiFetch } from '../api';
import BrandLogo from './BrandLogo';
import StoreMapSection from './StoreMapSection';

export default function LegalInfoPages({ page, settings, areas, onBackHome, onNavigate, onAccountDeleted }) {
  const [form, setForm] = useState({ name: '', phone: '', email: '', subject: 'General Inquiry', message: '' });
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [err, setErr] = useState('');

  const [delForm, setDelForm] = useState({ identifier: '', password: '' });
  const [deleting, setDeleting] = useState(false);
  const [delDone, setDelDone] = useState('');
  const [delErr, setDelErr] = useState('');

  async function handleAccountDeleteWeb(e) {
    e.preventDefault();
    setDelErr('');
    setDelDone('');
    if (!confirm('Permanently delete your Yug Provision account and personal data? This cannot be undone.')) return;
    setDeleting(true);
    try {
      const res = await apiFetch('/auth/delete-account', { method: 'POST', body: delForm });
      setDelDone(res.message || 'Account permanently deleted.');
      setDelForm({ identifier: '', password: '' });
      if (onAccountDeleted) onAccountDeleted();
    } catch (error) {
      setDelErr(error.message);
    } finally {
      setDeleting(false);
    }
  }

  async function handleContactSubmit(e) {
    e.preventDefault();
    setErr('');
    setSending(true);
    try {
      await apiFetch('/contact', { method: 'POST', body: form });
      setSent(true);
      setForm({ name: '', phone: '', email: '', subject: 'General Inquiry', message: '' });
    } catch (error) {
      setErr(error.message);
    } finally {
      setSending(false);
    }
  }

  return (
    <main className="flex-1 max-w-5xl w-full mx-auto px-3 sm:px-6 py-6 sm:py-10 space-y-6 animate-slide-up">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          onClick={onBackHome}
          className="px-4 py-2 rounded-full bg-[#f4f6f4] hover:bg-[#e8ede9] text-[#013d35] text-xs font-black flex items-center gap-1.5 cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Store
        </button>
        <div className="flex flex-wrap gap-1.5 text-xs font-bold">
          {[
            { id: 'about', label: 'About Us' },
            { id: 'contact', label: 'Contact Us' },
            { id: 'privacy', label: 'Privacy Policy' },
            { id: 'delete-account', label: 'Delete Account' },
            { id: 'terms', label: 'Terms & Conditions' },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => onNavigate(t.id)}
              className={`px-3.5 py-1.5 rounded-full cursor-pointer transition ${
                page === t.id ? 'bg-[#013d35] text-[#a6e75b]' : 'bg-[#f4f6f4] text-slate-600 hover:bg-slate-200'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* ==================== ABOUT US ==================== */}
      {page === 'about' && (
        <div className="space-y-6">
          <section className="rounded-3xl bg-[#013d35] text-white p-6 sm:p-10 space-y-4 relative overflow-hidden">
            <BrandLogo variant="dark" size="lg" />
            <h1 className="text-2xl sm:text-4xl font-black leading-tight pt-2">
              Jobat’s Trusted Kirana Store — Now Online with 15-Min Doorstep Delivery
            </h1>
            <p className="text-sm text-emerald-100/90 max-w-2xl leading-relaxed">
              Welcome to <strong>{settings.store_name} ({settings.store_name_hi})</strong>, located at{' '}
              <strong>{settings.address}</strong>. For years, Jobat families have trusted us for authentic grains, pure MP Sharbati wheat, farm-fresh pulses, cold-pressed & refined oils, spices, dairy, and complete monthly rashan.
            </p>
          </section>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-6 rounded-3xl bg-[#f7f8f7] border border-[#eaedeb] space-y-2">
              <Truck className="w-8 h-8 text-[#013d35]" />
              <h2 className="font-black text-base text-[#0b221e]">15–25 Min Jobat Delivery</h2>
              <p className="text-xs text-slate-600 leading-relaxed">
                Fast local riders covering Main Market, Jawahar Marg, Bus Stand, Gandhi Chowk, Rajwada, Mandi Area, Mission Compound, Tehsil Colony, and nearby roads.
              </p>
            </div>
            <div className="p-6 rounded-3xl bg-[#f7f8f7] border border-[#eaedeb] space-y-2">
              <ShieldCheck className="w-8 h-8 text-[#013d35]" />
              <h2 className="font-black text-base text-[#0b221e]">100% Genuine & Fresh</h2>
              <p className="text-xs text-slate-600 leading-relaxed">
                Direct sourcing from top Indian brands (Aashirvaad, Fortune, Amul, Tata, Surf Excel, Haldiram, MDH, Everest) plus hand-cleaned loose pulses & grains.
              </p>
            </div>
            <div className="p-6 rounded-3xl bg-[#f7f8f7] border border-[#eaedeb] space-y-2">
              <Award className="w-8 h-8 text-[#013d35]" />
              <h2 className="font-black text-base text-[#0b221e]">Wholesale Town Pricing</h2>
              <p className="text-xs text-slate-600 leading-relaxed">
                Every pack size from 100g to 25kg is priced transparently below MRP with special combo savings, coupons, and Monthly Khata options.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* ==================== CONTACT US ==================== */}
      {page === 'contact' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 space-y-4">
            <div className="rounded-3xl bg-[#013d35] text-white p-6 space-y-4">
              <h1 className="text-2xl font-black">Contact Yug Provision</h1>
              <p className="text-xs text-emerald-100/85">
                Questions about your order, bulk shaadi/event rashan pricing, or Monthly Khata? Reach out directly!
              </p>
              <div className="space-y-3 text-xs pt-2">
                <div className="flex items-start gap-2.5">
                  <MapPin className="w-4 h-4 text-[#a6e75b] shrink-0 mt-0.5" />
                  <div>
                    <div className="font-bold">Store Address</div>
                    <div className="text-emerald-100/80">{settings.address}</div>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <Phone className="w-4 h-4 text-[#a6e75b] shrink-0 mt-0.5" />
                  <div>
                    <div className="font-bold">Phone / Support</div>
                    <a href={`tel:${settings.phone}`} className="text-[#a6e75b] font-bold underline">{settings.phone}</a>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <Clock className="w-4 h-4 text-[#a6e75b] shrink-0 mt-0.5" />
                  <div>
                    <div className="font-bold">Store Timings</div>
                    <div className="text-emerald-100/80">{settings.open_hours}</div>
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                <a
                  href={`https://wa.me/${(settings.whatsapp || '').replace(/\D/g, '')}`}
                  target="_blank"
                  rel="noreferrer"
                  className="py-3 rounded-full bg-[#a6e75b] text-[#013d35] font-black text-xs flex items-center justify-center gap-1.5"
                >
                  <MessageCircle className="w-4 h-4" /> Chat on WhatsApp
                </a>
                <a
                  href="https://share.google/XKLeeYLiypDTEpdwf"
                  target="_blank"
                  rel="noreferrer"
                  className="py-3 rounded-full bg-white/15 hover:bg-white/25 text-white font-bold text-xs flex items-center justify-center gap-1.5"
                >
                  <MapPin className="w-4 h-4 text-[#a6e75b]" /> Google Maps Pin
                </a>
              </div>
            </div>

            <div className="rounded-3xl bg-[#f7f8f7] border border-[#eaedeb] p-5 space-y-2">
              <h3 className="font-black text-sm text-[#0b221e]">Delivery Coverage in Jobat</h3>
              <div className="flex flex-wrap gap-1.5">
                {areas.map((a) => (
                  <span key={a.id} className="px-2.5 py-1 rounded-full bg-white border border-[#eaedeb] text-[11px] font-semibold">
                    {a.name}
                  </span>
                ))}
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 bg-[#f8f9f8] border border-[#eaedeb] rounded-3xl p-6 space-y-4">
            <h2 className="text-xl font-black text-[#0b221e]">Send Us a Message / Bulk Inquiry</h2>
            {sent && (
              <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                Dhanyawad! Your message has been received by Yug Provision Jobat. We will call you shortly.
              </div>
            )}
            {err && <div className="p-3 rounded-xl bg-rose-50 text-rose-700 text-xs font-bold">{err}</div>}
            <form onSubmit={handleContactSubmit} className="space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Your Name *"
                  className="px-3.5 py-2.5 rounded-xl bg-white border border-[#eaedeb] text-sm"
                />
                <input
                  required
                  type="tel"
                  maxLength={10}
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value.replace(/\D/g, '') })}
                  placeholder="10-Digit Mobile *"
                  className="px-3.5 py-2.5 rounded-xl bg-white border border-[#eaedeb] text-sm"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="Email (Optional)"
                  className="px-3.5 py-2.5 rounded-xl bg-white border border-[#eaedeb] text-sm"
                />
                <select
                  value={form.subject}
                  onChange={(e) => setForm({ ...form, subject: e.target.value })}
                  className="px-3.5 py-2.5 rounded-xl bg-white border border-[#eaedeb] text-sm font-semibold"
                >
                  <option>General Inquiry</option>
                  <option>Bulk / Marriage Rashan Order</option>
                  <option>Order Support / Return</option>
                  <option>Monthly Khata Request</option>
                </select>
              </div>
              <textarea
                required
                rows={4}
                value={form.message}
                onChange={(e) => setForm({ ...form, message: e.target.value })}
                placeholder="Write your message, item request, or feedback..."
                className="w-full p-3.5 rounded-xl bg-white border border-[#eaedeb] text-sm"
              />
              <button
                type="submit"
                disabled={sending}
                className="px-6 py-3 rounded-full bg-[#013d35] hover:bg-[#012d27] text-[#a6e75b] font-black text-sm flex items-center gap-2 cursor-pointer disabled:opacity-75"
              >
                {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                {sending ? 'Sending...' : 'Send Message'}
              </button>
            </form>
          </div>

          <div className="lg:col-span-12">
            <StoreMapSection settings={settings} areas={areas} />
          </div>
        </div>
      )}

      {/* ==================== PRIVACY POLICY ==================== */}
      {page === 'privacy' && (
        <article className="bg-[#f8f9f8] border border-[#eaedeb] rounded-3xl p-6 sm:p-10 space-y-5 text-sm text-slate-700 leading-relaxed">
          <div className="flex items-center gap-2.5 text-[#013d35]">
            <ShieldCheck className="w-6 h-6" />
            <h1 className="text-2xl sm:text-3xl font-black">Privacy Policy — Yug Provision</h1>
          </div>
          <p className="text-xs text-slate-500">Last updated: December 2026 • Applicable to Yug Provision, Jobat (MP)</p>

          <section className="space-y-2">
            <h2 className="font-black text-base text-[#0b221e]">1. Information We Collect</h2>
            <p>
              When you create an account or place an order on Yug Provision, we collect your name, mobile number, email address (optional), profile picture (if uploaded), delivery addresses in Jobat, and order history so we can deliver your groceries accurately and support 1-tap reordering.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-black text-base text-[#0b221e]">2. How We Use Your Data</h2>
            <p>
              Your details are strictly used to fulfill doorstep grocery deliveries in Jobat, verify UPI/COD/Khata payments, send order updates via call or WhatsApp, and maintain your saved addresses & wishlist. We never sell or rent customer information to third parties.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-black text-base text-[#0b221e]">3. Security & Local Storage</h2>
            <p>
              Passwords are stored using cryptographic hashing (`scrypt` with random salt). Browser local storage is used solely to keep your shopping cart, wishlist, and active login session persistent.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-black text-base text-[#0b221e]">4. Account Updates &amp; Deletion</h2>
            <p>
              You can edit your profile or delete your account anytime inside the <strong>Account / Profile</strong> section, use our self-service{' '}
              <button onClick={() => onNavigate('delete-account')} className="text-[#013d35] font-extrabold underline cursor-pointer">
                Delete Account &amp; Data page
              </button>
              , or contact us at <strong>{settings.phone}</strong>.
            </p>
          </section>
        </article>
      )}

      {/* ==================== DELETE ACCOUNT & DATA (PLAY STORE COMPLIANCE) ==================== */}
      {page === 'delete-account' && (
        <article className="bg-[#f8f9f8] border border-[#eaedeb] rounded-3xl p-6 sm:p-10 space-y-6 text-sm text-slate-700 leading-relaxed">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-rose-100 text-rose-800 text-xs font-extrabold">
              <ShieldCheck className="w-4 h-4" /> Account &amp; Data Deletion Request
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-[#0b221e] pt-1">
              Delete Your Account — Yug Provision: Jobat Kirana
            </h1>
            <p className="text-xs text-slate-500">
              Developer / Store Name: <strong>Yug Provision</strong> (Yug Provision Jobat, Dist. Alirajpur, MP 457990)
            </p>
          </div>

          <section className="bg-white rounded-2xl border border-[#eaedeb] p-5 space-y-2.5">
            <h2 className="font-black text-base text-[#0b221e]">How to Request Account Deletion</h2>
            <ol className="list-decimal pl-5 space-y-1.5 text-xs sm:text-sm">
              <li>
                <strong>Inside the Yug Provision Android App / Website:</strong> Sign in → open <strong>Account / Profile</strong> → tap <strong>Delete My Account</strong> → confirm permanent deletion.
              </li>
              <li>
                <strong>Online Self-Service (Using the form below):</strong> Enter your registered Mobile Number or Email and Password below to delete your account immediately without needing the app installed.
              </li>
              <li>
                <strong>Store Support Request:</strong> Call or WhatsApp <strong>{settings.phone}</strong> from your registered mobile number, or message us via{' '}
                <button onClick={() => onNavigate('contact')} className="text-[#013d35] font-bold underline cursor-pointer">
                  Contact Us
                </button>
                .
              </li>
            </ol>
          </section>

          <section className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs sm:text-sm">
            <div className="bg-white rounded-2xl border border-emerald-200 p-5 space-y-2">
              <h3 className="font-black text-emerald-900">Data Deleted Immediately</h3>
              <ul className="list-disc pl-5 space-y-1 text-slate-600">
                <li>Full name, phone number, email address &amp; login credentials</li>
                <li>Saved Jobat delivery addresses &amp; landmarks</li>
                <li>Uploaded profile photo, saved cart &amp; wishlist items</li>
                <li>Kirana Parchhi handwritten list text &amp; photo links</li>
                <li>Personal order alerts, notification history &amp; active sessions</li>
              </ul>
            </div>

            <div className="bg-white rounded-2xl border border-amber-200 p-5 space-y-2">
              <h3 className="font-black text-amber-900">Data Retained &amp; Retention Period</h3>
              <p className="text-slate-600 leading-relaxed">
                Your personal identifiers (name, phone, address, notes, parchhi uploads) are erased immediately upon deletion. Non-personal, anonymized accounting totals &amp; retail invoice numbers (without customer identity) may be retained for up to <strong>36 months</strong> solely for Indian GST/tax and store billing audit compliance, after which they are purged.
              </p>
            </div>
          </section>

          <form onSubmit={handleAccountDeleteWeb} className="bg-white rounded-2xl border border-rose-200 p-5 space-y-3 max-w-lg">
            <h3 className="font-black text-base text-rose-800">Delete Account Now (Instant Verification)</h3>
            {delErr && <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">{delErr}</div>}
            {delDone && (
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" /> {delDone}
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              <input
                required
                value={delForm.identifier}
                onChange={(e) => setDelForm({ ...delForm, identifier: e.target.value })}
                placeholder="Registered Mobile or Email *"
                className="px-3 py-2.5 border border-slate-200 rounded-xl"
              />
              <input
                required
                type="password"
                value={delForm.password}
                onChange={(e) => setDelForm({ ...delForm, password: e.target.value })}
                placeholder="Account Password *"
                className="px-3 py-2.5 border border-slate-200 rounded-xl"
              />
            </div>
            <button
              type="submit"
              disabled={deleting}
              className="px-5 py-2.5 rounded-full bg-rose-600 hover:bg-rose-700 text-white font-black text-xs cursor-pointer disabled:opacity-60 inline-flex items-center gap-1.5"
            >
              {deleting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {deleting ? 'Deleting Account...' : 'Permanently Delete My Account & Data'}
            </button>
          </form>
        </article>
      )}

      {/* ==================== TERMS & CONDITIONS ==================== */}
      {page === 'terms' && (
        <article className="bg-[#f8f9f8] border border-[#eaedeb] rounded-3xl p-6 sm:p-10 space-y-5 text-sm text-slate-700 leading-relaxed">
          <div className="flex items-center gap-2.5 text-[#013d35]">
            <FileText className="w-6 h-6" />
            <h1 className="text-2xl sm:text-3xl font-black">Terms &amp; Conditions — Yug Provision</h1>
          </div>
          <p className="text-xs text-slate-500">Effective across Jobat, Dist. Alirajpur, Madhya Pradesh (457990)</p>

          <section className="space-y-2">
            <h2 className="font-black text-base text-[#0b221e]">1. Account & Ordering</h2>
            <p>
              Customers must sign in or register an account with a valid 10-digit mobile number to place cart or Kirana Parchhi orders. Accurate Jobat ward/locality and house landmarks ensure fast 15–30 minute delivery.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-black text-base text-[#0b221e]">2. Pricing, Weight Variants & Stock</h2>
            <p>
              All prices are listed in Indian Rupees (₹) inclusive of applicable taxes. Weight variants (e.g., 250g, 500g, 1kg, 5kg, 10kg, 1L) reflect exact pack pricing. For handwritten Kirana Parchhi orders, our team confirms the exact itemized bill total prior to dispatch.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-black text-base text-[#0b221e]">3. Delivery, Payments & Returns</h2>
            <p>
              Free doorstep delivery applies on qualifying orders above ₹{settings.free_delivery_above}. Payments are accepted via Cash on Delivery (COD), UPI QR, and approved Monthly Khata. Damaged, expired, or incorrect items are eligible for instant doorstep replacement or full refund on the same day.
            </p>
          </section>
        </article>
      )}
    </main>
  );
}
