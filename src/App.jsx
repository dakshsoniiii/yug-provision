import React, { useState, useEffect, useCallback, useRef, lazy, Suspense } from 'react';
import { apiFetch } from './api';
import Storefront from './components/Storefront';
import BrandLogo from './components/BrandLogo';

const AdminPanel = lazy(() => import('./components/AdminPanel'));

function isPrivateAdminRoute() {
  return (
    window.location.pathname === '/admin' ||
    window.location.pathname === '/yug-admin' ||
    window.location.hash === '#admin'
  );
}

function mergeCartLists(accountCart, guestCart) {
  const map = new Map();
  for (const item of accountCart || []) {
    const key = item.cartKey || `${item.id}:${item.unit}`;
    map.set(key, { ...item, cartKey: key });
  }
  for (const item of guestCart || []) {
    const key = item.cartKey || `${item.id}:${item.unit}`;
    if (map.has(key)) {
      const cur = map.get(key);
      map.set(key, { ...cur, qty: Math.min(cur.stock || 99, Math.max(cur.qty || 1, item.qty || 1)) });
    } else {
      map.set(key, { ...item, cartKey: key });
    }
  }
  return Array.from(map.values());
}

function readStoreCache() {
  try {
    const raw = localStorage.getItem('yug_store_cache');
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && Array.isArray(parsed.products) && parsed.products.length > 0) return parsed;
  } catch {}
  return null;
}

