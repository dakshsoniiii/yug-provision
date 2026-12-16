import React, { useState, useEffect, useCallback } from 'react';
import {
  Lock,
  ArrowLeft,
  Package,
  Zap,
  ShoppingBag,
  Settings,
  RefreshCw,
  Printer,
  MessageCircle,
  Trash2,
  Search,
  Power,
  LogOut,
  Receipt,
  BarChart3,
  TrendingUp,
  Mail,
  Megaphone,
  Loader2,
  Layers,
  Plus,
  Pencil,
  Check,
  X,
} from 'lucide-react';
import { apiFetch } from '../api';
import FastProductUploader from './FastProductUploader';
import PosBillingTab from './PosBillingTab';
import ProductThumb from './ProductThumb';
import BrandLogo from './BrandLogo';
import InvoiceModal from './InvoiceModal';
import BroadcastTab from './BroadcastTab';

const ORDER_STATUSES = ['All', 'Placed', 'Packing', 'Ready for Pickup', 'Out for Delivery', 'Delivered', 'Cancelled'];

export default function AdminPanel({ settings, categories, subcategories = [], areas, coupons, onBackToStore, onRefreshStore }) {
  const [pin, setPin] = useState(() => sessionStorage.getItem('yug_admin_pin') || '');
  const [pinInput, setPinInput] = useState('');
  const [authError, setAuthError] = useState('');
  const [tab, setTab] = useState('upload'); // 'upload' | 'pos' | 'orders' | 'catalog' | 'categories' | 'analytics' | 'settings'

  const [stats, setStats] = useState(null);
  const [analytics, setAnalytics] = useState(null);
  const [orders, setOrders] = useState([]);
  const [orderFilter, setOrderFilter] = useState('All');
  const [adminProducts, setAdminProducts] = useState([]);
  const [catalogSearch, setCatalogSearch] = useState('');
  const [catalogCat, setCatalogCat] = useState('all');
  const [catalogSubcat, setCatalogSubcat] = useState('all');
  const [bulkSubcatTarget, setBulkSubcatTarget] = useState('');
  const [selectedProdIds, setSelectedProdIds] = useState([]);
  const [messages, setMessages] = useState([]);

  // Categories & Subcategories Manager state
  const [selectedParentCat, setSelectedParentCat] = useState(() => categories[0]?.slug || 'snacks-biscuits');
  const [newCatForm, setNewCatForm] = useState({ name: '', name_hi: '', icon: '🛒', sort_order: '99' });
  const [editingCat, setEditingCat] = useState(null);
  const [newSubcatForm, setNewSubcatForm] = useState({ name: '', name_hi: '', icon: '🏷️', sort_order: '10' });
  const [editingSubcat, setEditingSubcat] = useState(null);

  const [settingsForm, setSettingsForm] = useState({ ...settings, admin_pin: '' });
  const [newArea, setNewArea] = useState({ name: '', eta: '20-30 mins', fee: '0', min_order: '99' });
  const [editingArea, setEditingArea] = useState(null);
  const [newCoupon, setNewCoupon] = useState({ code: '', type: 'flat', value: '', min_order: '299', description: '' });
  const [printOrder, setPrintOrder] = useState(null);
  const [statusMsg, setStatusMsg] = useState('');
  const [pendingWaAlert, setPendingWaAlert] = useState(null);
  const [parchhiBills, setParchhiBills] = useState({});
  const [busyKey, setBusyKey] = useState('');

  async function withBusy(key, fn) {
    setBusyKey(key);
    try {
      return await fn();
    } finally {
      setBusyKey((cur) => (cur === key ? '' : cur));
    }
  }

  const loadAdminData = useCallback(async (activePin) => {
    if (!activePin) return;
    try {
      const [st, ord, prods, ana, msgs] = await Promise.all([
        apiFetch('/admin/stats', { adminPin: activePin }),
        apiFetch('/admin/orders', { adminPin: activePin }),
        apiFetch('/products?includeInactive=1'),
        apiFetch('/admin/analytics', { adminPin: activePin }),
        apiFetch('/admin/messages', { adminPin: activePin }).catch(() => []),
      ]);
      setStats(st);
      setOrders(ord);
      setAdminProducts(prods);
      setAnalytics(ana);
      setMessages(msgs);
    } catch (err) {
      if (err.message.includes('Invalid Admin PIN')) {
        sessionStorage.removeItem('yug_admin_pin');
        setPin('');
      }
    }
  }, []);

  useEffect(() => {
    if (!pin) return;
    loadAdminData(pin);
    const interval = setInterval(() => {
      if (!document.hidden) loadAdminData(pin);
    }, 45000);
    return () => clearInterval(interval);
  }, [pin, loadAdminData]);

  useEffect(() => {
    setSettingsForm((prev) => ({ ...settings, admin_pin: prev.admin_pin || '' }));
  }, [settings]);

  async function handleLogin(e) {
    e.preventDefault();
    setAuthError('');
    await withBusy('login', async () => {
      try {
        await apiFetch('/admin/login', { method: 'POST', body: { pin: pinInput } });
        sessionStorage.setItem('yug_admin_pin', pinInput);
        setPin(pinInput);
      } catch (err) {
        setAuthError(err.message);
      }
    });
  }

  function flash(msg) {
    setStatusMsg(msg);
    setTimeout(() => setStatusMsg(''), 3200);
  }

  async function handleToggleStoreOpen() {
    await withBusy('store-toggle', async () => {
      const nextVal = settings.store_open === '0' ? '1' : '0';
      await apiFetch('/admin/settings', {
        method: 'PUT',
        adminPin: pin,
        body: { store_open: nextVal },
      });
      onRefreshStore();
      flash(nextVal === '1' ? 'Store is now OPEN' : 'Store marked CLOSED');
    });
  }

  async function handleOrderUpdate(orderId, patch, actionKey = '') {
    await withBusy(actionKey || `order-${orderId}`, async () => {
      const updated = await apiFetch(`/admin/orders/${orderId}`, {
        method: 'PATCH',
        adminPin: pin,
        body: patch,
      });
      setOrders((prev) => prev.map((o) => (o.id === orderId ? updated : o)));
      loadAdminData(pin);
      if (updated.wa_notification) {
        if (updated.wa_notification.autoDispatched) {
          flash(`Order #${updated.order_number} updated & WhatsApp sent automatically!`);
        } else {
          setPendingWaAlert({
            orderNumber: updated.order_number,
            customerName: updated.customer_name,
            ...updated.wa_notification,
          });
          flash(`Order #${updated.order_number} updated! Tap WhatsApp Alert below to notify.`);
        }
      } else {
        flash(`Order #${updated.order_number} updated!`);
      }
    });
  }

  async function handleInlineProductPatch(id, patch, actionKey = '') {
    await withBusy(actionKey || `prod-${id}`, async () => {
      const updated = await apiFetch(`/admin/products/${id}`, {
        method: 'PATCH',
        adminPin: pin,
        body: patch,
      });
      setAdminProducts((prev) => prev.map((p) => (p.id === id ? updated : p)));
      onRefreshStore();
      flash(`Updated ${updated.name}`);
    });
  }

  async function handleBulkAdjust(payload, msg, actionKey = 'bulk-adjust') {
    await withBusy(actionKey, async () => {
      const res = await apiFetch('/admin/products/bulk-adjust', {
        method: 'POST',
        adminPin: pin,
        body: payload,
      });
      await loadAdminData(pin);
      onRefreshStore();
      flash(`${msg} (${res.updated} products updated)`);
    });
  }

  async function handleDeleteProduct(id, name) {
    if (!window.confirm(`Delete "${name}"? Its unused Cloudinary image will also be removed.`)) return;
    await withBusy(`prod-del-${id}`, async () => {
      const res = await apiFetch(`/admin/products/${id}`, { method: 'DELETE', adminPin: pin });
      setAdminProducts((prev) => prev.filter((p) => p.id !== id));
      setSelectedProdIds((prev) => prev.filter((x) => x !== id));
      onRefreshStore();
      loadAdminData(pin);
      flash(
        res.cloudinaryCleaned > 0
          ? `Deleted ${name} & freed ${res.cloudinaryCleaned} Cloudinary image`
          : `Deleted ${name}`
      );
    });
  }

  async function handleBulkDeleteProducts() {
    if (selectedProdIds.length === 0) return;
    if (!window.confirm(`Delete ${selectedProdIds.length} selected products permanently (including unused Cloudinary images)?`)) return;
    await withBusy('bulk-delete-prods', async () => {
      const res = await apiFetch('/admin/products/bulk-delete', {
        method: 'POST',
        adminPin: pin,
        body: { ids: selectedProdIds },
      });
      setSelectedProdIds([]);
      await loadAdminData(pin);
      onRefreshStore();
      flash(
        res.cloudinaryCleaned > 0
          ? `Deleted ${res.deleted} products & cleaned ${res.cloudinaryCleaned} Cloudinary images`
          : `Deleted ${res.deleted} selected products`
      );
    });
  }

  async function handleCreateCategory(e) {
    e.preventDefault();
    if (!newCatForm.name.trim()) return;
    await withBusy('add-cat', async () => {
      const created = await apiFetch('/admin/categories', { method: 'POST', adminPin: pin, body: newCatForm });
      setNewCatForm({ name: '', name_hi: '', icon: '🛒', sort_order: '99' });
      if (created?.slug) setSelectedParentCat(created.slug);
      onRefreshStore();
      flash(`Added category "${created.name}"`);
    });
  }

  async function handleSaveCategoryEdit(cat) {
    await withBusy(`edit-cat-${cat.id}`, async () => {
      await apiFetch(`/admin/categories/${cat.id}`, { method: 'PATCH', adminPin: pin, body: cat });
      setEditingCat(null);
      onRefreshStore();
      flash(`Updated category "${cat.name}"`);
    });
  }

  async function handleDeleteCategory(cat) {
    if (!window.confirm(`Delete category "${cat.name}" and its subcategories? Products will remain safe.`)) return;
    await withBusy(`del-cat-${cat.id}`, async () => {
      await apiFetch(`/admin/categories/${cat.id}`, { method: 'DELETE', adminPin: pin });
      onRefreshStore();
      flash(`Deleted category "${cat.name}"`);
    });
  }

  async function handleCreateSubcategory(e) {
    e.preventDefault();
    if (!selectedParentCat || !newSubcatForm.name.trim()) return;
    await withBusy('add-subcat', async () => {
      const created = await apiFetch('/admin/subcategories', {
        method: 'POST',
        adminPin: pin,
        body: { ...newSubcatForm, category_slug: selectedParentCat },
      });
      setNewSubcatForm({ name: '', name_hi: '', icon: '🏷️', sort_order: '10' });
      onRefreshStore();
      flash(`Added subcategory "${created.name}"`);
    });
  }

  async function handleSaveSubcategoryEdit(sc) {
    await withBusy(`edit-subcat-${sc.id}`, async () => {
      await apiFetch(`/admin/subcategories/${sc.id}`, { method: 'PATCH', adminPin: pin, body: sc });
      setEditingSubcat(null);
      onRefreshStore();
      flash(`Updated subcategory "${sc.name}"`);
    });
  }

  async function handleDeleteSubcategory(sc) {
    if (!window.confirm(`Delete subcategory "${sc.name}"? Products will keep their main category.`)) return;
    await withBusy(`del-subcat-${sc.id}`, async () => {
      await apiFetch(`/admin/subcategories/${sc.id}`, { method: 'DELETE', adminPin: pin });
      onRefreshStore();
      flash(`Deleted subcategory "${sc.name}"`);
    });
  }

  async function handleDeleteOrder(id, orderNumber) {
    if (!window.confirm(`Delete order #${orderNumber}?`)) return;
    await withBusy(`order-del-${id}`, async () => {
      await apiFetch(`/admin/orders/${id}`, { method: 'DELETE', adminPin: pin });
      setOrders((prev) => prev.filter((o) => o.id !== id));
      loadAdminData(pin);
      flash(`Deleted order #${orderNumber}`);
    });
  }

  async function handleClearCancelledOrders() {
    if (!window.confirm('Delete all Cancelled orders?')) return;
    await withBusy('clear-cancelled', async () => {
      const res = await apiFetch('/admin/orders/bulk-delete', {
        method: 'POST',
        adminPin: pin,
        body: { status: 'Cancelled' },
      });
      loadAdminData(pin);
      flash(`Deleted ${res.deleted} cancelled orders`);
    });
  }

  async function handleSaveSettings(e) {
    e.preventDefault();
    await withBusy('save-settings', async () => {
      const payload = { ...settingsForm };
      if (!payload.admin_pin) delete payload.admin_pin;
      await apiFetch('/admin/settings', { method: 'PUT', adminPin: pin, body: payload });
      if (payload.admin_pin) {
        sessionStorage.setItem('yug_admin_pin', payload.admin_pin);
        setPin(payload.admin_pin);
      }
      onRefreshStore();
      flash('Store Settings Saved!');
    });
  }

  async function handleAddArea(e) {
    e.preventDefault();
    await withBusy('add-area', async () => {
      await apiFetch('/admin/areas', { method: 'POST', adminPin: pin, body: newArea });
      setNewArea({ name: '', eta: '20-30 mins', fee: '0', min_order: '99' });
      onRefreshStore();
      flash('Delivery area added!');
    });
  }

  async function handleSaveAreaEdit(area) {
    await withBusy(`edit-area-${area.id}`, async () => {
      await apiFetch(`/admin/areas/${area.id}`, {
        method: 'PATCH',
        adminPin: pin,
        body: {
          name: area.name,
          eta: area.eta,
          fee: Number(area.fee) || 0,
          min_order: Number(area.min_order) || 0,
        },
      });
      setEditingArea(null);
      onRefreshStore();
      flash(`Updated ward "${area.name}"`);
    });
  }

  async function handleAddCoupon(e) {
    e.preventDefault();
    await withBusy('add-coupon', async () => {
      await apiFetch('/admin/coupons', { method: 'POST', adminPin: pin, body: newCoupon });
      setNewCoupon({ code: '', type: 'flat', value: '', min_order: '299', description: '' });
      onRefreshStore();
      flash('Coupon created!');
    });
  }

  // PIN Lock Screen
  if (!pin) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-950 via-emerald-950 to-slate-950 flex items-center justify-center p-4">
        <div className="bg-white rounded-3xl max-w-sm w-full p-7 shadow-2xl space-y-5">
          <div className="text-center space-y-2">
            <div className="w-14 h-14 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
              <Lock className="w-7 h-7" />
            </div>
            <h2 className="font-black text-xl text-slate-900">Yug Provision Store OS</h2>
            <p className="text-xs text-slate-500">
              Enter Shopkeeper PIN to access Fast Upload, Counter POS, Orders & Analytics.
              <br />
              <span className="inline-block mt-1.5 px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 font-extrabold">
                Default PIN: 1234
              </span>
            </p>
          </div>

          {authError && (
            <div className="p-2.5 rounded-xl bg-rose-50 text-rose-700 text-xs font-bold text-center">{authError}</div>
          )}

          <form onSubmit={handleLogin} className="space-y-3">
            <input
              type="password"
              autoFocus
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value)}
              placeholder="Enter Admin PIN"
              className="w-full px-4 py-3 text-center text-lg font-bold tracking-widest border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-500"
            />
            <button
              type="submit"
              disabled={busyKey === 'login'}
              className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-sm cursor-pointer shadow-lg shadow-emerald-600/20 disabled:opacity-75 flex items-center justify-center gap-2"
            >
              {busyKey === 'login' && <Loader2 className="w-4 h-4 animate-spin" />}
              {busyKey === 'login' ? 'Unlocking...' : 'Unlock Store OS'}
            </button>
          </form>

          <button
            onClick={onBackToStore}
            className="w-full py-2 text-xs font-bold text-slate-500 hover:text-slate-800 flex items-center justify-center gap-1 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Customer App
          </button>
        </div>
      </div>
    );
  }

  const filteredOrders = orders.filter((o) => orderFilter === 'All' || o.status === orderFilter);
  const filteredCatalog = adminProducts.filter((p) => {
    if (catalogCat !== 'all' && p.category_slug !== catalogCat) return false;
    if (catalogSubcat !== 'all' && (p.subcategory_slug || '') !== catalogSubcat) return false;
    if (catalogSearch.trim()) {
      const q = catalogSearch.toLowerCase();
      return `${p.name} ${p.name_hi} ${p.brand} ${p.subcategory_slug || ''}`.toLowerCase().includes(q);
    }
    return true;
  });

  const navItems = [
    { id: 'upload', icon: Zap, label: 'Fast Upload' },
    { id: 'pos', icon: Receipt, label: 'Counter POS' },
    { id: 'orders', icon: ShoppingBag, label: `Orders (${orders.length})` },
    { id: 'broadcast', icon: Megaphone, label: 'Broadcast Alerts' },
    { id: 'catalog', icon: Package, label: `Catalog (${adminProducts.length})` },
    { id: 'categories', icon: Layers, label: `Categories & Sub (${subcategories.length})` },
    { id: 'analytics', icon: BarChart3, label: 'Analytics & Khata' },
    { id: 'inbox', icon: Mail, label: `Inquiries (${messages.length})` },
    { id: 'settings', icon: Settings, label: 'Store Settings' },
  ];

  return (
    <div className="min-h-screen bg-[#f4f6f4] flex flex-col">
      {/* Executive Top Header */}
      <header className="bg-[#013d35] text-white sticky top-0 z-30 shadow-lg no-print">
        <div className="max-w-7xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              onClick={onBackToStore}
              className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" /> Storefront
            </button>
            <BrandLogo variant="dark" size="sm" showSub={false} />
            <span className="px-2 py-0.5 rounded-md bg-[#a6e75b] text-[#013d35] text-[10px] font-black uppercase">
              Private Admin OS
            </span>
          </div>

          <div className="flex items-center gap-2">
            {statusMsg && (
              <span className="px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300 text-xs font-bold">
                {statusMsg}
              </span>
            )}
            <button
              onClick={handleToggleStoreOpen}
              disabled={busyKey === 'store-toggle'}
              className={`px-3 py-1.5 rounded-xl text-xs font-extrabold flex items-center gap-1.5 cursor-pointer disabled:opacity-75 ${
                settings.store_open !== '0'
                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                  : 'bg-rose-600 hover:bg-rose-700 text-white'
              }`}
            >
              {busyKey === 'store-toggle' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Power className="w-3.5 h-3.5" />}
              {busyKey === 'store-toggle' ? 'Updating...' : settings.store_open !== '0' ? 'Store OPEN' : 'Store CLOSED'}
            </button>
            <button
              onClick={() => withBusy('refresh', () => loadAdminData(pin))}
              disabled={busyKey === 'refresh'}
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20 cursor-pointer disabled:opacity-75"
              title="Refresh"
            >
              <RefreshCw className={`w-4 h-4 ${busyKey === 'refresh' ? 'animate-spin' : ''}`} />
            </button>
            <button
              onClick={() => {
                sessionStorage.removeItem('yug_admin_pin');
                setPin('');
              }}
              className="p-2 rounded-xl bg-white/10 hover:bg-rose-600 cursor-pointer"
              title="Lock Admin"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      <div className="max-w-7xl w-full mx-auto px-4 py-5 space-y-5 no-print">
        {/* KPI Stats Strip */}
        {stats && (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-2xs">
              <div className="text-xs font-bold text-slate-500">Active / Pending Orders</div>
              <div className="text-2xl font-black text-amber-600 mt-1">{stats.pendingOrders}</div>
              <div className="text-[11px] text-slate-400">Today: {stats.todayOrders} orders</div>
            </div>
            <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-2xs">
              <div className="text-xs font-bold text-slate-500">Today's Revenue</div>
              <div className="text-2xl font-black text-emerald-700 mt-1">₹{stats.todayRevenue}</div>
              <div className="text-[11px] text-slate-400">Lifetime: ₹{stats.totalRevenue}</div>
            </div>
            <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-2xs">
              <div className="text-xs font-bold text-slate-500">Live Products</div>
              <div className="text-2xl font-black text-slate-900 mt-1">{stats.totalProducts}</div>
              <div className="text-[11px] text-slate-400">Ready for Jobat delivery</div>
            </div>
            <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-2xs">
              <div className="text-xs font-bold text-slate-500">Low / Sold Out</div>
              <div className="text-2xl font-black text-rose-600 mt-1">{stats.lowStock}</div>
              <div className="text-[11px] text-slate-400">{stats.outOfStock} out of stock</div>
            </div>
          </div>
        )}

        {/* Navigation Pills */}
        <div className="flex flex-wrap gap-1.5 bg-white p-2 rounded-2xl border border-slate-200 shadow-2xs">
          {navItems.map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-extrabold flex items-center gap-2 cursor-pointer ${
                  active ? 'bg-emerald-600 text-white shadow-sm' : 'bg-transparent text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* Instant Free WhatsApp Alert Banner after Status/Bill Change */}
        {pendingWaAlert && (
          <div className="p-3.5 rounded-2xl bg-green-50 border border-green-300 flex flex-wrap items-center justify-between gap-3 shadow-sm">
            <div className="text-xs text-green-950">
              <b>📲 WhatsApp Alert Ready for {pendingWaAlert.customerName} (#{pendingWaAlert.orderNumber})</b>
              <p className="text-[11px] text-green-800 line-clamp-1">{pendingWaAlert.wa_message}</p>
            </div>
            <div className="flex items-center gap-2">
              <a
                href={pendingWaAlert.wa_link}
                target="_blank"
                rel="noreferrer"
                onClick={() => setPendingWaAlert(null)}
                className="px-4 py-2 rounded-xl bg-green-600 hover:bg-green-700 text-white text-xs font-black flex items-center gap-1.5"
              >
                <MessageCircle className="w-4 h-4" /> Send on WhatsApp Now
              </a>
              <button onClick={() => setPendingWaAlert(null)} className="text-xs font-bold text-slate-500 px-2 cursor-pointer">
                Dismiss
              </button>
            </div>
          </div>
        )}

        {/* TAB 1: SUPER-FAST PRODUCT UPLOAD */}
        {tab === 'upload' && (
          <FastProductUploader
            adminPin={pin}
            categories={categories}
            subcategories={subcategories}
            onProductsAdded={() => {
              loadAdminData(pin);
              onRefreshStore();
            }}
          />
        )}

        {/* TAB 2: COUNTER / PHONE POS */}
        {tab === 'pos' && (
          <PosBillingTab
            adminPin={pin}
            products={adminProducts}
            onBillCreated={(order, shouldPrint) => {
              loadAdminData(pin);
              onRefreshStore();
              if (shouldPrint) {
                setPrintOrder(order);
              }
            }}
          />
        )}

        {/* TAB 3: LIVE ORDERS */}
        {tab === 'orders' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-2">
                {ORDER_STATUSES.map((st) => (
                  <button
                    key={st}
                    onClick={() => setOrderFilter(st)}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border cursor-pointer ${
                      orderFilter === st
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
              {orders.some((o) => o.status === 'Cancelled') && (
                <button
                  onClick={handleClearCancelledOrders}
                  disabled={busyKey === 'clear-cancelled'}
                  className="px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold flex items-center gap-1 cursor-pointer disabled:opacity-70"
                >
                  {busyKey === 'clear-cancelled' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                  {busyKey === 'clear-cancelled' ? 'Deleting...' : 'Delete Cancelled Orders'}
                </button>
              )}
            </div>

            {filteredOrders.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-slate-500 text-sm">
                No orders in "{orderFilter}" status yet.
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {filteredOrders.map((order) => (
                  <div key={order.id} className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3 shadow-2xs">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-black text-slate-900">#{order.order_number}</span>
                          {order.fulfillment_type === 'pickup' && (
                            <span className="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 text-[10px] font-black">
                              🏪 STORE PICKUP
                            </span>
                          )}
                          {order.order_type === 'parchhi' && (
                            <span className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-800 text-[10px] font-bold">
                              PARCHHI
                            </span>
                          )}
                          {order.order_type === 'pos' && (
                            <span className="px-2 py-0.5 rounded-md bg-blue-100 text-blue-800 text-[10px] font-bold">
                              COUNTER POS
                            </span>
                          )}
                          {order.payment_method === 'KHATA' && (
                            <span className="px-2 py-0.5 rounded-md bg-purple-100 text-purple-800 text-[10px] font-bold">
                              KHATA
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-500">{order.created_at}</p>
                      </div>
                      <select
                        value={order.status}
                        onChange={(e) => handleOrderUpdate(order.id, { status: e.target.value })}
                        className="px-2.5 py-1.5 rounded-xl text-xs font-bold border border-slate-200 bg-slate-50 cursor-pointer"
                      >
                        {ORDER_STATUSES.filter((s) => s !== 'All').map((s) => (
                          <option key={s} value={s}>{s}</option>
                        ))}
                      </select>
                    </div>

                    <div className="p-3 rounded-xl bg-slate-50 text-xs space-y-1">
                      <p><b>Customer:</b> {order.customer_name} • <a href={`tel:${order.customer_phone}`} className="text-emerald-700 underline">{order.customer_phone}</a></p>
                      <p><b>Address:</b> {order.address}{order.landmark ? ` (${order.landmark})` : ''}, <b>{order.area}</b></p>
                      <p><b>Slot:</b> {order.delivery_slot} • <b>Payment:</b> {order.payment_method} ({order.payment_status})</p>
                    </div>

                    {order.order_type === 'parchhi' ? (
                      <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 space-y-2 text-xs">
                        <div className="font-bold text-amber-900">Customer Parchhi List:</div>
                        {order.parchhi_text && <pre className="whitespace-pre-wrap font-sans text-slate-700">{order.parchhi_text}</pre>}
                        {order.parchhi_image && (
                          <a href={order.parchhi_image} target="_blank" rel="noreferrer">
                            <img src={order.parchhi_image} alt="Parchhi" className="h-28 rounded-lg border object-cover" />
                          </a>
                        )}
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <span className="font-bold">Set Bill ₹:</span>
                          <input
                            type="number"
                            min="1"
                            value={parchhiBills[order.id] !== undefined ? parchhiBills[order.id] : order.total || ''}
                            onChange={(e) => setParchhiBills((prev) => ({ ...prev, [order.id]: e.target.value }))}
                            placeholder="Enter bill ₹"
                            className="w-28 px-2.5 py-1.5 rounded-lg border border-amber-300 bg-white font-bold"
                          />
                          <button
                            type="button"
                            disabled={busyKey === `order-bill-${order.id}`}
                            onClick={() => {
                              const val = Number(parchhiBills[order.id] ?? order.total);
                              if (val > 0) handleOrderUpdate(order.id, { total: val }, `order-bill-${order.id}`);
                            }}
                            className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold cursor-pointer disabled:opacity-75 inline-flex items-center gap-1.5"
                          >
                            {busyKey === `order-bill-${order.id}` && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                            {busyKey === `order-bill-${order.id}` ? 'Saving...' : 'Save Bill & Notify'}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="divide-y divide-slate-100 max-h-36 overflow-y-auto text-xs">
                        {order.items?.map((it) => (
                          <div key={it.id} className="py-1.5 flex justify-between">
                            <span>{it.product_name} ({it.unit}) × <b>{it.qty}</b></span>
                            <span className="font-semibold">₹{it.price * it.qty}</span>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                      <div className="font-black text-base text-slate-900">Total: ₹{order.total}</div>
                      <div className="flex flex-wrap gap-1.5">
                        {order.status === 'Placed' && (
                          <button
                            disabled={busyKey === `order-act-${order.id}`}
                            onClick={() => handleOrderUpdate(order.id, { status: 'Packing' }, `order-act-${order.id}`)}
                            className="px-3 py-1.5 rounded-lg bg-amber-500 text-white text-xs font-bold cursor-pointer disabled:opacity-75 inline-flex items-center gap-1"
                          >
                            {busyKey === `order-act-${order.id}` && <Loader2 className="w-3 h-3 animate-spin" />}
                            {busyKey === `order-act-${order.id}` ? 'Updating...' : 'Accept & Pack'}
                          </button>
                        )}
                        {order.status === 'Packing' && order.fulfillment_type === 'pickup' && (
                          <button
                            disabled={busyKey === `order-act-${order.id}`}
                            onClick={() => handleOrderUpdate(order.id, { status: 'Ready for Pickup' }, `order-act-${order.id}`)}
                            className="px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-bold cursor-pointer disabled:opacity-75 inline-flex items-center gap-1"
                          >
                            {busyKey === `order-act-${order.id}` && <Loader2 className="w-3 h-3 animate-spin" />}
                            {busyKey === `order-act-${order.id}` ? 'Updating...' : 'Ready for Pickup'}
                          </button>
                        )}
                        {order.status === 'Packing' && order.fulfillment_type !== 'pickup' && (
                          <button
                            disabled={busyKey === `order-act-${order.id}`}
                            onClick={() => handleOrderUpdate(order.id, { status: 'Out for Delivery' }, `order-act-${order.id}`)}
                            className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-bold cursor-pointer disabled:opacity-75 inline-flex items-center gap-1"
                          >
                            {busyKey === `order-act-${order.id}` && <Loader2 className="w-3 h-3 animate-spin" />}
                            {busyKey === `order-act-${order.id}` ? 'Updating...' : 'Send Delivery'}
                          </button>
                        )}
                        {(order.status === 'Out for Delivery' || order.status === 'Ready for Pickup') && (
                          <button
                            disabled={busyKey === `order-act-${order.id}`}
                            onClick={() => handleOrderUpdate(order.id, { status: 'Delivered', payment_status: 'Paid' }, `order-act-${order.id}`)}
                            className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold cursor-pointer disabled:opacity-75 inline-flex items-center gap-1"
                          >
                            {busyKey === `order-act-${order.id}` && <Loader2 className="w-3 h-3 animate-spin" />}
                            {busyKey === `order-act-${order.id}` ? 'Saving...' : order.fulfillment_type === 'pickup' ? 'Mark Picked Up' : 'Mark Delivered'}
                          </button>
                        )}
                        <a
                          href={`https://wa.me/91${order.customer_phone.replace(/\D/g, '').slice(-10)}?text=${encodeURIComponent(
                            `Namaste ${order.customer_name}! Your Yug Provision order #${order.order_number} (₹${order.total}) status is now: *${order.status}*.`
                          )}`}
                          target="_blank"
                          rel="noreferrer"
                          className="p-1.5 rounded-lg bg-green-100 text-green-700 hover:bg-green-200"
                        >
                          <MessageCircle className="w-4 h-4" />
                        </a>
                        <button
                          onClick={() => setPrintOrder(order)}
                          className="p-1.5 rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200 cursor-pointer"
                          title="View / Download / Print Invoice"
                        >
                          <Printer className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDeleteOrder(order.id, order.order_number)}
                          disabled={busyKey === `order-del-${order.id}`}
                          className="p-1.5 rounded-lg bg-rose-50 text-rose-600 hover:bg-rose-100 cursor-pointer disabled:opacity-70"
                          title="Delete Order"
                        >
                          {busyKey === `order-del-${order.id}` ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB: BROADCAST ALERTS & POSTERS */}
        {tab === 'broadcast' && <BroadcastTab adminPin={pin} categories={categories} />}

        {/* TAB 4: CATALOG & BULK ADJUSTER */}
        {tab === 'catalog' && (
          <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="relative flex-1 min-w-[220px]">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  value={catalogSearch}
                  onChange={(e) => setCatalogSearch(e.target.value)}
                  placeholder="Filter products by name or brand..."
                  className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-500"
                />
              </div>
              <select
                value={catalogCat}
                onChange={(e) => {
                  setCatalogCat(e.target.value);
                  setCatalogSubcat('all');
                }}
                className="px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white"
              >
                <option value="all">All Categories</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.slug}>{c.name}</option>
                ))}
              </select>
              <select
                value={catalogSubcat}
                onChange={(e) => setCatalogSubcat(e.target.value)}
                className="px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white"
              >
                <option value="all">All Subcategories</option>
                <option value="">Uncategorized</option>
                {subcategories
                  .filter((sc) => catalogCat === 'all' || sc.category_slug === catalogCat)
                  .map((sc) => (
                    <option key={sc.id || sc.slug} value={sc.slug}>{sc.icon} {sc.name}</option>
                  ))}
              </select>
            </div>

            {/* 1-Click Bulk Actions Bar */}
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-extrabold text-slate-700">⚡ 1-Click Bulk Tools ({catalogCat === 'all' ? 'All Categories' : catalogCat}):</span>
              <div className="flex flex-wrap items-center gap-1.5">
                {selectedProdIds.length > 0 && (
                  <>
                    <select
                      value={bulkSubcatTarget}
                      onChange={(e) => setBulkSubcatTarget(e.target.value)}
                      className="px-2 py-1.5 rounded-lg border border-slate-300 bg-white font-bold text-slate-700"
                    >
                      <option value="">Move {selectedProdIds.length} to Subcategory...</option>
                      {subcategories
                        .filter((sc) => catalogCat === 'all' || sc.category_slug === catalogCat)
                        .map((sc) => (
                          <option key={sc.id || sc.slug} value={`${sc.category_slug}::${sc.slug}`}>
                            {sc.icon} {sc.name}
                          </option>
                        ))}
                    </select>
                    {bulkSubcatTarget && (
                      <button
                        onClick={() => {
                          const [catSlug, subSlug] = bulkSubcatTarget.split('::');
                          handleBulkAdjust(
                            { action: 'set_subcategory', ids: selectedProdIds, category_slug: catSlug, subcategory_slug: subSlug },
                            'Moved selected products to subcategory',
                            'bulk-subcat'
                          );
                        }}
                        disabled={busyKey === 'bulk-subcat'}
                        className="px-3 py-1.5 rounded-lg bg-[#013d35] text-[#a6e75b] font-bold cursor-pointer disabled:opacity-75 inline-flex items-center gap-1"
                      >
                        {busyKey === 'bulk-subcat' && <Loader2 className="w-3 h-3 animate-spin" />}
                        Apply Move
                      </button>
                    )}
                    <button
                      onClick={handleBulkDeleteProducts}
                      disabled={busyKey === 'bulk-delete-prods'}
                      className="px-3 py-1.5 rounded-lg bg-rose-600 text-white font-bold flex items-center gap-1 cursor-pointer disabled:opacity-75"
                    >
                      {busyKey === 'bulk-delete-prods' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                      {busyKey === 'bulk-delete-prods' ? 'Deleting...' : `Delete Selected (${selectedProdIds.length})`}
                    </button>
                  </>
                )}
                <button
                  onClick={() => handleBulkAdjust({ action: 'auto_subcategorize' }, 'Auto-assigned empty subcategories', 'bulk-autosub')}
                  disabled={busyKey === 'bulk-autosub'}
                  className="px-3 py-1.5 rounded-lg bg-indigo-600 text-white font-bold cursor-pointer disabled:opacity-75 inline-flex items-center gap-1"
                >
                  {busyKey === 'bulk-autosub' && <Loader2 className="w-3 h-3 animate-spin" />}
                  {busyKey === 'bulk-autosub' ? 'Assigning...' : 'Auto-Assign Subcategories'}
                </button>
                <button
                  onClick={() => handleBulkAdjust({ action: 'restock_low', stock_value: 50 }, 'Low-stock items restocked to 50', 'bulk-restock')}
                  disabled={busyKey === 'bulk-restock'}
                  className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold cursor-pointer disabled:opacity-75 inline-flex items-center gap-1"
                >
                  {busyKey === 'bulk-restock' && <Loader2 className="w-3 h-3 animate-spin" />}
                  {busyKey === 'bulk-restock' ? 'Restocking...' : 'Restock Low Items (→50)'}
                </button>
                <button
                  onClick={() => handleBulkAdjust({ action: 'price_percent', category_slug: catalogCat, percent: 5 }, 'Prices increased by 5%', 'bulk-p5')}
                  disabled={busyKey === 'bulk-p5'}
                  className="px-3 py-1.5 rounded-lg bg-white border border-slate-300 font-bold text-slate-700 cursor-pointer disabled:opacity-75 inline-flex items-center gap-1"
                >
                  {busyKey === 'bulk-p5' && <Loader2 className="w-3 h-3 animate-spin" />}
                  Prices +5%
                </button>
                <button
                  onClick={() => handleBulkAdjust({ action: 'price_percent', category_slug: catalogCat, percent: -5 }, 'Prices reduced by 5%', 'bulk-m5')}
                  disabled={busyKey === 'bulk-m5'}
                  className="px-3 py-1.5 rounded-lg bg-white border border-slate-300 font-bold text-slate-700 cursor-pointer disabled:opacity-75 inline-flex items-center gap-1"
                >
                  {busyKey === 'bulk-m5' && <Loader2 className="w-3 h-3 animate-spin" />}
                  Prices -5%
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-slate-100 text-slate-600 text-left">
                    <th className="p-2.5 rounded-l-xl w-8">
                      <input
                        type="checkbox"
                        checked={filteredCatalog.length > 0 && selectedProdIds.length === filteredCatalog.length}
                        onChange={(e) =>
                          setSelectedProdIds(e.target.checked ? filteredCatalog.map((p) => p.id) : [])
                        }
                      />
                    </th>
                    <th className="p-2.5">Product</th>
                    <th className="p-2.5">Unit</th>
                    <th className="p-2.5 w-24">MRP ₹</th>
                    <th className="p-2.5 w-24">Price ₹</th>
                    <th className="p-2.5 w-24">Stock</th>
                    <th className="p-2.5">Live</th>
                    <th className="p-2.5 rounded-r-xl text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredCatalog.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50">
                      <td className="p-2.5">
                        <input
                          type="checkbox"
                          checked={selectedProdIds.includes(p.id)}
                          onChange={(e) =>
                            setSelectedProdIds((prev) =>
                              e.target.checked ? [...prev, p.id] : prev.filter((id) => id !== p.id)
                            )
                          }
                        />
                      </td>
                      <td className="p-2.5">
                        <div className="flex items-center gap-2.5">
                          <ProductThumb product={p} className="w-10 h-10 rounded-lg shrink-0" hideBrand />
                          <div className="space-y-1">
                            <div className="font-bold text-slate-800">{p.name}</div>
                            <div className="text-[11px] text-slate-400">{p.name_hi || p.brand}</div>
                            <div className="flex flex-wrap gap-1">
                              <select
                                value={p.category_slug}
                                onChange={(e) => handleInlineProductPatch(p.id, { category_slug: e.target.value, subcategory_slug: '' }, `prod-cat-${p.id}`)}
                                className="px-1.5 py-0.5 text-[10px] font-bold border border-slate-200 rounded bg-slate-50 text-slate-700"
                              >
                                {categories.map((c) => (
                                  <option key={c.id} value={c.slug}>{c.name}</option>
                                ))}
                              </select>
                              <select
                                value={p.subcategory_slug || ''}
                                onChange={(e) => handleInlineProductPatch(p.id, { subcategory_slug: e.target.value }, `prod-subcat-${p.id}`)}
                                className="px-1.5 py-0.5 text-[10px] font-bold border border-emerald-200 rounded bg-emerald-50/70 text-emerald-800"
                              >
                                <option value="">No Subcategory</option>
                                {subcategories
                                  .filter((sc) => sc.category_slug === p.category_slug)
                                  .map((sc) => (
                                    <option key={sc.id || sc.slug} value={sc.slug}>{sc.icon} {sc.name}</option>
                                  ))}
                              </select>
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="p-2.5 font-semibold text-slate-600">{p.unit}</td>
                      <td className="p-2.5">
                        <input
                          type="number"
                          defaultValue={p.mrp}
                          onBlur={(e) => {
                            const v = Number(e.target.value);
                            if (v && v !== p.mrp) handleInlineProductPatch(p.id, { mrp: v });
                          }}
                          className="w-20 px-2 py-1 border border-slate-200 rounded-lg bg-white"
                        />
                      </td>
                      <td className="p-2.5">
                        <input
                          type="number"
                          defaultValue={p.price}
                          onBlur={(e) => {
                            const v = Number(e.target.value);
                            if (v && v !== p.price) handleInlineProductPatch(p.id, { price: v });
                          }}
                          className="w-20 px-2 py-1 border border-emerald-300 font-bold rounded-lg bg-white"
                        />
                      </td>
                      <td className="p-2.5">
                        <input
                          type="number"
                          defaultValue={p.stock}
                          onBlur={(e) => {
                            const v = parseInt(e.target.value, 10);
                            if (!isNaN(v) && v !== p.stock) handleInlineProductPatch(p.id, { stock: v });
                          }}
                          className={`w-18 px-2 py-1 border rounded-lg bg-white font-bold ${
                            p.stock <= 10 ? 'border-rose-300 text-rose-600' : 'border-slate-200'
                          }`}
                        />
                      </td>
                      <td className="p-2.5">
                        <button
                          onClick={() => handleInlineProductPatch(p.id, { is_active: p.is_active ? 0 : 1 }, `prod-act-${p.id}`)}
                          disabled={busyKey === `prod-act-${p.id}`}
                          className={`px-2.5 py-1 rounded-full font-bold text-[10px] cursor-pointer inline-flex items-center gap-1 disabled:opacity-70 ${
                            p.is_active ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-500'
                          }`}
                        >
                          {busyKey === `prod-act-${p.id}` && <Loader2 className="w-3 h-3 animate-spin" />}
                          {p.is_active ? 'Active' : 'Hidden'}
                        </button>
                      </td>
                      <td className="p-2.5 text-right">
                        <button
                          onClick={() => handleDeleteProduct(p.id, p.name)}
                          disabled={busyKey === `prod-del-${p.id}`}
                          className="p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer disabled:opacity-70"
                        >
                          {busyKey === `prod-del-${p.id}` ? <Loader2 className="w-4 h-4 animate-spin text-rose-500" /> : <Trash2 className="w-4 h-4" />}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB: CATEGORIES & SUBCATEGORIES MANAGER */}
        {tab === 'categories' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Main Categories Column */}
            <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4">
              <div>
                <h3 className="font-black text-slate-900 text-base flex items-center gap-2">
                  <Layers className="w-4 h-4 text-emerald-600" /> Main Categories ({categories.length})
                </h3>
                <p className="text-xs text-slate-500">Tap a category to manage its subcategories on the right.</p>
              </div>

              <form onSubmit={handleCreateCategory} className="grid grid-cols-6 gap-2 text-xs bg-slate-50 p-3 rounded-xl border border-slate-200">
                <input
                  placeholder="Icon"
                  value={newCatForm.icon}
                  onChange={(e) => setNewCatForm({ ...newCatForm, icon: e.target.value })}
                  className="col-span-1 px-2 py-2 border border-slate-200 rounded-lg bg-white text-center"
                />
                <input
                  required
                  placeholder="Category Name *"
                  value={newCatForm.name}
                  onChange={(e) => setNewCatForm({ ...newCatForm, name: e.target.value })}
                  className="col-span-3 px-2.5 py-2 border border-slate-200 rounded-lg bg-white"
                />
                <input
                  placeholder="Hindi Name"
                  value={newCatForm.name_hi}
                  onChange={(e) => setNewCatForm({ ...newCatForm, name_hi: e.target.value })}
                  className="col-span-2 px-2.5 py-2 border border-slate-200 rounded-lg bg-white"
                />
                <button
                  type="submit"
                  disabled={busyKey === 'add-cat'}
                  className="col-span-6 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold flex items-center justify-center gap-1 cursor-pointer disabled:opacity-75"
                >
                  {busyKey === 'add-cat' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
                  Add New Main Category
                </button>
              </form>

              <div className="divide-y divide-slate-100 max-h-[480px] overflow-y-auto space-y-1">
                {categories.map((c) => {
                  const isSelected = selectedParentCat === c.slug;
                  const isEditing = editingCat?.id === c.id;
                  const subCount = subcategories.filter((sc) => sc.category_slug === c.slug).length;
                  const prodCount = adminProducts.filter((p) => p.category_slug === c.slug).length;
                  return (
                    <div
                      key={c.id}
                      onClick={() => !isEditing && setSelectedParentCat(c.slug)}
                      className={`p-2.5 rounded-xl cursor-pointer transition border ${
                        isSelected ? 'bg-emerald-50 border-emerald-400' : 'bg-white border-transparent hover:bg-slate-50'
                      }`}
                    >
                      {isEditing ? (
                        <div className="grid grid-cols-6 gap-1.5 text-xs" onClick={(e) => e.stopPropagation()}>
                          <input
                            value={editingCat.icon}
                            onChange={(e) => setEditingCat({ ...editingCat, icon: e.target.value })}
                            className="col-span-1 px-1.5 py-1 border rounded bg-white text-center"
                          />
                          <input
                            value={editingCat.name}
                            onChange={(e) => setEditingCat({ ...editingCat, name: e.target.value })}
                            className="col-span-3 px-2 py-1 border rounded bg-white font-bold"
                          />
                          <input
                            value={editingCat.name_hi || ''}
                            onChange={(e) => setEditingCat({ ...editingCat, name_hi: e.target.value })}
                            placeholder="Hindi"
                            className="col-span-2 px-2 py-1 border rounded bg-white"
                          />
                          <div className="col-span-6 flex items-center justify-between pt-1">
                            <div className="flex items-center gap-1.5">
                              <span className="text-[10px] text-slate-500">Order:</span>
                              <input
                                type="number"
                                value={editingCat.sort_order ?? 0}
                                onChange={(e) => setEditingCat({ ...editingCat, sort_order: e.target.value })}
                                className="w-14 px-1.5 py-0.5 border rounded bg-white"
                              />
                            </div>
                            <div className="flex gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleSaveCategoryEdit(editingCat)}
                                disabled={busyKey === `edit-cat-${c.id}`}
                                className="px-2.5 py-1 rounded bg-emerald-600 text-white font-bold inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Check className="w-3 h-3" /> Save
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingCat(null)}
                                className="px-2 py-1 rounded bg-slate-200 text-slate-700 font-bold cursor-pointer"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <div className="min-w-0">
                            <div className="font-black text-slate-900 truncate">
                              {c.icon} {c.name}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {c.name_hi} • <b>{subCount}</b> subcategories • <b>{prodCount}</b> items
                            </div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                            <button
                              type="button"
                              onClick={() => setEditingCat({ ...c })}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-emerald-700 hover:bg-emerald-100 cursor-pointer"
                              title="Edit category"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteCategory(c)}
                              disabled={busyKey === `del-cat-${c.id}`}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                              title="Delete category"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Subcategories Editor Column */}
            <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4">
              {(() => {
                const parentObj = categories.find((c) => c.slug === selectedParentCat) || categories[0];
                const parentSlug = parentObj?.slug || selectedParentCat;
                const childSubcats = subcategories.filter((sc) => sc.category_slug === parentSlug);
                return (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="font-black text-slate-900 text-base">
                          {parentObj?.icon} Subcategories inside {parentObj?.name || parentSlug}
                        </h3>
                        <p className="text-xs text-slate-500">
                          Customers see these as instant filter pills when tapping {parentObj?.name || 'this category'}.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setCatalogCat(parentSlug);
                          setCatalogSubcat('all');
                          setTab('catalog');
                        }}
                        className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
                      >
                        Manage Products in {parentObj?.name} →
                      </button>
                    </div>

                    <form onSubmit={handleCreateSubcategory} className="grid grid-cols-1 sm:grid-cols-12 gap-2 text-xs bg-emerald-50/70 p-3 rounded-xl border border-emerald-200">
                      <input
                        placeholder="Icon"
                        value={newSubcatForm.icon}
                        onChange={(e) => setNewSubcatForm({ ...newSubcatForm, icon: e.target.value })}
                        className="sm:col-span-2 px-2 py-2 border border-emerald-200 rounded-lg bg-white text-center"
                      />
                      <input
                        required
                        placeholder="Subcategory Name (e.g. Chips & Wafers) *"
                        value={newSubcatForm.name}
                        onChange={(e) => setNewSubcatForm({ ...newSubcatForm, name: e.target.value })}
                        className="sm:col-span-5 px-2.5 py-2 border border-emerald-200 rounded-lg bg-white"
                      />
                      <input
                        placeholder="Hindi Name (e.g. चिप्स)"
                        value={newSubcatForm.name_hi}
                        onChange={(e) => setNewSubcatForm({ ...newSubcatForm, name_hi: e.target.value })}
                        className="sm:col-span-3 px-2.5 py-2 border border-emerald-200 rounded-lg bg-white"
                      />
                      <button
                        type="submit"
                        disabled={busyKey === 'add-subcat'}
                        className="sm:col-span-2 py-2 rounded-lg bg-[#013d35] text-[#a6e75b] font-black flex items-center justify-center gap-1 cursor-pointer disabled:opacity-75"
                      >
                        {busyKey === 'add-subcat' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
                        Add
                      </button>
                    </form>

                    <div className="divide-y divide-slate-100">
                      {childSubcats.length === 0 ? (
                        <div className="py-10 text-center text-xs text-slate-400">
                          No subcategories in this category yet. Add one above!
                        </div>
                      ) : (
                        childSubcats.map((sc) => {
                          const isEd = editingSubcat?.id === sc.id;
                          const itemCount = adminProducts.filter((p) => p.subcategory_slug === sc.slug).length;
                          return (
                            <div key={sc.id || sc.slug} className="py-2.5">
                              {isEd ? (
                                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 text-xs bg-slate-50 p-2.5 rounded-xl border border-slate-200">
                                  <input
                                    value={editingSubcat.icon || ''}
                                    onChange={(e) => setEditingSubcat({ ...editingSubcat, icon: e.target.value })}
                                    className="sm:col-span-1 px-1.5 py-1.5 border rounded bg-white text-center"
                                  />
                                  <input
                                    value={editingSubcat.name}
                                    onChange={(e) => setEditingSubcat({ ...editingSubcat, name: e.target.value })}
                                    className="sm:col-span-4 px-2 py-1.5 border rounded bg-white font-bold"
                                  />
                                  <input
                                    value={editingSubcat.name_hi || ''}
                                    onChange={(e) => setEditingSubcat({ ...editingSubcat, name_hi: e.target.value })}
                                    placeholder="Hindi name"
                                    className="sm:col-span-3 px-2 py-1.5 border rounded bg-white"
                                  />
                                  <input
                                    type="number"
                                    value={editingSubcat.sort_order ?? 0}
                                    onChange={(e) => setEditingSubcat({ ...editingSubcat, sort_order: e.target.value })}
                                    title="Sort order"
                                    className="sm:col-span-1 px-1.5 py-1.5 border rounded bg-white text-center"
                                  />
                                  <div className="sm:col-span-3 flex items-center justify-end gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => handleSaveSubcategoryEdit(editingSubcat)}
                                      disabled={busyKey === `edit-subcat-${sc.id}`}
                                      className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold inline-flex items-center gap-1 cursor-pointer"
                                    >
                                      {busyKey === `edit-subcat-${sc.id}` ? <Loader2 className="w-3 h-3 animate-spin" /> : <Check className="w-3 h-3" />}
                                      Save
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setEditingSubcat(null)}
                                      className="px-2 py-1.5 rounded-lg bg-slate-200 text-slate-700 font-bold cursor-pointer"
                                    >
                                      <X className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </div>
                              ) : (
                                <div className="flex items-center justify-between gap-2 text-xs">
                                  <div className="flex items-center gap-2.5 min-w-0">
                                    <span className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center text-base shrink-0">
                                      {sc.icon || '🏷️'}
                                    </span>
                                    <div className="min-w-0">
                                      <div className="font-bold text-slate-900 truncate">
                                        {sc.name}{' '}
                                        <span className="ml-1 px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-black">
                                          {itemCount} items
                                        </span>
                                      </div>
                                      <div className="text-[11px] text-slate-400">
                                        {sc.name_hi || '—'} • slug: <code>{sc.slug}</code> • order: {sc.sort_order}
                                      </div>
                                    </div>
                                  </div>
                                  <div className="flex items-center gap-1.5 shrink-0">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setCatalogCat(parentSlug);
                                        setCatalogSubcat(sc.slug);
                                        setTab('catalog');
                                      }}
                                      className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold cursor-pointer"
                                    >
                                      View Items
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setEditingSubcat({ ...sc })}
                                      className="p-1.5 rounded-lg text-slate-500 hover:text-emerald-700 hover:bg-emerald-50 cursor-pointer"
                                      title="Edit subcategory"
                                    >
                                      <Pencil className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteSubcategory(sc)}
                                      disabled={busyKey === `del-subcat-${sc.id}`}
                                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                                      title="Delete subcategory"
                                    >
                                      {busyKey === `del-subcat-${sc.id}` ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                                    </button>
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        })
                      )}
                    </div>
                  </>
                );
              })()}
            </div>
          </div>
        )}

        {/* TAB 5: ANALYTICS & KHATA */}
        {tab === 'analytics' && analytics && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-black text-slate-900 text-base flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-emerald-600" /> Last 7 Days Sales
                </h3>
                <span className="px-2.5 py-1 rounded-lg bg-purple-50 text-purple-800 text-xs font-extrabold">
                  Pending Khata: ₹{analytics.khataSummary?.total || 0} ({analytics.khataSummary?.cnt || 0} bills)
                </span>
              </div>

              {analytics.daily.length === 0 ? (
                <div className="py-12 text-center text-xs text-slate-400">
                  Sales chart will populate automatically as orders come in!
                </div>
              ) : (
                <div className="space-y-2.5">
                  {analytics.daily.map((d) => {
                    const maxRev = Math.max(...analytics.daily.map((x) => x.revenue), 1);
                    const pct = Math.max(8, Math.round((d.revenue / maxRev) * 100));
                    return (
                      <div key={d.day} className="space-y-1">
                        <div className="flex justify-between text-xs font-bold">
                          <span>{d.day} ({d.orders} orders)</span>
                          <span className="text-emerald-700">₹{d.revenue}</span>
                        </div>
                        <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden">
                          <div className="h-full bg-emerald-600 rounded-full" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
              <h3 className="font-black text-slate-900 text-base">Top Selling Items & Category Mix</h3>
              {analytics.topProducts.length > 0 && (
                <div className="divide-y divide-slate-100 text-xs">
                  {analytics.topProducts.map((tp) => (
                    <div key={tp.product_name} className="py-2 flex justify-between">
                      <span className="font-bold text-slate-800">{tp.product_name}</span>
                      <span className="font-extrabold text-emerald-700">{tp.total_qty} sold • ₹{tp.total_sales}</span>
                    </div>
                  ))}
                </div>
              )}
              <div className="grid grid-cols-2 gap-2 pt-2">
                {analytics.categoryCounts.map((cc) => (
                  <div key={cc.name} className="p-2.5 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-between text-xs">
                    <span className="truncate font-semibold">{cc.icon} {cc.name}</span>
                    <span className="font-black text-slate-900 ml-2">{cc.count}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB 6: CUSTOMER INQUIRIES INBOX */}
        {tab === 'inbox' && (
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
            <h3 className="font-black text-slate-900 text-base">Customer Inquiries &amp; Bulk Requests ({messages.length})</h3>
            {messages.length === 0 ? (
              <p className="text-xs text-slate-400 py-8 text-center">No customer messages yet.</p>
            ) : (
              <div className="space-y-3">
                {messages.map((m) => (
                  <div key={m.id} className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex items-start justify-between gap-3 text-xs">
                    <div className="space-y-1">
                      <div className="font-extrabold text-slate-900">{m.name} • {m.phone} <span className="ml-2 px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px]">{m.subject}</span></div>
                      <p className="text-slate-600">{m.message}</p>
                      <div className="text-[10px] text-slate-400">{m.created_at} {m.email ? `• ${m.email}` : ''}</div>
                    </div>
                    <button
                      onClick={async () => {
                        await apiFetch(`/admin/messages/${m.id}`, { method: 'DELETE', adminPin: pin });
                        setMessages((prev) => prev.filter((x) => x.id !== m.id));
                      }}
                      className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 7: STORE SETTINGS */}
        {tab === 'settings' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <form onSubmit={handleSaveSettings} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
              <h3 className="font-black text-slate-900 text-base">Store & Delivery Settings</h3>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Store Name</label>
                  <input value={settingsForm.store_name || ''} onChange={(e) => setSettingsForm({ ...settingsForm, store_name: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-xl" />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Hindi Name</label>
                  <input value={settingsForm.store_name_hi || ''} onChange={(e) => setSettingsForm({ ...settingsForm, store_name_hi: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-xl" />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Store Phone</label>
                  <input value={settingsForm.phone || ''} onChange={(e) => setSettingsForm({ ...settingsForm, phone: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-xl" />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">WhatsApp (with 91)</label>
                  <input value={settingsForm.whatsapp || ''} onChange={(e) => setSettingsForm({ ...settingsForm, whatsapp: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-xl" />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Delivery Boy Name</label>
                  <input value={settingsForm.delivery_partner_name || ''} onChange={(e) => setSettingsForm({ ...settingsForm, delivery_partner_name: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-xl" />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Delivery Boy Phone</label>
                  <input value={settingsForm.delivery_partner_phone || ''} onChange={(e) => setSettingsForm({ ...settingsForm, delivery_partner_phone: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-xl" />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">UPI ID</label>
                  <input value={settingsForm.upi_id || ''} onChange={(e) => setSettingsForm({ ...settingsForm, upi_id: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-xl" />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Free Delivery Above ₹</label>
                  <input type="number" value={settingsForm.free_delivery_above || ''} onChange={(e) => setSettingsForm({ ...settingsForm, free_delivery_above: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-xl" />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Store Timings (Open–Close)</label>
                  <input
                    value={settingsForm.open_hours || ''}
                    onChange={(e) => setSettingsForm({ ...settingsForm, open_hours: e.target.value })}
                    placeholder="e.g. 7:30 AM – 10:00 PM (Daily)"
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Store Open Status</label>
                  <select
                    value={settingsForm.store_open ?? '1'}
                    onChange={(e) => setSettingsForm({ ...settingsForm, store_open: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white font-semibold"
                  >
                    <option value="1">Open Now (Accepting Orders)</option>
                    <option value="0">Temporarily Closed</option>
                  </select>
                </div>
              </div>
              <div className="text-xs">
                <label className="font-bold text-slate-700 block mb-1">Shop Address</label>
                <input value={settingsForm.address || ''} onChange={(e) => setSettingsForm({ ...settingsForm, address: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-xl" />
              </div>
              <div className="text-xs">
                <label className="font-bold text-slate-700 block mb-1">Announcement Text</label>
                <input value={settingsForm.announcement || ''} onChange={(e) => setSettingsForm({ ...settingsForm, announcement: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-xl" />
              </div>
              <div className="text-xs">
                <label className="font-bold text-slate-700 block mb-1">New Admin PIN (Optional)</label>
                <input type="password" value={settingsForm.admin_pin || ''} onChange={(e) => setSettingsForm({ ...settingsForm, admin_pin: e.target.value })} placeholder="Leave blank to keep current" className="w-full px-3 py-2 border border-slate-200 rounded-xl" />
              </div>

              {/* WhatsApp Free Automation Settings */}
              <div className="p-3.5 rounded-2xl bg-green-50 border border-green-200 space-y-2.5 text-xs">
                <div className="font-black text-green-900">📲 WhatsApp Status &amp; Bill Alert Automation (Free)</div>
                <select
                  value={settingsForm.wa_auto_mode || 'popup'}
                  onChange={(e) => setSettingsForm({ ...settingsForm, wa_auto_mode: e.target.value })}
                  className="w-full px-3 py-2 border border-green-300 rounded-xl bg-white font-bold"
                >
                  <option value="popup">Free 1-Click WhatsApp Alert Banner (Zero Setup)</option>
                  <option value="cloud">Meta WhatsApp Cloud API (1,000 Free Msgs/Month)</option>
                  <option value="webhook">Free Local Webhook / Bridge (whatsapp-web.js / n8n)</option>
                </select>
                {settingsForm.wa_auto_mode === 'cloud' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      value={settingsForm.wa_cloud_phone_id || ''}
                      onChange={(e) => setSettingsForm({ ...settingsForm, wa_cloud_phone_id: e.target.value })}
                      placeholder="Meta Phone Number ID"
                      className="px-3 py-2 border border-green-200 rounded-xl bg-white"
                    />
                    <input
                      type="password"
                      value={settingsForm.wa_cloud_token || ''}
                      onChange={(e) => setSettingsForm({ ...settingsForm, wa_cloud_token: e.target.value })}
                      placeholder="Meta Cloud API Token"
                      className="px-3 py-2 border border-green-200 rounded-xl bg-white"
                    />
                  </div>
                )}
                {settingsForm.wa_auto_mode === 'webhook' && (
                  <input
                    value={settingsForm.wa_webhook_url || ''}
                    onChange={(e) => setSettingsForm({ ...settingsForm, wa_webhook_url: e.target.value })}
                    placeholder="e.g. http://localhost:3001/send-whatsapp"
                    className="w-full px-3 py-2 border border-green-200 rounded-xl bg-white"
                  />
                )}
              </div>

              <button
                type="submit"
                disabled={busyKey === 'save-settings'}
                className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm cursor-pointer disabled:opacity-75 flex items-center justify-center gap-2"
              >
                {busyKey === 'save-settings' && <Loader2 className="w-4 h-4 animate-spin" />}
                {busyKey === 'save-settings' ? 'Saving Settings...' : 'Save Store Settings'}
              </button>
            </form>

            <div className="space-y-5">
              <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-black text-slate-900 text-base">Jobat Delivery Wards / Areas</h3>
                  <span className="text-[11px] font-bold text-slate-400">Set Fee ₹0 for Free Delivery</span>
                </div>
                <form onSubmit={handleAddArea} className="grid grid-cols-2 sm:grid-cols-12 gap-2 text-xs bg-slate-50 p-2.5 rounded-xl border border-slate-200">
                  <input
                    required
                    placeholder="Area / Ward name *"
                    value={newArea.name}
                    onChange={(e) => setNewArea({ ...newArea, name: e.target.value })}
                    className="col-span-2 sm:col-span-5 px-2.5 py-2 border border-slate-200 rounded-xl bg-white"
                  />
                  <input
                    placeholder="ETA (e.g. 20-30 mins)"
                    value={newArea.eta}
                    onChange={(e) => setNewArea({ ...newArea, eta: e.target.value })}
                    className="sm:col-span-3 px-2.5 py-2 border border-slate-200 rounded-xl bg-white"
                  />
                  <input
                    type="number"
                    min="0"
                    placeholder="Fee ₹"
                    title="Delivery Fee (₹)"
                    value={newArea.fee}
                    onChange={(e) => setNewArea({ ...newArea, fee: e.target.value })}
                    className="sm:col-span-2 px-2.5 py-2 border border-slate-200 rounded-xl bg-white"
                  />
                  <input
                    type="number"
                    min="0"
                    placeholder="Min ₹"
                    title="Minimum Order (₹)"
                    value={newArea.min_order}
                    onChange={(e) => setNewArea({ ...newArea, min_order: e.target.value })}
                    className="sm:col-span-2 px-2.5 py-2 border border-slate-200 rounded-xl bg-white"
                  />
                  <button
                    type="submit"
                    disabled={busyKey === 'add-area'}
                    className="col-span-2 sm:col-span-12 py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-xl cursor-pointer disabled:opacity-75 flex items-center justify-center gap-1"
                  >
                    {busyKey === 'add-area' && <Loader2 className="w-3 h-3 animate-spin" />}
                    {busyKey === 'add-area' ? 'Adding Ward...' : '+ Add Delivery Ward / Area'}
                  </button>
                </form>
                <div className="divide-y divide-slate-100 max-h-64 overflow-y-auto text-xs">
                  {areas.map((a) => {
                    const isEd = editingArea?.id === a.id;
                    return (
                      <div key={a.id} className="py-2.5">
                        {isEd ? (
                          <div className="grid grid-cols-2 sm:grid-cols-12 gap-1.5 bg-emerald-50/70 p-2 rounded-xl border border-emerald-200">
                            <input
                              value={editingArea.name}
                              onChange={(e) => setEditingArea({ ...editingArea, name: e.target.value })}
                              placeholder="Area name"
                              className="col-span-2 sm:col-span-5 px-2 py-1.5 border rounded-lg bg-white font-bold"
                            />
                            <input
                              value={editingArea.eta}
                              onChange={(e) => setEditingArea({ ...editingArea, eta: e.target.value })}
                              placeholder="ETA"
                              className="sm:col-span-3 px-2 py-1.5 border rounded-lg bg-white"
                            />
                            <input
                              type="number"
                              min="0"
                              value={editingArea.fee}
                              onChange={(e) => setEditingArea({ ...editingArea, fee: e.target.value })}
                              placeholder="Fee ₹"
                              title="Delivery Fee ₹"
                              className="sm:col-span-2 px-2 py-1.5 border rounded-lg bg-white font-bold"
                            />
                            <input
                              type="number"
                              min="0"
                              value={editingArea.min_order}
                              onChange={(e) => setEditingArea({ ...editingArea, min_order: e.target.value })}
                              placeholder="Min ₹"
                              title="Min Order ₹"
                              className="sm:col-span-2 px-2 py-1.5 border rounded-lg bg-white"
                            />
                            <div className="col-span-2 sm:col-span-12 flex items-center justify-end gap-1.5 pt-1">
                              <button
                                type="button"
                                onClick={() => handleSaveAreaEdit(editingArea)}
                                disabled={busyKey === `edit-area-${a.id}`}
                                className="px-3 py-1 rounded-lg bg-emerald-600 text-white font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-75"
                              >
                                {busyKey === `edit-area-${a.id}` ? <Loader2 className="w-3 h-3 animate-spin" /> : <Check className="w-3 h-3" />}
                                Save
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingArea(null)}
                                className="px-2.5 py-1 rounded-lg bg-slate-200 text-slate-700 font-bold cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="flex items-center justify-between gap-2">
                            <span className="min-w-0">
                              <b>{a.name}</b>{' '}
                              <span className="text-slate-500">
                                ({a.eta} • {Number(a.fee) === 0 ? 'Free' : `₹${a.fee}`} • Min ₹{a.min_order ?? 99})
                              </span>
                            </span>
                            <div className="flex items-center gap-2 shrink-0">
                              <button
                                type="button"
                                onClick={() => setEditingArea({ ...a, fee: String(a.fee ?? 0), min_order: String(a.min_order ?? 99) })}
                                className="text-emerald-700 hover:underline font-bold cursor-pointer inline-flex items-center gap-1"
                              >
                                <Pencil className="w-3 h-3" /> Edit
                              </button>
                              <button
                                type="button"
                                disabled={busyKey === `del-area-${a.id}`}
                                onClick={() => withBusy(`del-area-${a.id}`, async () => { await apiFetch(`/admin/areas/${a.id}`, { method: 'DELETE', adminPin: pin }); onRefreshStore(); })}
                                className="text-rose-500 hover:underline cursor-pointer disabled:opacity-70 inline-flex items-center gap-1"
                              >
                                {busyKey === `del-area-${a.id}` && <Loader2 className="w-3 h-3 animate-spin" />}
                                {busyKey === `del-area-${a.id}` ? 'Removing...' : 'Remove'}
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
                <h3 className="font-black text-slate-900 text-base">Discount Coupons</h3>
                <form onSubmit={handleAddCoupon} className="grid grid-cols-4 gap-2 text-xs">
                  <input required placeholder="CODE" value={newCoupon.code} onChange={(e) => setNewCoupon({ ...newCoupon, code: e.target.value.toUpperCase() })} className="px-2.5 py-2 border border-slate-200 rounded-xl uppercase font-bold" />
                  <input required type="number" placeholder="₹ Off" value={newCoupon.value} onChange={(e) => setNewCoupon({ ...newCoupon, value: e.target.value })} className="px-2.5 py-2 border border-slate-200 rounded-xl" />
                  <input type="number" placeholder="Min ₹" value={newCoupon.min_order} onChange={(e) => setNewCoupon({ ...newCoupon, min_order: e.target.value })} className="px-2.5 py-2 border border-slate-200 rounded-xl" />
                  <button
                    type="submit"
                    disabled={busyKey === 'add-coupon'}
                    className="bg-emerald-600 text-white font-bold rounded-xl cursor-pointer disabled:opacity-75 flex items-center justify-center gap-1"
                  >
                    {busyKey === 'add-coupon' && <Loader2 className="w-3 h-3 animate-spin" />}
                    {busyKey === 'add-coupon' ? 'Saving...' : '+ Create'}
                  </button>
                </form>
                <div className="divide-y divide-slate-100 text-xs">
                  {coupons.map((cp) => (
                    <div key={cp.id || cp.code} className="py-2 flex items-center justify-between gap-2">
                      <span><b>{cp.code}</b> — {cp.type === 'percent' ? `${cp.value}%` : `₹${cp.value}`} OFF (Min ₹{cp.min_order})</span>
                      <button
                        type="button"
                        disabled={busyKey === `del-coupon-${cp.id}`}
                        onClick={() => withBusy(`del-coupon-${cp.id}`, async () => {
                          if (!confirm(`Delete coupon ${cp.code}?`)) return;
                          await apiFetch(`/admin/coupons/${cp.id}`, { method: 'DELETE', adminPin: pin });
                          onRefreshStore();
                        })}
                        className="text-rose-600 hover:text-rose-800 font-bold inline-flex items-center gap-1 cursor-pointer shrink-0 disabled:opacity-70"
                        title={`Delete ${cp.code}`}
                      >
                        {busyKey === `del-coupon-${cp.id}` ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                        {busyKey === `del-coupon-${cp.id}` ? 'Deleting...' : 'Delete'}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      <InvoiceModal
        open={!!printOrder}
        onClose={() => setPrintOrder(null)}
        order={printOrder}
        settings={settings}
      />
    </div>
  );
}
