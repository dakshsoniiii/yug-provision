import React, { useState, useEffect } from 'react';
import {
  Camera,
  MapPin,
  Plus,
  Trash2,
  CheckCircle2,
  RotateCcw,
  LogOut,
  Edit3,
  Package,
  Store,
  FileText,
  MessageCircle,
  UserCheck,
  Loader2,
} from 'lucide-react';
import { apiFetch, uploadFiles } from '../api';

export default function AccountView({
  userBundle,
  areas,
  settings,
  onOpenAuth,
  onBundleUpdated,
  onLogout,
  onRepeatOrder,
  onPayOrder,
  onOpenInvoice,
  onOpenParchhi,
  onNavigate,
}) {
  const user = userBundle?.user;
  const addresses = userBundle?.addresses || [];
  const orders = userBundle?.orders || [];

  const [editingProfile, setEditingProfile] = useState(false);
  const [profileForm, setProfileForm] = useState({
    name: user?.name || '',
    phone: user?.phone || '',
    email: user?.email || '',
    avatar_url: user?.avatar_url || '',
    new_password: '',
  });
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const [showAddAddress, setShowAddAddress] = useState(false);
  const [addrForm, setAddrForm] = useState({
    label: 'Home',
    area: areas[0]?.name || 'Main Market & Jawahar Marg',
    address: '',
    landmark: '',
    is_default: true,
  });

  useEffect(() => {
    if (user) {
      setProfileForm({
        name: user.name || '',
        phone: user.phone || '',
        email: user.email || '',
        avatar_url: user.avatar_url || '',
        new_password: '',
      });
    }
  }, [user]);

  function flash(text) {
    setMsg(text);
    setErr('');
    setTimeout(() => setMsg(''), 3000);
  }

  async function handleAvatarUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingAvatar(true);
    try {
      const res = await uploadFiles([file]);
      const url = res.files[0].url;
      const updated = await apiFetch('/auth/profile', {
        method: 'PUT',
        body: { avatar_url: url },
      });
      onBundleUpdated(updated);
      flash('Profile picture updated!');
    } catch (error) {
      setErr(error.message);
    } finally {
      setUploadingAvatar(false);
    }
  }

  async function handleSaveProfile(e) {
    e.preventDefault();
    setSavingProfile(true);
    setErr('');
    try {
      const updated = await apiFetch('/auth/profile', {
        method: 'PUT',
        body: profileForm,
      });
      onBundleUpdated(updated);
      setEditingProfile(false);
      flash('Profile details saved!');
    } catch (error) {
      setErr(error.message);
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleAddAddress(e) {
    e.preventDefault();
    setErr('');
    try {
      const updated = await apiFetch('/auth/addresses', {
        method: 'POST',
        body: addrForm,
      });
      onBundleUpdated(updated);
      setShowAddAddress(false);
      setAddrForm({ label: 'Home', area: areas[0]?.name || '', address: '', landmark: '', is_default: false });
      flash('Address saved!');
    } catch (error) {
      setErr(error.message);
    }
  }

  async function handleSetDefault(id) {
    const updated = await apiFetch(`/auth/addresses/${id}/default`, { method: 'PATCH' });
    onBundleUpdated(updated);
    flash('Default address updated!');
  }

  async function handleDeleteAddress(id) {
    const updated = await apiFetch(`/auth/addresses/${id}`, { method: 'DELETE' });
    onBundleUpdated(updated);
  }

  if (!user) {
    return (
      <main className="flex-1 max-w-2xl w-full mx-auto px-4 py-6 space-y-5">
        <div className="bg-white rounded-3xl border border-[#e8e8ed] p-6 sm:p-8 text-center space-y-4 shadow-xs">
          <div className="w-16 h-16 rounded-full bg-[#e9f8d5] text-[#013d35] flex items-center justify-center mx-auto">
            <UserCheck className="w-8 h-8" />
          </div>
          <div>
            <h2 className="font-black text-xl text-[#0b221e]">Sign In / Create Account</h2>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              Create your Yug Provision account to place orders, save Jobat delivery addresses, upload your profile photo & view full order history.
            </p>
          </div>
          <button
            onClick={() => onOpenAuth('Sign in or create account to manage your profile & orders')}
            className="w-full sm:w-auto px-8 py-3.5 rounded-full bg-[#a6e75b] hover:bg-[#95db45] text-[#013d35] font-black text-sm shadow-md cursor-pointer"
          >
            Login / Sign Up Now
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            onClick={onOpenParchhi}
            className="p-4 rounded-2xl bg-white border border-[#e8e8ed] text-left flex items-center gap-3 cursor-pointer"
          >
            <div className="w-10 h-10 rounded-xl bg-orange-50 text-[#ff5200] flex items-center justify-center">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <div className="font-extrabold text-sm">Send Kirana Parchhi</div>
              <div className="text-xs text-[#686b78]">Type or upload list photo</div>
            </div>
          </button>

          <button
            onClick={() => onNavigate && onNavigate('contact')}
            className="p-4 rounded-2xl bg-[#013d35] text-white text-left flex items-center gap-3 cursor-pointer"
          >
            <div className="w-10 h-10 rounded-xl bg-[#a6e75b] text-[#013d35] flex items-center justify-center">
              <Store className="w-5 h-5" />
            </div>
            <div>
              <div className="font-extrabold text-sm">Contact Yug Provision</div>
              <div className="text-xs text-emerald-100/80">Help, bulk orders & Jobat support</div>
            </div>
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="flex-1 max-w-4xl w-full mx-auto px-3 sm:px-4 py-4 sm:py-6 space-y-5">
      {msg && (
        <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-[#1ba672]" /> {msg}
        </div>
      )}
      {err && (
        <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">{err}</div>
      )}

      {/* Profile Header Card with PP Upload */}
      <section className="bg-white rounded-3xl border border-[#e8e8ed] p-5 shadow-2xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <label className="relative cursor-pointer group shrink-0">
              <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full overflow-hidden bg-[#013d35] text-[#a6e75b] flex items-center justify-center font-black text-2xl border-2 border-[#a6e75b] shadow-md">
                {user.avatar_url ? (
                  <img src={user.avatar_url} alt={user.name} className="w-full h-full object-cover" />
                ) : (
                  user.name?.[0]?.toUpperCase() || 'Y'
                )}
              </div>
              <span className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-[#02060c] text-white flex items-center justify-center border-2 border-white shadow">
                <Camera className="w-3.5 h-3.5" />
              </span>
              <input type="file" accept="image/*" className="hidden" onChange={handleAvatarUpload} />
            </label>

            <div>
              <h2 className="font-black text-lg sm:text-xl text-[#02060c]">{user.name}</h2>
              <p className="text-xs sm:text-sm font-semibold text-[#686b78]">+91 {user.phone}</p>
              <p className="text-xs text-[#686b78]">{user.email || 'No email added yet'}</p>
              {uploadingAvatar && <span className="text-[11px] text-[#ff5200] font-bold">Uploading photo...</span>}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setEditingProfile(!editingProfile)}
              className="px-3.5 py-2 rounded-xl border border-[#e8e8ed] hover:bg-[#f4f5f7] text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
            >
              <Edit3 className="w-3.5 h-3.5 text-[#ff5200]" /> Edit Profile
            </button>
            <button
              onClick={onLogout}
              className="px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" /> Logout
            </button>
            <button
              type="button"
              disabled={deletingAccount}
              onClick={async () => {
                if (!confirm('Permanently delete your Yug Provision account, saved addresses, cart, wishlist & personal data? This cannot be undone.')) return;
                setDeletingAccount(true);
                try {
                  await apiFetch('/auth/account', { method: 'DELETE' });
                  onLogout();
                } catch (e) {
                  setErr(e.message);
                } finally {
                  setDeletingAccount(false);
                }
              }}
              className="px-3.5 py-2 rounded-xl border border-rose-200 hover:bg-rose-600 hover:text-white text-rose-700 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer transition disabled:opacity-70"
            >
              {deletingAccount ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
              {deletingAccount ? 'Deleting...' : 'Delete My Account'}
            </button>
          </div>
        </div>

        {editingProfile && (
          <form onSubmit={handleSaveProfile} className="pt-4 border-t border-[#f0f0f5] grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div>
              <label className="font-bold text-[#686b78] block mb-1">Full Name</label>
              <input
                required
                value={profileForm.name}
                onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
                className="w-full px-3 py-2.5 border border-[#e8e8ed] rounded-xl text-sm"
              />
            </div>
            <div>
              <label className="font-bold text-[#686b78] block mb-1">Mobile Number</label>
              <input
                required
                maxLength={10}
                value={profileForm.phone}
                onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value.replace(/\D/g, '') })}
                className="w-full px-3 py-2.5 border border-[#e8e8ed] rounded-xl text-sm"
              />
            </div>
            <div>
              <label className="font-bold text-[#686b78] block mb-1">Email Address</label>
              <input
                type="email"
                value={profileForm.email}
                onChange={(e) => setProfileForm({ ...profileForm, email: e.target.value })}
                placeholder="name@example.com"
                className="w-full px-3 py-2.5 border border-[#e8e8ed] rounded-xl text-sm"
              />
            </div>
            <div>
              <label className="font-bold text-[#686b78] block mb-1">New Password (Optional)</label>
              <input
                type="password"
                value={profileForm.new_password}
                onChange={(e) => setProfileForm({ ...profileForm, new_password: e.target.value })}
                placeholder="Leave blank to keep current"
                className="w-full px-3 py-2.5 border border-[#e8e8ed] rounded-xl text-sm"
              />
            </div>
            <div className="sm:col-span-2 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingProfile(false)}
                className="px-4 py-2 rounded-xl border border-[#e8e8ed] font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingProfile}
                className="px-5 py-2 rounded-xl bg-[#ff5200] text-white font-extrabold cursor-pointer disabled:opacity-70 flex items-center gap-1.5"
              >
                {savingProfile && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                {savingProfile ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        )}
      </section>

      {/* Saved Addresses Section */}
      <section className="bg-white rounded-3xl border border-[#e8e8ed] p-5 shadow-2xs space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-black text-base text-[#02060c] flex items-center gap-2">
            <MapPin className="w-4 h-4 text-[#ff5200]" /> Saved Addresses ({addresses.length})
          </h3>
          <button
            onClick={() => setShowAddAddress(!showAddAddress)}
            className="px-3 py-1.5 rounded-xl bg-orange-50 text-[#ff5200] font-extrabold text-xs flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Add Address
          </button>
        </div>

        {showAddAddress && (
          <form onSubmit={handleAddAddress} className="p-4 rounded-2xl bg-[#f4f5f7] space-y-3 text-xs">
            <div className="flex gap-2">
              {['Home', 'Shop / Office', 'Other'].map((lbl) => (
                <button
                  type="button"
                  key={lbl}
                  onClick={() => setAddrForm({ ...addrForm, label: lbl })}
                  className={`px-3 py-1.5 rounded-xl font-bold cursor-pointer ${
                    addrForm.label === lbl ? 'bg-[#02060c] text-white' : 'bg-white text-[#686b78]'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
            <select
              value={addrForm.area}
              onChange={(e) => setAddrForm({ ...addrForm, area: e.target.value })}
              className="w-full px-3 py-2.5 rounded-xl bg-white border border-[#e8e8ed] font-semibold"
            >
              {areas.map((a) => (
                <option key={a.id} value={a.name}>{a.name} ({a.eta})</option>
              ))}
            </select>
            <input
              required
              value={addrForm.address}
              onChange={(e) => setAddrForm({ ...addrForm, address: e.target.value })}
              placeholder="House / Shop No. & Street *"
              className="w-full px-3 py-2.5 rounded-xl bg-white border border-[#e8e8ed]"
            />
            <input
              value={addrForm.landmark}
              onChange={(e) => setAddrForm({ ...addrForm, landmark: e.target.value })}
              placeholder="Nearby Landmark (Optional)"
              className="w-full px-3 py-2.5 rounded-xl bg-white border border-[#e8e8ed]"
            />
            <button type="submit" className="w-full py-2.5 rounded-xl bg-[#1ba672] text-white font-black cursor-pointer">
              Save Address
            </button>
          </form>
        )}

        {addresses.length === 0 ? (
          <p className="text-xs text-[#686b78]">No saved addresses yet. Add your Home or Shop address for 1-tap checkout!</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {addresses.map((ad) => (
              <div
                key={ad.id}
                className={`p-3.5 rounded-2xl border space-y-1.5 ${
                  ad.is_default ? 'border-[#1ba672] bg-emerald-50/40' : 'border-[#e8e8ed] bg-white'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-extrabold text-xs text-[#02060c] flex items-center gap-1.5">
                    {ad.label}
                    {ad.is_default === 1 && (
                      <span className="px-2 py-0.5 rounded-full bg-[#1ba672] text-white text-[9px] font-black">
                        DEFAULT
                      </span>
                    )}
                  </span>
                  <div className="flex items-center gap-2">
                    {!ad.is_default && (
                      <button
                        onClick={() => handleSetDefault(ad.id)}
                        className="text-[11px] font-bold text-[#ff5200] hover:underline cursor-pointer"
                      >
                        Set Default
                      </button>
                    )}
                    <button
                      onClick={() => handleDeleteAddress(ad.id)}
                      className="text-slate-400 hover:text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <p className="text-xs text-[#02060c] font-semibold">{ad.address}</p>
                <p className="text-[11px] text-[#686b78]">{ad.area}{ad.landmark ? ` • ${ad.landmark}` : ''}</p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Order History Section */}
      <section className="bg-white rounded-3xl border border-[#e8e8ed] p-5 shadow-2xs space-y-4">
        <h3 className="font-black text-base text-[#02060c] flex items-center gap-2">
          <Package className="w-4 h-4 text-[#ff5200]" /> Order History ({orders.length})
        </h3>

        {orders.length === 0 ? (
          <p className="text-xs text-[#686b78]">You haven't placed any orders yet. Start shopping from Home!</p>
        ) : (
          <div className="space-y-3">
            {orders.map((ord) => {
              const isPaid = String(ord.payment_status || '').startsWith('Paid');
              const canPay = ord.total > 0 && !isPaid && ord.status !== 'Cancelled';
              return (
              <div key={ord.id} className="p-4 rounded-2xl border border-[#e8e8ed] bg-[#f9f9fb] space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-black text-sm text-[#02060c]">#{ord.order_number}</span>
                    {ord.fulfillment_type === 'pickup' && (
                      <span className="px-2 py-0.5 rounded-full bg-[#e9f8d5] text-[#013d35] text-[10px] font-black">
                        🏪 STORE PICKUP
                      </span>
                    )}
                    {ord.order_type === 'parchhi' && (
                      <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-black">
                        📝 PARCHHI
                      </span>
                    )}
                    <span className="text-[11px] text-[#686b78]">{ord.created_at}</span>
                  </div>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-extrabold ${
                      ord.status === 'Delivered'
                        ? 'bg-emerald-100 text-emerald-700'
                        : ord.status === 'Cancelled'
                        ? 'bg-rose-100 text-rose-700'
                        : 'bg-[#013d35] text-[#a6e75b]'
                    }`}
                  >
                    {ord.status}
                  </span>
                </div>

                {ord.order_type === 'parchhi' && (
                  <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-slate-700">
                    <div className="font-bold text-amber-900 mb-0.5">Kirana Parchhi List:</div>
                    {ord.parchhi_text && <pre className="whitespace-pre-wrap font-sans">{ord.parchhi_text}</pre>}
                    {ord.total === 0 && (
                      <div className="text-[11px] font-bold text-amber-700 mt-1">
                        ⏳ Waiting for Yug Provision to confirm bill amount...
                      </div>
                    )}
                  </div>
                )}

                {ord.items?.length > 0 && (
                  <div className="text-xs text-[#686b78] space-y-0.5">
                    {ord.items.map((it) => (
                      <div key={it.id} className="flex justify-between">
                        <span>{it.product_name} ({it.unit}) × {it.qty}</span>
                        <span className="font-bold text-[#02060c]">₹{it.price * it.qty}</span>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#e8e8ed]">
                  <div className="font-black text-sm text-[#02060c]">
                    {ord.total > 0 ? (
                      <>
                        Total: ₹{ord.total}{' '}
                        <span className={`text-xs font-bold ${isPaid ? 'text-emerald-700' : 'text-amber-700'}`}>
                          • {ord.payment_status}
                        </span>
                      </>
                    ) : (
                      <span className="text-xs font-bold text-amber-700">Bill Pending</span>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {canPay && onPayOrder && (
                      <button
                        onClick={() => onPayOrder(ord)}
                        className="px-4 py-1.5 rounded-full bg-[#a6e75b] hover:bg-[#95db45] text-[#013d35] text-xs font-black cursor-pointer shadow-xs"
                      >
                        💳 Pay ₹{ord.total} Now
                      </button>
                    )}
                    {onOpenInvoice && (
                      <button
                        onClick={() => onOpenInvoice(ord)}
                        className="px-3.5 py-1.5 rounded-full border border-[#e8e8ed] bg-white hover:bg-slate-100 text-[#0b221e] text-xs font-extrabold cursor-pointer"
                      >
                        🧾 Invoice
                      </button>
                    )}
                    {ord.items?.length > 0 && (
                      <button
                        onClick={() => onRepeatOrder(ord.items)}
                        className="px-3.5 py-1.5 rounded-full bg-[#013d35] text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" /> Repeat Order
                      </button>
                    )}
                  </div>
                </div>
              </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Quick Actions Footer */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <a
          href={`https://wa.me/${(settings.whatsapp || '').replace(/\D/g, '')}`}
          target="_blank"
          rel="noreferrer"
          className="p-4 rounded-2xl bg-white border border-[#e8e8ed] flex items-center gap-3"
        >
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-[#1ba672] flex items-center justify-center">
            <MessageCircle className="w-5 h-5" />
          </div>
          <div>
            <div className="font-extrabold text-sm">WhatsApp Store Support</div>
            <div className="text-xs text-[#686b78]">Chat with Yug Provision Jobat</div>
          </div>
        </a>

        <button
          onClick={() => onNavigate && onNavigate('contact')}
          className="p-4 rounded-2xl bg-[#013d35] text-white flex items-center gap-3 text-left cursor-pointer"
        >
          <div className="w-10 h-10 rounded-xl bg-[#a6e75b] text-[#013d35] flex items-center justify-center">
            <Store className="w-5 h-5" />
          </div>
          <div>
            <div className="font-extrabold text-sm">Need Help or Bulk Rashan?</div>
            <div className="text-xs text-emerald-100/80">Contact Yug Provision Jobat</div>
          </div>
        </button>
      </div>
    </main>
  );
}