export default function App() {
  const cachedInit = useRef(readStoreCache()).current;
  const [view, setView] = useState(() => (isPrivateAdminRoute() ? 'admin' : 'store'));
  const [loading, setLoading] = useState(!cachedInit);
  const [settings, setSettings] = useState(() => cachedInit?.settings || {});
  const [categories, setCategories] = useState(() => cachedInit?.categories || []);
  const [subcategories, setSubcategories] = useState(() => cachedInit?.subcategories || []);
  const [areas, setAreas] = useState(() => cachedInit?.areas || []);
  const [coupons, setCoupons] = useState(() => cachedInit?.coupons || []);
  const [products, setProducts] = useState(() => cachedInit?.products || []);
  const [userBundle, setUserBundle] = useState(null);

  const [cart, setCart] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('yug_cart') || '[]');
    } catch {
      return [];
    }
  });
  const [favorites, setFavorites] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('yug_favorites') || '[]');
    } catch {
      return [];
    }
  });

  const cartRef = useRef(cart);
  const favoritesRef = useRef(favorites);
  useEffect(() => {
    cartRef.current = cart;
    localStorage.setItem('yug_cart', JSON.stringify(cart));
  }, [cart]);
  useEffect(() => {
    favoritesRef.current = favorites;
    localStorage.setItem('yug_favorites', JSON.stringify(favorites));
  }, [favorites]);

  useEffect(() => {
    const onRoute = () => setView(isPrivateAdminRoute() ? 'admin' : 'store');
    window.addEventListener('hashchange', onRoute);
    window.addEventListener('popstate', onRoute);
    return () => {
      window.removeEventListener('hashchange', onRoute);
      window.removeEventListener('popstate', onRoute);
    };
  }, []);

  const syncAccountCart = useCallback((nextCart) => {
    if (!localStorage.getItem('yug_user_token')) return;
    apiFetch('/auth/cart', { method: 'PUT', body: { cart: nextCart } }).catch(() => {});
  }, []);

  const syncAccountWishlist = useCallback((nextFavs) => {
    if (!localStorage.getItem('yug_user_token')) return;
    apiFetch('/auth/wishlist', { method: 'PUT', body: { wishlist: nextFavs } }).catch(() => {});
  }, []);

  const loadUserSession = useCallback(async () => {
    const token = localStorage.getItem('yug_user_token');
    if (!token) {
      setUserBundle(null);
      return;
    }
    try {
      const me = await apiFetch('/auth/me');
      setUserBundle(me);
      if (Array.isArray(me.cart)) {
        cartRef.current = me.cart;
        setCart(me.cart);
      }
      if (Array.isArray(me.wishlist)) {
        favoritesRef.current = me.wishlist;
        setFavorites(me.wishlist);
      }
    } catch {
      localStorage.removeItem('yug_user_token');
      setUserBundle(null);
    }
  }, []);

  const loadStoreData = useCallback(async () => {
    // Load user session in parallel so it never blocks storefront display
    loadUserSession();
    try {
      const init = await apiFetch('/store/init');
      setSettings(init.settings || {});
      setCategories(init.categories || []);
      setSubcategories(init.subcategories || []);
      setAreas(init.areas || []);
      setCoupons(init.coupons || []);
      const freshProducts = init.products || [];
      setProducts(freshProducts);

      // Keep live stock status synced on any items sitting in cart
      if (freshProducts.length > 0 && cartRef.current.length > 0) {
        const prodMap = new Map(freshProducts.map((p) => [Number(p.id), p]));
        let changed = false;
        const syncedCart = cartRef.current.map((c) => {
          const live = prodMap.get(Number(c.id));
          const liveStock = live ? Number(live.stock ?? 0) : 0;
          if (Number(c.stock ?? 0) !== liveStock) {
            changed = true;
            return { ...c, stock: liveStock };
          }
          return c;
        });
        if (changed) {
          cartRef.current = syncedCart;
          setCart(syncedCart);
        }
      }
      try {
        localStorage.setItem('yug_store_cache', JSON.stringify(init));
      } catch {}
    } catch (err) {
      console.error('Failed to load store data:', err);
    } finally {
      setLoading(false);
    }
  }, [loadUserSession]);

  useEffect(() => {
    loadStoreData();
  }, [loadStoreData]);

  function handleAuthBundle(bundle, { mergeGuest = false } = {}) {
    setUserBundle(bundle);
    if (mergeGuest && bundle?.user) {
      const guestCart = cartRef.current || [];
      const guestFavs = favoritesRef.current || [];
      const mergedCart = mergeCartLists(bundle.cart || [], guestCart);
      const mergedFavs = [...new Set([...(bundle.wishlist || []), ...guestFavs])];

      cartRef.current = mergedCart;
      favoritesRef.current = mergedFavs;
      setCart(mergedCart);
      setFavorites(mergedFavs);

      if (guestCart.length > 0) syncAccountCart(mergedCart);
      if (guestFavs.length > 0) syncAccountWishlist(mergedFavs);
    }
  }

  function handleAddToCart(product, selectedVariant = null) {
    const liveProd = products.find((p) => Number(p.id) === Number(product?.id)) || product;
    const availStock = Number(liveProd?.stock ?? 0);
    if (!liveProd || availStock <= 0 || liveProd.is_active === 0) {
      return false;
    }

    const unitLabel = selectedVariant?.label || liveProd.unit;
    const unitPrice = selectedVariant?.price ?? liveProd.price;
    const unitMrp = selectedVariant?.mrp ?? liveProd.mrp;
    const cartKey = `${liveProd.id}:${unitLabel}`;

    const prev = cartRef.current;
    const existing = prev.find((i) => (i.cartKey || `${i.id}:${i.unit}`) === cartKey);
    if (existing && existing.qty >= availStock) {
      return false;
    }

    const next = existing
      ? prev.map((i) =>
          (i.cartKey || `${i.id}:${i.unit}`) === cartKey
            ? { ...i, stock: availStock, qty: Math.min(availStock, i.qty + 1) }
            : i
        )
      : [
          ...prev,
          {
            ...liveProd,
            stock: availStock,
            unit: unitLabel,
            price: unitPrice,
            mrp: unitMrp,
            cartKey,
            qty: 1,
          },
        ];

    cartRef.current = next;
    setCart(next);
    syncAccountCart(next);
    return true;
  }

  function handleUpdateQty(cartKeyOrId, newQty) {
    const prev = cartRef.current;
    const match = (i) => (i.cartKey || `${i.id}:${i.unit}`) === cartKeyOrId || i.id === cartKeyOrId;
    const next =
      newQty <= 0
        ? prev.filter((i) => !match(i))
        : prev.flatMap((i) => {
            if (!match(i)) return [i];
            const liveProd = products.find((p) => Number(p.id) === Number(i.id)) || i;
            const availStock = Number(liveProd?.stock ?? 0);
            if (availStock <= 0) return [];
            return [{ ...i, stock: availStock, qty: Math.min(availStock, newQty) }];
          });
    cartRef.current = next;
    setCart(next);
    syncAccountCart(next);
  }

  function handleClearCart() {
    cartRef.current = [];
    setCart([]);
    syncAccountCart([]);
  }

  function handleToggleFavorite(productId) {
    const prev = favoritesRef.current;
    const exists = prev.includes(productId);
    const next = exists ? prev.filter((x) => x !== productId) : [...prev, productId];
    favoritesRef.current = next;
    setFavorites(next);
    syncAccountWishlist(next);
    return !exists;
  }

  async function handleLogout() {
    await apiFetch('/auth/logout', { method: 'POST' }).catch(() => {});
    localStorage.removeItem('yug_user_token');
    localStorage.removeItem('yug_cart');
    localStorage.removeItem('yug_favorites');
    cartRef.current = [];
    favoritesRef.current = [];
    setCart([]);
    setFavorites([]);
    setUserBundle(null);
  }

  function backToStore() {
    window.history.pushState({}, '', '/');
    setView('store');
    loadStoreData();
  }

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#013d35] gap-4">
        <div className="animate-float-hero">
          <BrandLogo variant="dark" size="lg" />
        </div>
      </div>
    );
  }

  if (view === 'admin') {
    return (
      <Suspense
        fallback={
          <div className="min-h-screen flex items-center justify-center bg-[#013d35] text-[#a6e75b] font-bold text-sm">
            Loading Admin Store OS...
          </div>
        }
      >
        <AdminPanel
          settings={settings}
          categories={categories}
          subcategories={subcategories}
          areas={areas}
          coupons={coupons}
          onBackToStore={backToStore}
          onRefreshStore={loadStoreData}
        />
      </Suspense>
    );
  }

  return (
    <Storefront
      settings={settings}
      categories={categories}
      subcategories={subcategories}
      products={products}
      areas={areas}
      coupons={coupons}
      cart={cart}
      favorites={favorites}
      userBundle={userBundle}
      onAuthBundle={handleAuthBundle}
      onLogout={handleLogout}
      onAddToCart={handleAddToCart}
      onUpdateQty={handleUpdateQty}
      onClearCart={handleClearCart}
      onToggleFavorite={handleToggleFavorite}
      onRefreshData={loadStoreData}
    />
  );
}
