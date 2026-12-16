import React, { useState, useMemo, useEffect } from 'react';
import {
  Search,
  ShoppingCart,
  FileText,
  PackageSearch,
  MessageCircle,
  Plus,
  Minus,
  Languages,
  X,
  Mic,
  Heart,
  Home,
  LayoutGrid,
  RotateCcw,
  User,
  Zap,
  Star,
  ArrowRight,
  ChevronDown,
  Flame,
  Bell,
  ArrowLeft,
  Loader2,
} from 'lucide-react';
import ProductThumb, { getCategoryStudioImage } from './ProductThumb';
import BrandLogo from './BrandLogo';
import CartDrawer from './CartDrawer';
import CheckoutModal from './CheckoutModal';
import ParchhiModal from './ParchhiModal';
import TrackOrderModal from './TrackOrderModal';
import MonthlyRashanBuilder from './MonthlyRashanBuilder';
import AuthModal from './AuthModal';
import AccountView from './AccountView';
import LegalInfoPages from './LegalInfoPages';
import GlobalFooter from './GlobalFooter';
import PayOrderModal from './PayOrderModal';
import InvoiceModal from './InvoiceModal';
import NotificationsDrawer from './NotificationsDrawer';
import { useNotifications } from '../hooks/useNotifications';
import { useAppNavigation } from '../hooks/useAppNavigation';
import { useSeoMeta } from '../utils/seo';

const SEARCH_HINTS = [
  'Search for Grocery, Atta, Dal, Oil or Snacks',
  'Search "Aashirvaad Atta" or "आशीर्वाद आटा"',
  'Search "Fortune Oil", "Amul Ghee", "Toor Dal"',
  'Search "Ratlami Sev", "Indori Poha", "Surf Excel"',
];

const TICKER_ITEMS = [
  '⚡ 15–20 Min Express Doorstep Delivery in Jobat',
  '🎁 Flat ₹50 OFF with Code JOBAT50 on ₹499+',
  '🌾 Fresh MP Sharbati Atta & Desi Toor Dal',
  '📦 Multiple Weight Packs: 250g, 500g, 1kg, 5kg, 10kg',
  '💳 COD, UPI QR & Monthly Khata Available',
  '📝 Upload Handwritten Kirana Parchhi Anytime',
];

function splitPrice(val) {
  const num = Number(val || 0).toFixed(2);
  const [whole, dec] = num.split('.');
  return { whole, dec };
}

function parseVariants(product) {
  try {
    const arr = JSON.parse(product.variants_json || '[]');
    if (Array.isArray(arr) && arr.length > 0) return arr;
  } catch (_) {}
  return [{ label: product.unit || '1 pc', mrp: product.mrp, price: product.price }];
}

