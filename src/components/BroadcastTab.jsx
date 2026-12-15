import React, { useState, useEffect, useCallback } from 'react';
import { Megaphone, Upload, Send, Trash2, CheckCircle2, Sparkles, Image as ImageIcon, Loader2 } from 'lucide-react';
import { apiFetch, uploadFiles, uploadBase64Image } from '../api';

const PRESET_TEMPLATES = [
  {
    label: '🔥 Flash Sale',
    type: 'offer',
    title: '🔥 Jobat Maha Bachat Sale — Up to 20% OFF!',
    message: 'Use code JOBAT50 for ₹50 OFF on orders ₹499+ & enjoy 15-min doorstep delivery!',
    cta_label: 'Shop Offers',
    cta_action: 'home',
  },
  {
    label: '📦 Rashan Combo',
    type: 'event',
    title: '📦 Monthly Family Rashan Combos Ready!',
    message: 'Save ₹250+ on 10-item Monthly Rashan Combo. Pick your family size & order in 1 tap!',
    cta_label: 'View Combos',
    cta_action: 'category:combos',
  },
  {
    label: '🪔 Festival Special',
    type: 'event',
    title: '🪔 Tyohar & Pooja Samagri Fresh Stock!',
    message: 'Pure Bhimseni Kapoor, Agarbatti, Dry Fruits & Desi Ghee now fresh in stock at Yug Provision.',
    cta_label: 'Shop Pooja Items',
    cta_action: 'category:pooja-festive',
  },
  {
    label: '📝 Parchhi Reminder',
    type: 'info',
    title: '📝 Send Your Monthly Kirana Parchhi Online!',
    message: 'No time to search? Just type your list or upload a photo — we pack & deliver in 20 mins.',
    cta_label: 'Send Parchhi',
    cta_action: 'parchhi',
  },
];

export default function BroadcastTab({ adminPin, categories }) {
  const [form, setForm] = useState({
    title: '',
    message: '',
    type: 'event',
    image_url: '',
    cta_label: 'Shop Now',
    cta_action: 'home',
  });
  const [broadcasts, setBroadcasts] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [sending, setSending] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [toast, setToast] = useState('');
  const [err, setErr] = useState('');

  const loadHistory = useCallback(async () => {
    try {
      const list = await apiFetch('/admin/notifications', { adminPin });
      setBroadcasts(list);
    } catch (_) {}
  }, [adminPin]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  async function handleImageFile(file) {
    if (!file) return;
    setUploading(true);
    try {
      const res = await uploadFiles([file]);
      setForm((prev) => ({ ...prev, image_url: res.files[0].url }));
    } catch (e) {
      setErr(e.message);
    } finally {
      setUploading(false);
    }
  }

  async function handlePaste(e) {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (const item of items) {
      if (item.type.startsWith('image/')) {
        e.preventDefault();
        const file = item.getAsFile();
        if (!file) return;
        const reader = new FileReader();
        reader.onload = async () => {
          setUploading(true);
          try {
            const res = await uploadBase64Image(reader.result, 'poster');
            setForm((prev) => ({ ...prev, image_url: res.url }));
          } finally {
            setUploading(false);
          }
        };
        reader.readAsDataURL(file);
        break;
      }
    }
  }

  async function handleSendBroadcast(e) {
    e.preventDefault();
    setErr('');
    setSending(true);
    try {
      const created = await apiFetch('/admin/notifications/broadcast', {
        method: 'POST',
        adminPin,
        body: form,
      });
      setBroadcasts((prev) => [created, ...prev]);
      setToast('🚀 Notification broadcasted live to ALL users & devices!');
      setTimeout(() => setToast(''), 4000);
      setForm({ title: '', message: '', type: 'event', image_url: '', cta_label: 'Shop Now', cta_action: 'home' });
    } catch (e) {
      setErr(e.message);
    } finally {
      setSending(false);
    }
  }

  async function handleDelete(id) {
    setDeletingId(id);
    try {
      await apiFetch(`/admin/notifications/${id}`, { method: 'DELETE', adminPin });
      setBroadcasts((prev) => prev.filter((b) => b.id !== id));
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="space-y-5">
      {toast && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-800 font-bold text-sm flex items-center gap-2">
          <CheckCircle2 className="w-5 h-5 text-emerald-600" /> {toast}
        </div>
      )}
      {err && <div className="p-3 rounded-xl bg-rose-50 text-rose-700 text-xs font-bold">{err}</div>}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Composer */}
        <form
          onSubmit={handleSendBroadcast}
          onPaste={handlePaste}
          className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 space-y-4"
        >
          <div>
            <h3 className="font-black text-slate-900 text-base flex items-center gap-2">
              <Megaphone className="w-4 h-4 text-[#013d35]" /> 1-Click Broadcast Event / Offer / Poster
            </h3>
            <p className="text-xs text-slate-500">
              Send an instant rich notification (with poster image!) to every customer’s screen, notification bell, and device tray.
            </p>
          </div>

          {/* Quick Templates */}
          <div className="flex flex-wrap gap-1.5">
            {PRESET_TEMPLATES.map((tpl) => (
              <button
                type="button"
                key={tpl.label}
                onClick={() =>
                  setForm((prev) => ({
                    ...prev,
                    title: tpl.title,
                    message: tpl.message,
                    type: tpl.type,
                    cta_label: tpl.cta_label,
                    cta_action: tpl.cta_action,
                  }))
                }
                className="px-3 py-1 rounded-full bg-slate-100 hover:bg-[#e9f8d5] text-slate-700 hover:text-[#013d35] text-xs font-bold cursor-pointer"
              >
                {tpl.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div className="sm:col-span-2">
              <label className="font-bold text-slate-700 block mb-1">Notification Title *</label>
              <input
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="e.g. 🎉 Sunday Special Offer — 15% OFF!"
                className="w-full px-3 py-2.5 text-sm border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="font-bold text-slate-700 block mb-1">Badge Type</label>
              <select
                value={form.type}
                onChange={(e) => setForm({ ...form, type: e.target.value })}
                className="w-full px-3 py-2.5 text-sm border border-slate-200 rounded-xl bg-white"
              >
                <option value="event">🎉 Store Event</option>
                <option value="offer">🔥 Hot Offer</option>
                <option value="info">📢 Announcement</option>
              </select>
            </div>
          </div>

          <div className="text-xs">
            <label className="font-bold text-slate-700 block mb-1">Message *</label>
            <textarea
              required
              rows={3}
              value={form.message}
              onChange={(e) => setForm({ ...form, message: e.target.value })}
              placeholder="Write your announcement, discount details, or event info..."
              className="w-full p-3 text-sm border border-slate-200 rounded-xl"
            />
          </div>

          {/* Poster Upload */}
          <div className="space-y-2 text-xs">
            <label className="font-bold text-slate-700 block">Event Poster / Offer Image (Optional — Drop, Upload, or Ctrl+V)</label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <label className="flex items-center justify-center gap-2 p-3 border-2 border-dashed border-slate-300 hover:border-[#013d35] rounded-xl bg-slate-50 cursor-pointer font-bold text-slate-700">
                {uploading ? <Loader2 className="w-4 h-4 animate-spin text-[#013d35]" /> : <Upload className="w-4 h-4 text-[#013d35]" />}
                {uploading ? 'Uploading...' : form.image_url ? 'Change Poster Image' : 'Upload Poster / Photo'}
                <input type="file" accept="image/*" className="hidden" onChange={(e) => handleImageFile(e.target.files?.[0])} />
              </label>
              <input
                value={form.image_url}
                onChange={(e) => setForm({ ...form, image_url: e.target.value })}
                placeholder="Or paste Poster URL"
                className="px-3 py-2.5 border border-slate-200 rounded-xl"
              />
            </div>
          </div>

          {/* CTA Button Config */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div>
              <label className="font-bold text-slate-700 block mb-1">Action Button Text</label>
              <input
                value={form.cta_label}
                onChange={(e) => setForm({ ...form, cta_label: e.target.value })}
                placeholder="e.g. Shop Now"
                className="w-full px-3 py-2 border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="font-bold text-slate-700 block mb-1">When User Taps Notification</label>
              <select
                value={form.cta_action}
                onChange={(e) => setForm({ ...form, cta_action: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white"
              >
                <option value="home">Open Home Storefront</option>
                <option value="categories">Open All Categories</option>
                <option value="parchhi">Open Kirana Parchhi</option>
                {categories.map((c) => (
                  <option key={c.id} value={`category:${c.slug}`}>
                    Open Category: {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <button
            type="submit"
            disabled={sending}
            className="w-full py-3.5 rounded-full bg-[#013d35] hover:bg-[#012d27] text-[#a6e75b] font-black text-sm flex items-center justify-center gap-2 shadow-lg cursor-pointer disabled:opacity-75"
          >
            {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            {sending ? 'Broadcasting Live...' : '🚀 Send to All Customers Now (1 Click)'}
          </button>
        </form>

        {/* Right: Live Preview + History */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <div className="text-xs font-extrabold text-slate-500 uppercase tracking-wider">
              Live Preview on Customer Phone
            </div>
            <div className="rounded-3xl border-2 border-[#013d35] overflow-hidden shadow-lg bg-white">
              {form.image_url ? (
                <img src={form.image_url} alt="Poster preview" className="w-full h-36 object-cover border-b" />
              ) : (
                <div className="h-16 bg-[#f6f7f6] flex items-center justify-center text-slate-400 text-xs gap-1.5">
                  <ImageIcon className="w-4 h-4" /> Optional Poster Image Appears Here
                </div>
              )}
              <div className="p-4 space-y-2">
                <div className="font-black text-sm text-[#013d35]">
                  {form.title || '🎉 Your Notification Title'}
                </div>
                <p className="text-xs text-slate-600">
                  {form.message || 'Your custom offer, festival poster, or store update message will appear live here.'}
                </p>
                {form.cta_label && (
                  <span className="inline-flex items-center gap-1 px-4 py-1.5 rounded-full bg-[#a6e75b] text-[#013d35] text-xs font-black">
                    <Sparkles className="w-3 h-3" /> {form.cta_label} →
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <h4 className="font-black text-sm text-slate-900">Sent Broadcasts ({broadcasts.length})</h4>
            {broadcasts.length === 0 ? (
              <p className="text-xs text-slate-400">No broadcasts sent yet.</p>
            ) : (
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {broadcasts.map((b) => (
                  <div key={b.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-start justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <div className="font-bold text-slate-900 truncate">{b.title}</div>
                      <div className="text-[11px] text-slate-500 line-clamp-2">{b.message}</div>
                      <div className="text-[10px] text-slate-400 mt-0.5">{b.created_at}</div>
                    </div>
                    <button
                      onClick={() => handleDelete(b.id)}
                      disabled={deletingId === b.id}
                      className="p-1 text-rose-500 hover:bg-rose-50 rounded cursor-pointer shrink-0 disabled:opacity-60"
                    >
                      {deletingId === b.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