export default function Storefront({
  settings,
  categories,
  subcategories = [],
  products,
  areas,
  coupons,
  cart,
  favorites,
  userBundle,
  onAuthBundle,
  onLogout,
  onAddToCart,
  onUpdateQty,
  onClearCart,
  onToggleFavorite,
  onRefreshData,
}) {
  const {
    navState,
    hasOverlay,
    getOverlay,
    navigateTab,
    selectCategory,
    setSplitCategory,
    updateSearch,
    openOverlay,
    replaceTopOverlay,
    closeOverlay,
    replaceOverlaysAndNavigate,
    goBackOrHome,
  } = useAppNavigation(categories[0]?.slug || 'atta-rice-dal');

  const { appTab, selectedCategory, splitCategory, search } = navState;
  const [selectedSubcategory, setSelectedSubcategory] = useState('all');
  const [splitSubcategory, setSplitSubcategory] = useState('all');
  const [weeklyCat, setWeeklyCat] = useState('atta-rice-dal');

  useEffect(() => {
    setSelectedSubcategory('all');
  }, [selectedCategory]);

  useEffect(() => {
    setSplitSubcategory('all');
  }, [splitCategory]);
  const [hintIdx, setHintIdx] = useState(0);
  const [listening, setListening] = useState(false);
  const [sortBy, setSortBy] = useState('featured');
  const [lang, setLang] = useState('en');
  const [selectedArea, setSelectedArea] = useState(areas[0]?.name || 'Main Market & Jawahar Marg');

  // Selected weight variant per product ID
  const [selectedVariantIdx, setSelectedVariantIdx] = useState({});

  const [appliedCoupon, setAppliedCoupon] = useState(null);
  const [lastOrderNumber, setLastOrderNumber] = useState('');
  const [toastMsg, setToastMsg] = useState(null);

  const user = userBundle?.user;
  const userOrders = userBundle?.orders || [];

  const productOverlay = getOverlay('product');
  const quickProduct = productOverlay
    ? products.find((p) => p.id === (productOverlay.productId || productOverlay.product?.id)) || productOverlay.product
    : null;
  const cartOpen = hasOverlay('cart');
  const checkoutOpen = hasOverlay('checkout');
  const parchhiOpen = hasOverlay('parchhi');
  const trackOverlay = getOverlay('track');
  const trackOpen = !!trackOverlay;
  const trackInitial = trackOverlay?.initialQuery ?? lastOrderNumber;
  const notifOpen = hasOverlay('notifications');
  const authOverlay = getOverlay('auth');
  const authOpen = !!authOverlay;
  const authReason = authOverlay?.reason || '';
  const pendingAction = authOverlay?.pendingAction || null;
  const payOverlay = getOverlay('pay');
  const payOrderTarget = payOverlay
    ? userOrders.find((o) => Number(o.id) === Number(payOverlay.orderId || payOverlay.order?.id)) || payOverlay.order
    : null;
  const invoiceOverlay = getOverlay('invoice');
  const invoiceOrderTarget = invoiceOverlay
    ? userOrders.find((o) => Number(o.id) === Number(invoiceOverlay.orderId || invoiceOverlay.order?.id)) || invoiceOverlay.order
    : null;

  useEffect(() => {
    const h = setInterval(() => setHintIdx((i) => (i + 1) % SEARCH_HINTS.length), 3000);
    return () => clearInterval(h);
  }, []);

  // Dynamic SEO metadata per page / category / product modal
  const activeCatObj = categories.find((c) => c.slug === selectedCategory);
  useSeoMeta({
    title: quickProduct
      ? `Buy ${quickProduct.name} (${quickProduct.unit}) Online in Jobat — ₹${quickProduct.price} | Yug Provision`
      : appTab === 'about'
      ? 'About Yug Provision Jobat — #1 Trusted Kirana & Grocery Store in Alirajpur MP'
      : appTab === 'contact'
      ? 'Contact Yug Provision Jobat — Bulk Rashan, Support & Store Location'
      : appTab === 'privacy'
      ? 'Privacy Policy — Yug Provision Jobat'
      : appTab === 'delete-account'
      ? 'Delete Account & Data — Yug Provision: Jobat Kirana'
      : appTab === 'terms'
      ? 'Terms & Conditions — Yug Provision Jobat'
      : appTab === 'reorder'
      ? 'My Wishlist & Quick Reorder — Yug Provision Jobat'
      : activeCatObj
      ? `${activeCatObj.name} (${activeCatObj.name_hi}) Online in Jobat — Yug Provision`
      : 'Yug Provision Jobat — #1 Online Kirana Store & 15-Min Grocery Delivery in Jobat, Alirajpur (MP)',
    description: quickProduct
      ? quickProduct.description
      : `Order ${activeCatObj ? activeCatObj.name : 'Atta, Dal, Rice, Oil, Ghee, Spices, Dairy & Monthly Rashan'} in multiple weight packs at wholesale rates with 15-20 min delivery in Jobat, MP.`,
  });

  const {
    notifications,
    unreadCount,
    livePopup,
    dismissLivePopup,
    markRead,
    markAllRead,
    permission: pushPermission,
    autoPromptMode,
    dismissAutoPrompt,
    requestPushPermission,
  } = useNotifications(user?.id, onRefreshData);
  const [enablingPush, setEnablingPush] = useState(false);

  function handleNotificationAction(n, fromDrawer = false) {
    const act = n.cta_action || 'home';
    const goTab = (tab, category) =>
      fromDrawer
        ? replaceOverlaysAndNavigate({ tab, category })
        : category !== undefined
        ? selectCategory(category)
        : navigateTab(tab);
    const goOverlay = (ov) => (fromDrawer ? replaceTopOverlay(ov) : openOverlay(ov));

    if (act.startsWith('pay:')) {
      const oid = Number(act.split(':')[1]);
      const found = userOrders.find((o) => Number(o.id) === oid);
      if (found) goOverlay({ type: 'pay', orderId: found.id, order: found });
      else goTab('account');
    } else if (act.startsWith('track:')) {
      goOverlay({ type: 'track', initialQuery: act.split(':')[1] || '' });
    } else if (act.startsWith('category:')) {
      goTab('home', act.split(':')[1] || 'all');
    } else if (act === 'parchhi') {
      if (user) goOverlay({ type: 'parchhi' });
      else
        goOverlay({
          type: 'auth',
          reason: 'Sign in or create an account to send your Kirana Parchhi!',
          pendingAction: 'parchhi',
        });
    } else if (act === 'account' || act === 'orders') {
      goTab('account');
    } else if (act === 'categories') {
      goTab('categories');
    } else {
      goTab('home', 'all');
    }
  }
  const totalCartItems = cart.reduce((s, i) => s + i.qty, 0);
  const cartTotal = cart.reduce((s, i) => s + i.price * i.qty, 0);
  const currentAreaObj = areas.find((a) => a.name === selectedArea) || areas[0];

  const cartMap = useMemo(() => {
    const m = {};
    for (const c of cart) {
      m[c.cartKey || `${c.id}:${c.unit}`] = c.qty;
    }
    return m;
  }, [cart]);

  const youMightNeed = useMemo(() => {
    return products.filter((p) => p.is_featured && p.stock > 0).slice(0, 10);
  }, [products]);

  const weeklyProducts = useMemo(() => {
    return products.filter((p) => p.category_slug === weeklyCat && p.stock > 0).slice(0, 5);
  }, [products, weeklyCat]);

  const categorySubcats = useMemo(() => {
    if (selectedCategory === 'all') return [];
    const counts = {};
    for (const p of products) {
      if (p.category_slug === selectedCategory && p.subcategory_slug) {
        counts[p.subcategory_slug] = (counts[p.subcategory_slug] || 0) + 1;
      }
    }
    return subcategories
      .filter((sc) => sc.category_slug === selectedCategory && (counts[sc.slug] || 0) > 0)
      .map((sc) => ({ ...sc, count: counts[sc.slug] || 0 }));
  }, [subcategories, products, selectedCategory]);

  const splitCategorySubcats = useMemo(() => {
    const counts = {};
    for (const p of products) {
      if (p.category_slug === splitCategory && p.subcategory_slug) {
        counts[p.subcategory_slug] = (counts[p.subcategory_slug] || 0) + 1;
      }
    }
    return subcategories
      .filter((sc) => sc.category_slug === splitCategory && (counts[sc.slug] || 0) > 0)
      .map((sc) => ({ ...sc, count: counts[sc.slug] || 0 }));
  }, [subcategories, products, splitCategory]);

  const splitCategoryProducts = useMemo(() => {
    return products.filter((p) => {
      if (p.category_slug !== splitCategory) return false;
      if (splitSubcategory !== 'all' && p.subcategory_slug !== splitSubcategory) return false;
      return true;
    });
  }, [products, splitCategory, splitSubcategory]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    let list = products.filter((p) => {
      if (selectedCategory !== 'all' && p.category_slug !== selectedCategory) return false;
      if (selectedCategory !== 'all' && selectedSubcategory !== 'all' && p.subcategory_slug !== selectedSubcategory) {
        return false;
      }
      if (q) {
        const hay = `${p.name} ${p.name_hi} ${p.brand} ${p.unit} ${p.category_slug} ${p.subcategory_slug || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (sortBy === 'price_asc') list = [...list].sort((a, b) => a.price - b.price);
    else if (sortBy === 'price_desc') list = [...list].sort((a, b) => b.price - a.price);
    else if (sortBy === 'discount') {
      list = [...list].sort((a, b) => {
        const da = a.mrp > 0 ? (a.mrp - a.price) / a.mrp : 0;
        const db = b.mrp > 0 ? (b.mrp - b.price) / b.mrp : 0;
        return db - da;
      });
    }
    return list;
  }, [products, selectedCategory, selectedSubcategory, search, sortBy]);

  const favoriteProducts = useMemo(
    () => products.filter((p) => favorites.includes(p.id)),
    [products, favorites]
  );

  function showToast(text, actionLabel, onAction) {
    setToastMsg({ text, actionLabel, onAction });
    setTimeout(() => setToastMsg(null), 2600);
  }

  function toggleFavorite(product, e) {
    if (e) e.stopPropagation();
    const added = onToggleFavorite(product.id);
    showToast(
      added ? `❤️ Saved ${product.name} to Wishlist` : `Removed ${product.name} from Wishlist`,
      'View Wishlist',
      () => navigateTab('reorder')
    );
  }

  function addWithToast(product, variant) {
    if (Number(product?.stock ?? 0) <= 0) {
      showToast(`⚠️ "${product?.name}" is currently Out of Stock`);
      return false;
    }
    const added = onAddToCart(product, variant);
    if (!added) {
      showToast(`⚠️ Maximum available stock reached for ${product.name}`);
      return false;
    }
    showToast(`✓ Added ${product.name} (${variant.label})`, 'View Cart', () => openOverlay({ type: 'cart' }));
    return true;
  }

  function handleAddKit(items) {
    let addedAny = false;
    for (const row of items) {
      if (Number(row.product?.stock ?? 0) <= 0) continue;
      for (let i = 0; i < row.qty; i++) {
        if (onAddToCart(row.product)) addedAny = true;
      }
    }
    if (addedAny) openOverlay({ type: 'cart' });
    else showToast('⚠️ Selected kit items are currently Out of Stock');
  }

  function handleRepeatOrder(orderItems) {
    let added = 0;
    for (const oi of orderItems) {
      const prod = products.find((p) => p.id === oi.product_id || p.name === oi.product_name);
      if (prod && prod.stock > 0) {
        const vars = parseVariants(prod);
        const vMatch = vars.find((v) => v.label === oi.unit) || { label: oi.unit || prod.unit, price: prod.price, mrp: prod.mrp };
        for (let i = 0; i < (oi.qty || 1); i++) onAddToCart(prod, vMatch);
        added++;
      }
    }
    if (added > 0) {
      if (hasOverlay('track')) replaceTopOverlay({ type: 'cart' });
      else openOverlay({ type: 'cart' });
    }
  }

  function requireAuthThen(action, replaceCurrent = false) {
    const go = replaceCurrent ? replaceTopOverlay : openOverlay;
    if (user) {
      if (action === 'checkout') go({ type: 'checkout' });
      else if (action === 'parchhi') go({ type: 'parchhi' });
      return;
    }
    go({
      type: 'auth',
      reason:
        action === 'checkout'
          ? 'Create an account or sign in to complete your order!'
          : 'Sign in or create an account to send your Kirana Parchhi!',
      pendingAction: action,
    });
  }

  function startVoiceSearch() {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      alert('Voice search is supported in Chrome / Edge / Android browsers.');
      return;
    }
    const rec = new SR();
    rec.lang = lang === 'hi' ? 'hi-IN' : 'en-IN';
    rec.interimResults = false;
    setListening(true);
    rec.onresult = (ev) => {
      const spoken = ev.results?.[0]?.[0]?.transcript || '';
      if (spoken) {
        updateSearch(spoken);
      }
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    rec.start();
  }

  // Freshmart Editorial Card with Multi-Weight Variant Selector + Kinetic Animations
  function renderFreshCard(product) {
    const variants = parseVariants(product);
    const vIdx = Math.min(selectedVariantIdx[product.id] ?? (variants.length > 1 && variants[1].label === product.unit ? 1 : 0), variants.length - 1);
    const activeVar = variants[vIdx] || { label: product.unit, price: product.price, mrp: product.mrp };
    const cartKey = `${product.id}:${activeVar.label}`;
    const qty = cartMap[cartKey] || 0;

    const { whole, dec } = splitPrice(activeVar.price);
    const discountPct =
      activeVar.mrp > activeVar.price ? Math.round(((activeVar.mrp - activeVar.price) / activeVar.mrp) * 100) : 0;
    const outOfStock = product.stock <= 0;
    const isFav = favorites.includes(product.id);

    return (
      <div
        key={product.id}
        className="group reveal-pop bg-[#f8f9f8] hover:bg-white rounded-3xl border border-[#eaedeb] hover:border-[#013d35]/30 hover:shadow-xl hover:-translate-y-1 transition-all duration-300 p-3 sm:p-3.5 flex flex-col justify-between"
      >
        {/* Top Image Stage */}
        <div onClick={() => openOverlay({ type: 'product', productId: product.id, product })} className="relative cursor-pointer">
          <div className="bg-white rounded-2xl p-2 h-32 sm:h-36 flex items-center justify-center overflow-hidden">
            <ProductThumb product={product} className="w-full h-full" />
          </div>

          {discountPct > 0 && (
            <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-[#013d35] text-[#a6e75b] text-[10px] font-extrabold shadow-xs">
              {discountPct}% OFF
            </span>
          )}

          <button
            onClick={(e) => toggleFavorite(product, e)}
            aria-label="Save wishlist"
            className="absolute top-2 right-2 w-7 h-7 rounded-full bg-white shadow-xs flex items-center justify-center hover:scale-110 transition cursor-pointer"
          >
            <Heart className={`w-3.5 h-3.5 ${isFav ? 'fill-rose-500 text-rose-500 scale-110' : 'text-slate-400'}`} />
          </button>

          {outOfStock && (
            <div className="absolute inset-0 rounded-2xl bg-white/80 flex items-center justify-center">
              <span className="px-2.5 py-1 rounded-full bg-[#013d35] text-white text-[11px] font-bold">Sold Out</span>
            </div>
          )}
        </div>

        {/* Centered Editorial Title + Weight Selector Pills */}
        <div className="mt-2.5 space-y-1.5 text-center">
          <h4
            onClick={() => openOverlay({ type: 'product', productId: product.id, product })}
            className="cursor-pointer font-bold text-xs sm:text-sm text-[#0b221e] line-clamp-2 leading-snug min-h-[34px] sm:min-h-[38px]"
          >
            {lang === 'hi' && product.name_hi ? product.name_hi : product.name}
          </h4>

          {/* Interactive Multi-Weight Options */}
          <div className="flex flex-wrap items-center justify-center gap-1 pt-0.5">
            {variants.map((v, idx) => {
              const active = idx === vIdx;
              return (
                <button
                  key={v.label}
                  type="button"
                  onClick={() => setSelectedVariantIdx((prev) => ({ ...prev, [product.id]: idx }))}
                  className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold border transition cursor-pointer ${
                    active
                      ? 'bg-[#013d35] text-[#a6e75b] border-[#013d35]'
                      : 'bg-white text-slate-600 border-[#e2e6e3] hover:border-[#013d35]/50'
                  }`}
                >
                  {v.label}
                </button>
              );
            })}
          </div>

          <div onClick={() => openOverlay({ type: 'product', productId: product.id, product })} className="cursor-pointer flex items-baseline justify-center gap-1.5 pt-0.5">
            <span className="text-lg sm:text-xl font-black text-[#0b221e] tracking-tight">
              ₹{whole}
              <sup className="text-[10px] font-bold ml-0.5">.{dec}</sup>
            </span>
            {activeVar.mrp > activeVar.price && (
              <span className="text-[11px] text-slate-400 line-through">₹{activeVar.mrp}</span>
            )}
          </div>
        </div>

        {/* Wide Bottom Pill Add Button */}
        <div className="mt-2.5">
          {outOfStock ? (
            <button disabled className="w-full py-2 rounded-full bg-slate-200 text-slate-400 text-xs font-bold">
              Unavailable
            </button>
          ) : qty === 0 ? (
            <button
              onClick={() => addWithToast(product, activeVar)}
              className="w-full py-2 rounded-full bg-[#e9ecea] hover:bg-[#a6e75b] text-[#013d35] font-extrabold text-sm flex items-center justify-center transition cursor-pointer"
              aria-label={`Add ${product.name} ${activeVar.label}`}
            >
              <Plus className="w-4 h-4" />
            </button>
          ) : (
            <div className="w-full py-1 px-2 rounded-full bg-[#a6e75b] text-[#013d35] flex items-center justify-between shadow-sm">
              <button
                onClick={() => onUpdateQty(cartKey, qty - 1)}
                className="w-7 h-7 rounded-full bg-white/85 hover:bg-white flex items-center justify-center cursor-pointer"
                aria-label="Decrease"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <span className="font-black text-sm">{qty}</span>
              <button
                onClick={() => onUpdateQty(cartKey, qty + 1)}
                disabled={qty >= Number(product.stock ?? 0)}
                className="w-7 h-7 rounded-full bg-white/85 hover:bg-white flex items-center justify-center cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                aria-label="Increase"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-white mobile-page-pb lg:pb-0">
      {/* ==================== TOP HEADER (DEEP FOREST #013D35 + CUSTOM BRAND LOGO) ==================== */}
      <header className="sticky top-0 z-30 bg-[#013d35] text-white shadow-md safe-pt">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
          {/* Left: Brand Logo + Locality */}
          <div className="flex items-center gap-2 sm:gap-4 min-w-0">
            <button onClick={() => navigateTab('home')} className="cursor-pointer shrink-0">
              <BrandLogo variant="dark" size="sm" />
            </button>

            <div className="hidden sm:flex items-center gap-1 pl-3 border-l border-white/15 text-xs text-[#a6e75b] font-bold">
              <Zap className="w-3.5 h-3.5 fill-[#a6e75b] shrink-0" />
              <select
                value={selectedArea}
                onChange={(e) => setSelectedArea(e.target.value)}
                className="bg-transparent focus:outline-none cursor-pointer max-w-[165px] truncate text-white"
              >
                {areas.map((a) => (
                  <option key={a.id} value={a.name} className="text-slate-900">
                    {a.name}, Jobat ({a.eta})
                  </option>
                ))}
              </select>
              <ChevronDown className="w-3 h-3 text-[#a6e75b] shrink-0" />
            </div>
          </div>

          {/* Center Search Bar */}
          <div className="order-3 md:order-2 w-full md:flex-1 md:max-w-lg relative">
            <input
              type="text"
              value={search}
              onChange={(e) => updateSearch(e.target.value)}
              placeholder={lang === 'hi' ? 'आटा, दाल, तेल, चीनी खोजें...' : SEARCH_HINTS[hintIdx]}
              className="w-full pl-4 pr-20 py-2 text-xs sm:text-sm bg-white text-[#0b221e] rounded-full focus:outline-none focus:ring-2 focus:ring-[#a6e75b]"
            />
            <div className="absolute right-2 top-1 flex items-center gap-1">
              {search && (
                <button onClick={() => updateSearch('')} className="p-1.5 text-slate-400 hover:text-slate-700 cursor-pointer" aria-label="Clear search">
                  <X className="w-4 h-4" />
                </button>
              )}
              <button
                onClick={startVoiceSearch}
                title="Voice Search"
                className={`p-1.5 rounded-full cursor-pointer ${
                  listening ? 'bg-rose-500 text-white animate-pulse' : 'text-[#013d35] hover:bg-slate-100'
                }`}
              >
                <Mic className="w-4 h-4" />
              </button>
              <div className="p-1.5 text-slate-500">
                <Search className="w-4 h-4" />
              </div>
            </div>
          </div>

          {/* Right: Language + Track + Wishlist Heart + Cart + Profile (NO ADMIN BUTTONS!) */}
          <div className="order-2 md:order-3 flex items-center gap-1.5 sm:gap-2">
            <button
              onClick={() => setLang(lang === 'en' ? 'hi' : 'en')}
              className="px-2.5 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-xs font-bold flex items-center gap-1 cursor-pointer"
            >
              <Languages className="w-3.5 h-3.5 text-[#a6e75b]" />
              <span>{lang === 'en' ? 'हिं' : 'EN'}</span>
            </button>

            <button
              onClick={() => openOverlay({ type: 'track', initialQuery: lastOrderNumber })}
              className="hidden xl:flex items-center gap-1 px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-xs font-bold cursor-pointer"
            >
              <PackageSearch className="w-3.5 h-3.5 text-[#a6e75b]" />
              <span>Track</span>
            </button>

            {/* Notification Bell Icon with Live Unread Badge */}
            <button
              onClick={() => openOverlay({ type: 'notifications' })}
              aria-label="Open Notifications"
              title="Notifications & Offers"
              className="relative w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition cursor-pointer"
            >
              <Bell className={`w-4 h-4 ${unreadCount > 0 ? 'text-[#a6e75b]' : 'text-white'}`} />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[17px] h-[17px] px-1 rounded-full bg-[#ff5200] text-white text-[9px] font-black flex items-center justify-center border-2 border-[#013d35] animate-pulse">
                  {unreadCount}
                </span>
              )}
            </button>

            {/* Fixed Wishlist Header Button with Live Badge */}
            <button
              onClick={() => navigateTab('reorder')}
              aria-label="Open Wishlist"
              title="Wishlist & Reorder"
              className="relative w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition cursor-pointer"
            >
              <Heart className={`w-4 h-4 ${favorites.length > 0 ? 'fill-rose-400 text-rose-400' : 'text-white'}`} />
              {favorites.length > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[17px] h-[17px] px-1 rounded-full bg-rose-500 text-white text-[9px] font-black flex items-center justify-center border-2 border-[#013d35]">
                  {favorites.length}
                </span>
              )}
            </button>

            {/* Circular Cart Icon */}
            <button
              onClick={() => openOverlay({ type: 'cart' })}
              className="relative w-9 h-9 rounded-full bg-white text-[#013d35] flex items-center justify-center shadow-sm hover:scale-105 transition cursor-pointer"
              aria-label="Open Cart"
            >
              <ShoppingCart className="w-4 h-4" />
              {totalCartItems > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#a6e75b] text-[#013d35] text-[10px] font-black flex items-center justify-center border-2 border-[#013d35]">
                  {totalCartItems}
                </span>
              )}
            </button>

            {/* Circular Profile PP / Sign In */}
            {user ? (
              <button
                onClick={() => navigateTab('account')}
                className="w-9 h-9 rounded-full overflow-hidden border-2 border-[#a6e75b] bg-[#a6e75b] text-[#013d35] font-black text-xs flex items-center justify-center cursor-pointer"
                title={user.name}
              >
                {user.avatar_url ? (
                  <img src={user.avatar_url} alt={user.name} className="w-full h-full object-cover" />
                ) : (
                  user.name?.[0]?.toUpperCase()
                )}
              </button>
            ) : (
              <button
                onClick={() =>
                  openOverlay({
                    type: 'auth',
                    reason: 'Sign in or create an account to save addresses & order',
                    pendingAction: null,
                  })
                }
                className="px-3 py-1.5 rounded-full bg-[#a6e75b] text-[#013d35] text-xs font-black cursor-pointer"
              >
                Sign In
              </button>
            )}
          </div>
        </div>

        {/* LIVE RUNNING MARQUEE TICKER */}
        <div className="bg-[#012b25] border-t border-white/10 py-1.5 overflow-hidden">
          <div className="animate-marquee flex items-center gap-8 text-[11px] font-bold text-[#a6e75b]">
            {[...TICKER_ITEMS, ...TICKER_ITEMS].map((txt, i) => (
              <span key={i} className="inline-flex items-center gap-2 whitespace-nowrap">
                <span>{txt}</span>
                <span className="text-white/25">•</span>
              </span>
            ))}
          </div>
        </div>
      </header>

      {/* ==================== TAB 1: HOME ==================== */}
      {appTab === 'home' && (
        <div className="flex-1">
          {/* CURVED BOTANICAL HERO SECTION WITH FLOATING KINETIC MOTION */}
          {!search && selectedCategory === 'all' && (
            <section className="relative bg-[#013d35] text-white overflow-hidden pb-10 sm:pb-16">
              <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-5 sm:pt-8 grid grid-cols-1 md:grid-cols-12 items-center gap-6">
                <div className="md:col-span-7 space-y-4 z-10 animate-slide-up">
                  <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 text-[11px] font-bold text-[#a6e75b]">
                    <span className="w-2 h-2 rounded-full bg-[#a6e75b] animate-ping" />
                    <span>{settings.city} • Code: JOBAT50 (₹50 OFF)</span>
                  </div>
                  <h1 className="text-3xl sm:text-5xl font-black leading-[1.08] tracking-tight">
                    {lang === 'hi' ? (
                      <>
                        हम आपकी दुकान सीधे
                        <br />
                        आपके दरवाज़े तक लाते हैं
                      </>
                    ) : (
                      <>
                        We bring the store
                        <br />
                        to your door
                      </>
                    )}
                  </h1>
                  <p className="text-xs sm:text-sm text-emerald-100/85 max-w-md leading-relaxed">
                    {lang === 'hi'
                      ? 'जोबट में 15-20 मिनट में ताज़ा आटा, दाल, चावल, तेल और रोज़मर्रा का पूरा सामान हर वज़न पैक में पाएं।'
                      : 'Order fresh kirana essentials, chakki atta, pure oils & daily needs in multiple weight packs — delivered in 15–20 mins across Jobat.'}
                  </p>
                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <button
                      onClick={() => document.getElementById('you-might-need')?.scrollIntoView({ behavior: 'smooth' })}
                      className="px-6 py-3 rounded-full bg-[#a6e75b] hover:bg-[#96db47] text-[#013d35] font-black text-xs sm:text-sm shadow-lg cursor-pointer transition animate-pulse-lime"
                    >
                      Shop now
                    </button>
                    <button
                      onClick={() => requireAuthThen('parchhi')}
                      className="px-5 py-3 rounded-full bg-white/10 hover:bg-white/20 text-white font-bold text-xs sm:text-sm border border-white/20 cursor-pointer flex items-center gap-1.5"
                    >
                      <FileText className="w-4 h-4 text-[#a6e75b]" /> Send Kirana Parchhi
                    </button>
                  </div>
                </div>

                <div className="md:col-span-5 flex justify-center md:justify-end relative">
                  <img
                    src="https://res.cloudinary.com/dlrmxox6q/image/upload/f_auto,q_auto,w_900/v1797407137/yug-provision/site/site_hero-tote.jpg"
                    alt="Yug Provision Fresh Grocery Tote"
                    className="w-64 sm:w-80 md:w-96 rounded-full object-contain mix-blend-lighten animate-float-hero [mask-image:radial-gradient(closest-side,black_68%,transparent_100%)]"
                  />
                </div>
              </div>

              <svg
                viewBox="0 0 1440 70"
                className="absolute bottom-0 left-0 w-full h-7 sm:h-12 text-white fill-current pointer-events-none"
                preserveAspectRatio="none"
              >
                <path d="M0,0 Q720,85 1440,0 L1440,70 L0,70 Z" />
              </svg>
            </section>
          )}

          <div className="max-w-7xl mx-auto px-3 sm:px-6 py-5 space-y-10">
            {/* HORIZONTAL CATEGORY CARDS + LIME "SEE ALL" */}
            {!search && (
              <section className="flex gap-3 overflow-x-auto no-scrollbar pb-1">
                {categories.slice(0, 6).map((cat) => {
                  const active = selectedCategory === cat.slug;
                  return (
                    <button
                      key={cat.id}
                      onClick={() => selectCategory(active ? 'all' : cat.slug)}
                      className={`shrink-0 w-36 sm:w-44 rounded-3xl p-3.5 text-left transition cursor-pointer flex flex-col justify-between h-32 sm:h-36 border group ${
                        active
                          ? 'bg-[#e9f8d5] border-[#013d35] ring-2 ring-[#013d35]/20'
                          : 'bg-[#f6f7f6] hover:bg-[#eef2ef] border-[#eaedeb]'
                      }`}
                    >
                      <div>
                        <div className="font-extrabold text-xs sm:text-sm text-[#0b221e] line-clamp-1">
                          {lang === 'hi' && cat.name_hi ? cat.name_hi : cat.name}
                        </div>
                        <div className="text-[10px] text-slate-500 font-medium">Multi-weight packs</div>
                      </div>
                      <div className="flex justify-end">
                        <img
                          src={getCategoryStudioImage(cat.slug)}
                          alt={cat.name}
                          className="w-16 h-16 sm:w-20 sm:h-20 object-contain mix-blend-multiply group-hover:scale-110 transition-transform duration-300"
                        />
                      </div>
                    </button>
                  );
                })}

                <button
                  onClick={() => navigateTab('categories')}
                  className="shrink-0 w-28 sm:w-32 rounded-3xl bg-[#d6f89f] hover:bg-[#c5f476] p-4 flex flex-col items-center justify-center gap-2 cursor-pointer transition shimmer-card"
                >
                  <div className="w-9 h-9 rounded-full bg-[#013d35] text-[#a6e75b] flex items-center justify-center">
                    <ArrowRight className="w-4 h-4" />
                  </div>
                  <span className="font-black text-xs text-[#013d35]">See all</span>
                </button>
              </section>
            )}

            {/* "YOU MIGHT NEED" SECTION */}
            {!search && selectedCategory === 'all' && (
              <section id="you-might-need" className="space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="font-black text-xl sm:text-2xl text-[#0b221e] tracking-tight">
                    {lang === 'hi' ? 'रोज़मर्रा की ज़रूरतें' : 'You might need'}
                  </h2>
                  <button
                    onClick={() => navigateTab('categories')}
                    className="text-xs font-extrabold text-[#e65100] hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    See more <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-4">
                  {youMightNeed.map((p) => renderFreshCard(p))}
                </div>
              </section>
            )}

            {/* FEATURED STORE GUARANTEES (3 SHIMMER CARDS) */}
            {!search && selectedCategory === 'all' && (
              <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="rounded-3xl overflow-hidden border border-[#eaedeb] bg-white shadow-2xs shimmer-card">
                  <div className="h-20 bg-gradient-to-br from-[#ff5e1a] to-[#ff8533] p-4 flex items-center">
                    <span className="px-3 py-1 rounded-full bg-white text-[#ff5e1a] font-black text-xs">Fresh Kirana</span>
                  </div>
                  <div className="p-4">
                    <h3 className="font-black text-base text-[#0b221e]">Wholesale Town Rates</h3>
                    <p className="text-xs font-semibold text-amber-600 flex items-center gap-1 mt-1">
                      <Zap className="w-3.5 h-3.5 fill-amber-500" /> Delivery in 20 minutes
                    </p>
                  </div>
                </div>

                <div className="rounded-3xl overflow-hidden border border-[#eaedeb] bg-white shadow-2xs shimmer-card">
                  <div className="h-20 bg-gradient-to-br from-[#1d5eff] to-[#3b82f6] p-4 flex items-center">
                    <span className="px-3 py-1 rounded-full bg-white text-[#1d5eff] font-black text-xs">Doorstep Jobat</span>
                  </div>
                  <div className="p-4">
                    <h3 className="font-black text-base text-[#0b221e]">All 7 Jobat Wards</h3>
                    <p className="text-xs font-semibold text-blue-600 flex items-center gap-1 mt-1">
                      <Zap className="w-3.5 h-3.5 fill-blue-500" /> Free above ₹{settings.free_delivery_above}
                    </p>
                  </div>
                </div>

                <div className="rounded-3xl overflow-hidden border border-[#eaedeb] bg-white shadow-2xs shimmer-card">
                  <div className="h-20 bg-gradient-to-br from-[#0fb875] to-[#10b981] p-4 flex items-center">
                    <span className="px-3 py-1 rounded-full bg-white text-[#0fb875] font-black text-xs">Quality Assured</span>
                  </div>
                  <div className="p-4">
                    <h3 className="font-black text-base text-[#0b221e]">100% Genuine Brands</h3>
                    <p className="text-xs font-semibold text-emerald-700 flex items-center gap-1 mt-1">
                      <Zap className="w-3.5 h-3.5 fill-emerald-500" /> Fresh Stock & Multiple Sizes
                    </p>
                  </div>
                </div>
              </section>
            )}

            {/* 4-CARD CURVED-WAVE PROMO STRIP WITH SHIMMER */}
            {!search && selectedCategory === 'all' && (
              <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                {[
                  { top: 'Save', big: '₹50', sub: 'Use code JOBAT50 on ₹499+', bg: 'bg-[#fee2e2]', wave: '#b91c1c', img: '/images/cat-atta-dal.jpg', cat: 'atta-rice-dal' },
                  { top: 'Discount', big: '15%', sub: 'Pure Cooking Oils & Desi Ghee', bg: 'bg-[#fef3c7]', wave: '#d97706', img: '/images/cat-oil-ghee.jpg', cat: 'oil-ghee-masala' },
                  { top: 'Up to', big: '20%', sub: 'Surf, Soap & Home Care Packs', bg: 'bg-[#dbeafe]', wave: '#1d4ed8', img: '/images/cat-personal-clean.jpg', cat: 'cleaning-laundry' },
                  { top: 'Free', big: 'DELIVERY', sub: `Orders above ₹${settings.free_delivery_above} in Jobat`, bg: 'bg-[#ede9fe]', wave: '#6d28d9', img: '/images/rashan-combo.jpg', cat: 'combos' },
                ].map((card) => (
                  <button
                    key={card.big}
                    onClick={() => selectCategory(card.cat)}
                    className={`${card.bg} shimmer-card rounded-3xl overflow-hidden text-left relative pt-5 pb-3 px-4 flex flex-col justify-between min-h-[220px] sm:min-h-[250px] cursor-pointer group transition hover:-translate-y-1`}
                  >
                    <div className="relative z-10">
                      <div className="text-sm font-bold text-[#0b221e]">{card.top}</div>
                      <div className="text-2xl sm:text-3xl font-black tracking-tight" style={{ color: card.wave }}>
                        {card.big}
                      </div>
                      <p className="text-[11px] font-semibold text-slate-700 mt-1 leading-snug">{card.sub}</p>
                    </div>

                    <svg viewBox="0 0 300 100" className="absolute bottom-0 left-0 w-full h-24 pointer-events-none" preserveAspectRatio="none">
                      <path d="M0,35 Q150,-10 300,35 L300,100 L0,100 Z" fill={card.wave} />
                    </svg>

                    <div className="relative z-10 flex justify-center mt-2">
                      <img src={card.img} alt={card.sub} className="h-24 sm:h-28 object-contain rounded-xl bg-white p-1.5 shadow-lg group-hover:scale-105 transition" />
                    </div>
                  </button>
                ))}
              </section>
            )}

            {/* WEEKLY BEST SELLING ITEMS */}
            {!search && selectedCategory === 'all' && (
              <section className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-black text-xl sm:text-2xl text-[#0b221e] tracking-tight">Weekly best selling items</h2>
                  <button onClick={() => navigateTab('categories')} className="text-xs font-extrabold text-[#e65100] flex items-center gap-1 cursor-pointer">
                    See more <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
                  {categories.slice(0, 7).map((cat) => (
                    <button
                      key={cat.id}
                      onClick={() => setWeeklyCat(cat.slug)}
                      className={`shrink-0 px-4 py-2 rounded-full text-xs font-extrabold transition cursor-pointer ${
                        weeklyCat === cat.slug ? 'bg-[#013d35] text-white' : 'bg-[#f4f6f4] text-slate-600 hover:bg-[#e8ede9]'
                      }`}
                    >
                      {lang === 'hi' && cat.name_hi ? cat.name_hi : cat.name}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-4">
                  {weeklyProducts.map((p) => renderFreshCard(p))}
                </div>
              </section>
            )}

            {/* DEEP PLUM DELIVERY BANNER WITH FLOATING RIDER */}
            {!search && selectedCategory === 'all' && (
              <section className="rounded-3xl bg-[#5d103d] text-white overflow-hidden grid grid-cols-1 md:grid-cols-12 items-center shimmer-card">
                <div className="md:col-span-7 p-6 sm:p-10 space-y-4">
                  <h2 className="text-2xl sm:text-4xl font-black leading-tight">
                    Stay Home and Get All Your Essentials From Our Market!
                  </h2>
                  <p className="text-xs sm:text-sm text-pink-100/85 max-w-md">
                    Order directly online, upload your handwritten Kirana Parchhi, or ping Yug Provision Jobat on WhatsApp.
                  </p>
                  <div className="flex flex-wrap gap-3 pt-1">
                    <button onClick={() => requireAuthThen('parchhi')} className="px-5 py-2.5 rounded-full bg-[#a6e75b] text-[#013d35] font-black text-xs sm:text-sm cursor-pointer">
                      📝 Send Kirana Parchhi
                    </button>
                    <a
                      href={`https://wa.me/${(settings.whatsapp || '').replace(/\D/g, '')}`}
                      target="_blank"
                      rel="noreferrer"
                      className="px-5 py-2.5 rounded-full bg-white text-[#5d103d] font-black text-xs sm:text-sm flex items-center gap-1.5"
                    >
                      <MessageCircle className="w-4 h-4" /> WhatsApp Order
                    </a>
                  </div>
                </div>
                <div className="md:col-span-5 flex justify-center md:justify-end">
                  <img src="https://res.cloudinary.com/dlrmxox6q/image/upload/f_auto,q_auto,w_900/v1797407135/yug-provision/site/site_delivery-rider.jpg" alt="Yug Provision Delivery Partner" className="h-56 sm:h-72 object-contain mix-blend-lighten animate-float-slow" />
                </div>
              </section>
            )}

            {/* SMART MONTHLY RASHAN PLANNER */}
            {!search && selectedCategory === 'all' && <MonthlyRashanBuilder products={products} onAddKit={handleAddKit} />}

            {/* FULL FILTERED CATALOG */}
            <section className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  {(selectedCategory !== 'all' || search) && (
                    <button
                      onClick={goBackOrHome}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#f6f7f6] hover:bg-[#e9f8d5] border border-[#eaedeb] text-[#013d35] text-xs font-black cursor-pointer transition"
                      aria-label="Back to Store Home"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" /> Back
                    </button>
                  )}
                  <div>
                    <h2 className="font-black text-xl sm:text-2xl text-[#0b221e] tracking-tight">
                      {selectedCategory === 'all'
                        ? search
                          ? `Results for "${search}"`
                          : 'All Kirana Products'
                        : categories.find((c) => c.slug === selectedCategory)?.name}
                    </h2>
                    <p className="text-xs text-slate-500">{filteredProducts.length} items with multi-weight options</p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {selectedCategory !== 'all' && (
                    <button onClick={() => selectCategory('all')} className="px-3 py-1.5 rounded-full bg-[#013d35] text-white text-xs font-bold cursor-pointer">
                      Show All
                    </button>
                  )}
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value)}
                    className="text-xs font-bold bg-[#f6f7f6] border border-[#eaedeb] rounded-full px-3.5 py-2 text-[#0b221e] cursor-pointer"
                  >
                    <option value="featured">Sort: Featured</option>
                    <option value="discount">Highest Discount</option>
                    <option value="price_asc">Price: Low to High</option>
                    <option value="price_desc">Price: High to Low</option>
                  </select>
                </div>
              </div>

              {/* Subcategory Pills inside selected category */}
              {selectedCategory !== 'all' && categorySubcats.length > 0 && (
                <div className="flex items-center gap-2 overflow-x-auto pb-1.5 pt-1 scrollbar-hide">
                  <button
                    type="button"
                    onClick={() => setSelectedSubcategory('all')}
                    className={`shrink-0 px-3.5 py-1.5 rounded-full text-xs font-extrabold border transition cursor-pointer ${
                      selectedSubcategory === 'all'
                        ? 'bg-[#013d35] text-[#a6e75b] border-[#013d35] shadow-xs'
                        : 'bg-[#f6f7f6] text-slate-700 border-[#eaedeb] hover:border-[#013d35]/40'
                    }`}
                  >
                    All ({products.filter((p) => p.category_slug === selectedCategory).length})
                  </button>
                  {categorySubcats.map((sc) => {
                    const active = selectedSubcategory === sc.slug;
                    return (
                      <button
                        key={sc.id || sc.slug}
                        type="button"
                        onClick={() => setSelectedSubcategory(sc.slug)}
                        className={`shrink-0 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-extrabold border transition cursor-pointer ${
                          active
                            ? 'bg-[#013d35] text-[#a6e75b] border-[#013d35] shadow-xs'
                            : 'bg-white text-[#0b221e] border-[#e2e6e3] hover:bg-[#e9f8d5]/60 hover:border-[#013d35]/40'
                        }`}
                      >
                        <span>{sc.icon || '🏷️'}</span>
                        <span>{lang === 'hi' && sc.name_hi ? sc.name_hi : sc.name}</span>
                        <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${active ? 'bg-white/15 text-white' : 'bg-slate-100 text-slate-500'}`}>
                          {sc.count}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              {filteredProducts.length === 0 ? (
                <div className="rounded-3xl bg-[#f6f7f6] p-10 text-center space-y-3">
                  <div className="text-4xl">🛒</div>
                  <h3 className="font-black text-lg text-[#0b221e]">Item not found</h3>
                  <p className="text-xs text-slate-500">Send a Kirana Parchhi and Yug Provision will pack it for you!</p>
                  <button onClick={() => requireAuthThen('parchhi')} className="px-5 py-2.5 rounded-full bg-[#013d35] text-[#a6e75b] font-black text-xs cursor-pointer">
                    Send Kirana Parchhi
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-4">
                  {filteredProducts.map((p) => renderFreshCard(p))}
                </div>
              )}
            </section>
          </div>
        </div>
      )}

      {/* ==================== TAB 2: SPLIT CATEGORY BROWSER ==================== */}
      {appTab === 'categories' && (
        <main className="flex-1 max-w-7xl w-full mx-auto flex flex-col bg-white border-x border-[#eaedeb] min-h-[70vh]">
          <div className="px-3 sm:px-5 py-2.5 border-b border-[#eaedeb] bg-[#f8faf9] flex items-center justify-between">
            <button
              onClick={goBackOrHome}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-[#e2e6e3] hover:border-[#013d35] text-[#013d35] text-xs font-black cursor-pointer transition"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Back
            </button>
            <span className="text-xs font-black text-[#013d35]">All Kirana Categories</span>
            <span className="text-[11px] font-bold text-slate-500">{categories.length} sections</span>
          </div>

          <div className="flex flex-1 min-h-0">
            <aside className="w-20 sm:w-44 lg:w-56 border-r border-[#eaedeb] bg-[#f7f8f7] overflow-y-auto shrink-0">
              {categories.map((c) => {
                const active = splitCategory === c.slug;
                return (
                  <button
                    key={c.id}
                    onClick={() => setSplitCategory(c.slug)}
                    className={`w-full p-2.5 sm:p-3 flex flex-col sm:flex-row items-center gap-1.5 sm:gap-2.5 text-center sm:text-left border-l-4 transition cursor-pointer ${
                      active ? 'border-[#013d35] bg-white text-[#013d35] font-black' : 'border-transparent text-slate-600 hover:bg-slate-100 font-semibold'
                    }`}
                  >
                    <span className="text-2xl sm:text-xl">{c.icon}</span>
                    <span className="text-[10px] sm:text-xs leading-tight">{lang === 'hi' && c.name_hi ? c.name_hi : c.name}</span>
                  </button>
                );
              })}
            </aside>

            <div className="flex-1 p-3 sm:p-5 overflow-y-auto space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-black text-base sm:text-lg text-[#0b221e]">{categories.find((c) => c.slug === splitCategory)?.name}</h2>
                <span className="text-xs font-bold text-slate-500">{splitCategoryProducts.length} items</span>
              </div>
              {splitCategorySubcats.length > 0 && (
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-hide">
                  <button
                    type="button"
                    onClick={() => setSplitSubcategory('all')}
                    className={`shrink-0 px-3 py-1 rounded-full text-[11px] font-extrabold border cursor-pointer transition ${
                      splitSubcategory === 'all'
                        ? 'bg-[#013d35] text-[#a6e75b] border-[#013d35]'
                        : 'bg-[#f6f7f6] text-slate-700 border-[#eaedeb] hover:border-[#013d35]/40'
                    }`}
                  >
                    All ({products.filter((p) => p.category_slug === splitCategory).length})
                  </button>
                  {splitCategorySubcats.map((sc) => {
                    const active = splitSubcategory === sc.slug;
                    return (
                      <button
                        key={sc.id || sc.slug}
                        type="button"
                        onClick={() => setSplitSubcategory(sc.slug)}
                        className={`shrink-0 inline-flex items-center gap-1 px-3 py-1 rounded-full text-[11px] font-extrabold border cursor-pointer transition ${
                          active
                            ? 'bg-[#013d35] text-[#a6e75b] border-[#013d35]'
                            : 'bg-white text-slate-700 border-[#e2e6e3] hover:bg-[#e9f8d5]/60'
                        }`}
                      >
                        <span>{sc.icon || '🏷️'}</span>
                        <span>{lang === 'hi' && sc.name_hi ? sc.name_hi : sc.name}</span>
                        <span className={`text-[10px] ${active ? 'text-white/80' : 'text-slate-400'}`}>({sc.count})</span>
                      </button>
                    );
                  })}
                </div>
              )}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                {splitCategoryProducts.map((p) => renderFreshCard(p))}
              </div>
            </div>
          </div>
        </main>
      )}

      {/* ==================== TAB 3: WISHLIST & REORDER ==================== */}
      {appTab === 'reorder' && (
        <main className="flex-1 max-w-6xl w-full mx-auto px-3 sm:px-6 py-6 space-y-8 animate-slide-up">
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <button
                  onClick={goBackOrHome}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#f6f7f6] hover:bg-[#e9f8d5] border border-[#eaedeb] text-[#013d35] text-xs font-black cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" /> Back
                </button>
                <h2 className="font-black text-xl text-[#0b221e] flex items-center gap-2">
                  <Heart className="w-5 h-5 text-rose-500 fill-rose-500" /> My Saved Wishlist ({favoriteProducts.length})
                </h2>
              </div>
              {favoriteProducts.length > 0 && (() => {
                const inStockFavs = favoriteProducts.filter((p) => Number(p.stock ?? 0) > 0);
                const outStockCount = favoriteProducts.length - inStockFavs.length;
                return (
                  <button
                    disabled={inStockFavs.length === 0}
                    onClick={() => {
                      let added = 0;
                      inStockFavs.forEach((p) => {
                        if (onAddToCart(p)) added++;
                      });
                      if (added > 0) {
                        if (outStockCount > 0) {
                          showToast(`Added ${added} in-stock item(s) • ${outStockCount} sold-out skipped`);
                        }
                        openOverlay({ type: 'cart' });
                      } else {
                        showToast('⚠️ Saved wishlist items are currently Out of Stock');
                      }
                    }}
                    className={`px-4 py-2 rounded-full text-xs font-black transition ${
                      inStockFavs.length === 0
                        ? 'bg-slate-200 text-slate-400 cursor-not-allowed'
                        : 'bg-[#013d35] text-[#a6e75b] hover:bg-[#025247] cursor-pointer'
                    }`}
                  >
                    {inStockFavs.length === 0
                      ? 'All Wishlist Items Out of Stock'
                      : outStockCount > 0
                      ? `Add In-Stock to Cart (${inStockFavs.length})`
                      : 'Add All Wishlist to Cart'}
                  </button>
                );
              })()}
            </div>
            {favoriteProducts.length === 0 ? (
              <div className="bg-[#f6f7f6] rounded-3xl p-8 text-center space-y-3">
                <div className="text-4xl">❤️</div>
                <p className="text-sm font-bold text-[#0b221e]">Your Wishlist is empty</p>
                <p className="text-xs text-slate-500">Tap the heart icon on any product to save it here for quick monthly shopping!</p>
                <button onClick={() => navigateTab('home')} className="px-5 py-2.5 rounded-full bg-[#013d35] text-[#a6e75b] text-xs font-black cursor-pointer">
                  Browse Products
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-4">
                {favoriteProducts.map((p) => renderFreshCard(p))}
              </div>
            )}
          </section>

          <section className="space-y-3">
            <h2 className="font-black text-xl text-[#0b221e] flex items-center gap-2">
              <RotateCcw className="w-5 h-5 text-[#013d35]" /> Order Again (Past Orders)
            </h2>
            {!user ? (
              <div className="bg-[#f6f7f6] rounded-3xl p-6 text-center space-y-3">
                <p className="text-xs sm:text-sm text-slate-600">Sign in to view your past orders & repeat them in 1 tap.</p>
                <button
                  onClick={() =>
                    openOverlay({
                      type: 'auth',
                      reason: 'Sign in to view your order history',
                      pendingAction: null,
                    })
                  }
                  className="px-6 py-2.5 rounded-full bg-[#013d35] text-[#a6e75b] font-black text-xs cursor-pointer"
                >
                  Sign In / Create Account
                </button>
              </div>
            ) : userOrders.length === 0 ? (
              <div className="bg-[#f6f7f6] rounded-3xl p-6 text-xs text-slate-500">No orders yet on this account.</div>
            ) : (
              <div className="space-y-2.5">
                {userOrders.map((ord) => {
                  const isPaid = String(ord.payment_status || '').startsWith('Paid');
                  const canPay = ord.total > 0 && !isPaid && ord.status !== 'Cancelled';
                  return (
                  <div key={ord.id} className="bg-[#f8f9f8] rounded-2xl border border-[#eaedeb] p-4 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="font-black text-sm text-[#0b221e] flex items-center gap-2">
                        <span>#{ord.order_number}</span>
                        <span>• {ord.total > 0 ? `₹${ord.total}` : 'Bill Pending'}</span>
                        {ord.fulfillment_type === 'pickup' && (
                          <span className="px-2 py-0.5 rounded-full bg-[#e9f8d5] text-[#013d35] text-[10px]">🏪 PICKUP</span>
                        )}
                      </div>
                      <div className="text-xs text-slate-500">
                        {ord.created_at} • {ord.order_type === 'parchhi' ? 'Kirana Parchhi' : `${ord.items?.length || 0} items`} • {ord.status} ({ord.payment_status})
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {canPay && (
                        <button
                          onClick={() => openOverlay({ type: 'pay', orderId: ord.id, order: ord })}
                          className="px-4 py-2 rounded-full bg-[#a6e75b] text-[#013d35] text-xs font-black cursor-pointer"
                        >
                          💳 Pay ₹{ord.total} Now
                        </button>
                      )}
                      <button
                        onClick={() => openOverlay({ type: 'invoice', orderId: ord.id, order: ord })}
                        className="px-3.5 py-2 rounded-full border border-[#e8e8ed] bg-white text-[#0b221e] text-xs font-extrabold cursor-pointer"
                      >
                        🧾 Invoice
                      </button>
                      {ord.items?.length > 0 && (
                        <button
                          onClick={() => handleRepeatOrder(ord.items)}
                          className="px-4 py-2 rounded-full bg-[#013d35] text-white text-xs font-black flex items-center gap-1.5 cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" /> Repeat Order
                        </button>
                      )}
                    </div>
                  </div>
                  );
                })}
              </div>
            )}
          </section>
        </main>
      )}

      {/* ==================== TAB 4: ACCOUNT / PROFILE / ADDRESSES / HISTORY ==================== */}
      {appTab === 'account' && (
        <AccountView
          userBundle={userBundle}
          areas={areas}
          settings={settings}
          onOpenAuth={(reason) =>
            openOverlay({
              type: 'auth',
              reason: reason || '',
              pendingAction: null,
            })
          }
          onBundleUpdated={onAuthBundle}
          onLogout={onLogout}
          onRepeatOrder={handleRepeatOrder}
          onPayOrder={(ord) => openOverlay({ type: 'pay', orderId: ord.id, order: ord })}
          onOpenInvoice={(ord) => openOverlay({ type: 'invoice', orderId: ord.id, order: ord })}
          onOpenParchhi={() => requireAuthThen('parchhi')}
          onNavigate={navigateTab}
        />
      )}

      {/* ==================== TAB 5: ABOUT / CONTACT / PRIVACY / TERMS / DELETE ACCOUNT ==================== */}
      {['about', 'contact', 'privacy', 'terms', 'delete-account'].includes(appTab) && (
        <LegalInfoPages
          page={appTab}
          settings={settings}
          areas={areas}
          onBackHome={goBackOrHome}
          onNavigate={navigateTab}
          onAccountDeleted={onLogout}
        />
      )}

      {/* ==================== GLOBAL FOOTER ON ALL PAGES ==================== */}
      <GlobalFooter
        settings={settings}
        categories={categories}
        areas={areas}
        onNavigate={navigateTab}
        onSelectCategory={(slug) => selectCategory(slug)}
        onOpenParchhi={() => requireAuthThen('parchhi')}
        onOpenCart={() => openOverlay({ type: 'cart' })}
        onOpenTrack={() => openOverlay({ type: 'track', initialQuery: lastOrderNumber })}
      />

      {/* Store Closed Banner when Admin toggles Store Status */}
      {settings.store_open === '0' && (
        <div className="bg-amber-100 border-b border-amber-300 text-amber-950 text-xs font-extrabold text-center py-2 px-4">
          🕒 Store is currently closed ({settings.open_hours || 'Daily'}). You can still add items or send a Kirana Parchhi for the next opening slot!
        </div>
      )}

      {/* Auto Notification Permission / iPhone Safari Setup Prompt on Load */}
      {autoPromptMode && !livePopup && (
        <div
          className={`fixed ${
            totalCartItems > 0 ? 'mobile-above-cart' : 'mobile-above-nav'
          } lg:bottom-6 left-3 right-3 sm:left-auto sm:right-5 sm:w-[400px] z-50 bg-[#013d35] text-white rounded-3xl shadow-2xl border-2 border-[#a6e75b] p-4 animate-slide-up`}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-2xl bg-[#a6e75b] text-[#013d35] flex items-center justify-center shrink-0">
                <Bell className="w-5 h-5" />
              </div>
              <div>
                <h4 className="font-black text-sm text-[#a6e75b]">
                  {autoPromptMode === 'ios-guide'
                    ? 'iPhone Alerts Setup (Safari)'
                    : 'Allow Order & Offer Notifications'}
                </h4>
                <p className="text-[11px] text-emerald-100/90 leading-snug mt-0.5">
                  {autoPromptMode === 'ios-guide'
                    ? 'Safari me niche Share (⬆️) → "Add to Home Screen" karein for lock-screen alerts! Live popup & sound abhi activate karein:'
                    : 'Get instant alerts for Parchhi bills, order packing, delivery & Jobat deals.'}
                </p>
              </div>
            </div>
            <button onClick={dismissAutoPrompt} className="p-1 text-emerald-200 hover:text-white cursor-pointer" aria-label="Dismiss notification prompt">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="flex items-center justify-end gap-2 mt-3">
            <button
              onClick={dismissAutoPrompt}
              className="px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-[11px] font-bold cursor-pointer"
            >
              Later
            </button>
            <button
              disabled={enablingPush}
              onClick={async () => {
                setEnablingPush(true);
                try {
                  await requestPushPermission();
                  dismissAutoPrompt();
                } finally {
                  setEnablingPush(false);
                }
              }}
              className="px-4 py-1.5 rounded-full bg-[#a6e75b] hover:bg-[#96db47] text-[#013d35] text-xs font-black cursor-pointer inline-flex items-center gap-1.5 disabled:opacity-75"
            >
              {enablingPush && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {enablingPush ? 'Enabling...' : autoPromptMode === 'ios-guide' ? '🔊 Enable Live Alerts' : '🔔 Allow Notifications'}
            </button>
          </div>
        </div>
      )}

      {/* Live Incoming Real-Time Notification Card Toast */}
      {livePopup && (
        <div className="fixed mobile-below-header sm:top-20 right-3 left-3 sm:left-auto sm:w-96 z-50 bg-white rounded-3xl shadow-2xl border-2 border-[#013d35] overflow-hidden animate-slide-up">
          {livePopup.image_url && (
            <img src={livePopup.image_url} alt={livePopup.title} className="w-full h-36 object-cover border-b border-slate-100" />
          )}
          <div className="p-4 space-y-2">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-[#1ba672] animate-ping shrink-0" />
                <h4 className="font-black text-sm text-[#013d35]">{livePopup.title}</h4>
              </div>
              <button onClick={dismissLivePopup} className="p-1 rounded-full hover:bg-slate-100 text-slate-400 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">{livePopup.message}</p>
            {livePopup.cta_label && (
              <button
                onClick={() => {
                  markRead(livePopup.id);
                  handleNotificationAction(livePopup);
                  dismissLivePopup();
                }}
                className="px-4 py-2 rounded-full bg-[#a6e75b] hover:bg-[#95db45] text-[#013d35] text-xs font-black cursor-pointer"
              >
                {livePopup.cta_label} →
              </button>
            )}
          </div>
        </div>
      )}

      {/* Toast Notification (Cart & Wishlist) */}
      {toastMsg && (
        <div
          className={`fixed ${
            totalCartItems > 0 ? 'mobile-above-cart' : 'mobile-above-nav'
          } lg:bottom-20 right-3 z-40 bg-[#013d35] text-white px-4 py-2.5 rounded-full shadow-2xl flex items-center gap-3 animate-slide-up`}
        >
          <span className="text-xs font-bold">{toastMsg.text}</span>
          {toastMsg.actionLabel && (
            <button onClick={toastMsg.onAction} className="px-2.5 py-0.5 rounded-full bg-[#a6e75b] text-[#013d35] text-[11px] font-black cursor-pointer">
              {toastMsg.actionLabel}
            </button>
          )}
        </div>
      )}

      {/* Floating Cart Bar */}
      {totalCartItems > 0 && (
        <div className="fixed mobile-above-nav lg:bottom-5 left-3 right-3 lg:left-auto lg:right-6 lg:w-96 z-40">
          <button
            onClick={() => openOverlay({ type: 'cart' })}
            className="w-full py-2.5 px-4 rounded-full bg-[#013d35] text-white shadow-2xl flex items-center justify-between cursor-pointer border border-[#a6e75b]/40 animate-slide-up"
          >
            <div className="flex items-center gap-2.5">
              <div className="flex -space-x-2">
                {cart.slice(0, 3).map((c) => (
                  <div key={c.cartKey || c.id} className="w-8 h-8 rounded-full bg-white border-2 border-[#013d35] overflow-hidden shrink-0">
                    <ProductThumb product={c} className="w-full h-full" />
                  </div>
                ))}
              </div>
              <div className="text-left">
                <div className="text-xs font-black">{totalCartItems} {totalCartItems === 1 ? 'Item' : 'Items'} | ₹{cartTotal}</div>
                <div className="text-[10px] text-[#a6e75b] font-semibold">
                  {cartTotal >= Number(settings.free_delivery_above || 299)
                    ? 'FREE Delivery Unlocked'
                    : `Add ₹${Number(settings.free_delivery_above || 299) - cartTotal} for Free Delivery`}
                </div>
              </div>
            </div>
            <span className="px-4 py-1.5 rounded-full bg-[#a6e75b] text-[#013d35] text-xs font-black">View Basket →</span>
          </button>
        </div>
      )}

      {/* Mobile & Tablet App Bottom Navigation Bar */}
      <nav className="fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-lg border-t border-[#eaedeb] lg:hidden safe-pb">
        <div className="grid grid-cols-5 h-14">
          {[
            { id: 'home', icon: Home, label: 'Home' },
            { id: 'categories', icon: LayoutGrid, label: 'Categories' },
            { id: 'reorder', icon: Heart, label: `Wishlist`, badge: favorites.length },
            { id: 'parchhi', icon: FileText, label: 'Parchhi', action: () => requireAuthThen('parchhi') },
            { id: 'account', icon: User, label: user ? 'Profile' : 'Account' },
          ].map((nav) => {
            const Icon = nav.icon;
            const active = appTab === nav.id;
            return (
              <button
                key={nav.id}
                onClick={() => (nav.action ? nav.action() : navigateTab(nav.id))}
                className={`relative flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
                  active ? 'text-[#013d35] font-black' : 'text-slate-400 font-semibold'
                }`}
              >
                {nav.id === 'account' && user?.avatar_url ? (
                  <img src={user.avatar_url} alt={user.name} className={`w-5 h-5 rounded-full object-cover ${active ? 'ring-2 ring-[#013d35]' : ''}`} />
                ) : (
                  <Icon className={`w-5 h-5 ${nav.id === 'reorder' && favorites.length > 0 ? 'text-rose-500' : ''}`} />
                )}
                {nav.badge > 0 && (
                  <span className="absolute top-1.5 right-3.5 w-3.5 h-3.5 rounded-full bg-rose-500 text-white text-[8px] font-black flex items-center justify-center">
                    {nav.badge}
                  </span>
                )}
                <span className="text-[10px]">{nav.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Split Product Detail Modal with Weight Variants */}
      {quickProduct && (() => {
        const variants = parseVariants(quickProduct);
        const vIdx = Math.min(selectedVariantIdx[quickProduct.id] ?? (variants.length > 1 && variants[1].label === quickProduct.unit ? 1 : 0), variants.length - 1);
        const activeVar = variants[vIdx] || { label: quickProduct.unit, price: quickProduct.price, mrp: quickProduct.mrp };
        const { whole, dec } = splitPrice(activeVar.price);
        const disc = activeVar.mrp > activeVar.price ? Math.round(((activeVar.mrp - activeVar.price) / activeVar.mrp) * 100) : 0;
        const isFav = favorites.includes(quickProduct.id);

        return (
          <div
            onClick={(e) => {
              if (e.target === e.currentTarget) closeOverlay('product');
            }}
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-black/60 backdrop-blur-xs"
          >
            <div className="bg-white rounded-t-3xl sm:rounded-3xl max-w-2xl w-full overflow-hidden shadow-2xl animate-slide-up max-h-[92vh] flex flex-col">
              <div className="flex justify-end p-3 sm:hidden">
                <button onClick={() => closeOverlay('product')} className="p-2 rounded-full bg-slate-100 cursor-pointer" aria-label="Close product">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-5 sm:p-7 grid grid-cols-1 sm:grid-cols-2 gap-6 overflow-y-auto relative">
                <button onClick={() => closeOverlay('product')} className="hidden sm:flex absolute top-4 right-4 p-2 rounded-full bg-slate-100 hover:bg-slate-200 cursor-pointer" aria-label="Close product">
                  <X className="w-4 h-4" />
                </button>

                <div className="bg-[#f6f7f6] rounded-3xl p-5 flex items-center justify-center relative min-h-[240px]">
                  <ProductThumb product={quickProduct} className="w-full h-56" />
                  {disc > 0 && (
                    <div className="absolute top-3 left-3 w-14 h-14 rounded-full bg-[#013d35] text-[#a6e75b] flex flex-col items-center justify-center leading-none shadow-md">
                      <span className="text-sm font-black">{disc}%</span>
                      <span className="text-[9px] font-bold">DISCOUNT</span>
                    </div>
                  )}
                  {Number(quickProduct.stock ?? 0) <= 0 && (
                    <div className="absolute inset-0 rounded-3xl bg-white/75 flex items-center justify-center">
                      <span className="px-4 py-1.5 rounded-full bg-[#013d35] text-white text-xs font-black shadow">Sold Out • Unavailable</span>
                    </div>
                  )}
                </div>

                <div className="flex flex-col justify-between space-y-4">
                  <div className="space-y-2.5">
                    <div className="text-xs font-bold text-slate-400">{quickProduct.brand || 'Yug Provision'} • {activeVar.label}</div>
                    <h3 className="font-black text-2xl text-[#0b221e] leading-tight">{quickProduct.name}</h3>
                    {quickProduct.name_hi && <p className="text-sm text-slate-500">{quickProduct.name_hi}</p>}

                    {/* Pack Weight Variant Selector */}
                    <div className="space-y-1.5 pt-1">
                      <div className="text-[11px] font-extrabold text-slate-600 uppercase">Select Weight / Pack Size</div>
                      <div className="flex flex-wrap gap-1.5">
                        {variants.map((v, idx) => (
                          <button
                            key={v.label}
                            type="button"
                            onClick={() => setSelectedVariantIdx((prev) => ({ ...prev, [quickProduct.id]: idx }))}
                            className={`px-3 py-1.5 rounded-xl text-xs font-extrabold border cursor-pointer transition ${
                              idx === vIdx ? 'bg-[#013d35] text-[#a6e75b] border-[#013d35]' : 'bg-slate-50 text-slate-700 border-slate-200'
                            }`}
                          >
                            {v.label} • ₹{v.price}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 text-xs font-bold text-amber-600">
                      <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
                      <span>4.9 Rating</span>
                      <span className="text-slate-300">•</span>
                      <span className="text-rose-600 flex items-center gap-1">
                        <Flame className="w-3.5 h-3.5 fill-rose-500" /> Popular in Jobat
                      </span>
                    </div>

                    <div className="flex items-baseline gap-2 pt-1">
                      <span className="text-3xl font-black text-[#0b221e]">
                        ₹{whole}<sup className="text-sm font-bold">.{dec}</sup>
                      </span>
                      {activeVar.mrp > activeVar.price && (
                        <span className="text-sm text-slate-400 line-through">₹{activeVar.mrp}</span>
                      )}
                    </div>

                    {quickProduct.description && <p className="text-xs text-slate-600 leading-relaxed">{quickProduct.description}</p>}
                  </div>

                  <div className="space-y-2.5 pt-2">
                    {Number(quickProduct.stock ?? 0) <= 0 ? (
                      <div className="space-y-2">
                        <div className="p-2.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold text-center">
                          Currently Out of Stock — Save to Wishlist to buy once restocked!
                        </div>
                        <button
                          disabled
                          className="w-full py-3 rounded-full bg-slate-200 text-slate-400 font-black text-xs cursor-not-allowed"
                        >
                          Unavailable (Sold Out)
                        </button>
                      </div>
                    ) : (
                      <div className="flex gap-2">
                        <button
                          onClick={() => {
                            if (addWithToast(quickProduct, activeVar)) closeOverlay('product');
                          }}
                          className="flex-1 py-3 rounded-full border-2 border-[#013d35] text-[#013d35] hover:bg-[#013d35] hover:text-white font-black text-xs cursor-pointer transition"
                        >
                          Add to basket
                        </button>
                        <button
                          onClick={() => {
                            if (addWithToast(quickProduct, activeVar)) replaceTopOverlay({ type: 'cart' });
                          }}
                          className="flex-1 py-3 rounded-full bg-[#a6e75b] hover:bg-[#95db45] text-[#013d35] font-black text-xs cursor-pointer"
                        >
                          Buy now
                        </button>
                      </div>
                    )}

                    <button
                      onClick={(e) => toggleFavorite(quickProduct, e)}
                      className="w-full py-2 text-xs font-bold text-slate-600 hover:text-rose-600 flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Heart className={`w-3.5 h-3.5 ${isFav ? 'fill-rose-500 text-rose-500' : ''}`} />
                      {isFav ? 'SAVED IN WISHLIST' : 'ADD TO WISHLIST'}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Modals */}
      <CartDrawer
        open={cartOpen}
        onClose={() => closeOverlay('cart')}
        cart={cart}
        onUpdateQty={onUpdateQty}
        onClearCart={onClearCart}
        settings={settings}
        coupons={coupons}
        appliedCoupon={appliedCoupon}
        setAppliedCoupon={setAppliedCoupon}
        onProceedCheckout={() => requireAuthThen('checkout', true)}
      />

      <CheckoutModal
        open={checkoutOpen}
        onClose={() => closeOverlay('checkout')}
        cart={cart}
        areas={areas}
        selectedArea={selectedArea}
        settings={settings}
        appliedCoupon={appliedCoupon}
        userBundle={userBundle}
        onOpenInvoice={(ord) => openOverlay({ type: 'invoice', orderId: ord.id, order: ord })}
        onOrderSuccess={(order) => {
          onClearCart();
          setAppliedCoupon(null);
          setLastOrderNumber(order.order_number);
          onRefreshData();
        }}
      />

      <ParchhiModal
        open={parchhiOpen}
        onClose={() => closeOverlay('parchhi')}
        areas={areas}
        selectedArea={selectedArea}
        settings={settings}
        userBundle={userBundle}
        onOrderCreated={() => onRefreshData()}
      />

      <TrackOrderModal
        open={trackOpen}
        onClose={() => closeOverlay('track')}
        initialQuery={trackInitial}
        settings={settings}
        onRepeatOrder={handleRepeatOrder}
        onPayOrder={(ord) => openOverlay({ type: 'pay', orderId: ord.id, order: ord })}
        onOpenInvoice={(ord) => openOverlay({ type: 'invoice', orderId: ord.id, order: ord })}
      />

      <InvoiceModal
        open={!!invoiceOrderTarget}
        onClose={() => closeOverlay('invoice')}
        order={invoiceOrderTarget}
        settings={settings}
      />

      <NotificationsDrawer
        open={notifOpen}
        onClose={() => closeOverlay('notifications')}
        notifications={notifications}
        unreadCount={unreadCount}
        permission={pushPermission}
        onRequestPermission={requestPushPermission}
        onMarkRead={markRead}
        onMarkAllRead={markAllRead}
        onAction={(n) => handleNotificationAction(n, true)}
      />

      <PayOrderModal
        open={!!payOrderTarget}
        onClose={() => closeOverlay('pay')}
        order={payOrderTarget}
        settings={settings}
        onPaymentSuccess={() => {
          onRefreshData();
          showToast('✓ Payment submitted! Order status updated.');
        }}
      />

      <AuthModal
        open={authOpen}
        onClose={() => closeOverlay('auth')}
        areas={areas}
        reason={authReason}
        onAuthSuccess={(bundle) => {
          onAuthBundle(bundle, { mergeGuest: true });
          if (pendingAction === 'checkout') replaceTopOverlay({ type: 'checkout' });
          else if (pendingAction === 'parchhi') replaceTopOverlay({ type: 'parchhi' });
          else closeOverlay('auth');
        }}
      />
    </div>
  );
}
