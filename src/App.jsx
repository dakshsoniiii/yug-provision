import React, { useState, useEffect, useCallback } from 'react';
import { apiFetch } from './api';
import Storefront from './components/Storefront';
import AdminPanel from './components/AdminPanel';
import BrandLogo from './components/BrandLogo';

function isPrivateAdminRoute() {
  return (
    window.location.pathname === '/admin' ||
    window.location.pathname === '/yug-admin' ||
    window.location.hash === '#admin'
  );
}

export default function App() {
  const [view, setView] = useState(() => (isPrivateAdminRoute() ? 'admin' : 'store'));
  const [loading, setLoading] = useState(true);
  const [settings, setSettings] = useState({});
  const [categories, setCategories] = useState([]);
  const [areas, setAreas] = useState([]);
  const [coupons, setCoupons] = useState([]);
  const [products, setProducts] = useState([]);
  const [userBundle, setUserBundle] = useState(null);

  const [cart, setCart] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('yug_cart') || '[]');
    } catch {
      return [];
    }
  });

  useEffect(() => {
    localStorage.setItem('yug_cart', JSON.stringify(cart));
  }, [cart]);

  useEffect(() => {
    const onRoute = () => setView(isPrivateAdminRoute() ? 'admin' : 'store');
    window.addEventListener('hashchange', onRoute);
    window.addEventListener('popstate', onRoute);
    return () => {
      window.removeEventListener('hashchange', onRoute);
      window.removeEventListener('popstate', onRoute);
    };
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
    } catch {
      localStorage.removeItem('yug_user_token');
      setUserBundle(null);
    }
  }, []);

  const loadStoreData = useCallback(async () => {
    try {
      const [boot, prods] = await Promise.all([
        apiFetch('/store/bootstrap'),
        apiFetch('/products'),
      ]);
      setSettings(boot.settings);
      setCategories(boot.categories);
      setAreas(boot.areas);
      setCoupons(boot.coupons);
      setProducts(prods);
      await loadUserSession();
    } catch (err) {
      console.error('Failed to load store data:', err);
    } finally {
      setLoading(false);
    }
  }, [loadUserSession]);

  useEffect(() => {
    loadStoreData();
  }, [loadStoreData]);

  function handleAddToCart(product, selectedVariant = null) {
    const unitLabel = selectedVariant?.label || product.unit;
    const unitPrice = selectedVariant?.price ?? product.price;
    const unitMrp = selectedVariant?.mrp ?? product.mrp;
    const cartKey = `${product.id}:${unitLabel}`;

    setCart((prev) => {
      const existing = prev.find((i) => (i.cartKey || `${i.id}:${i.unit}`) === cartKey);
      if (existing) {
        return prev.map((i) =>
          (i.cartKey || `${i.id}:${i.unit}`) === cartKey
            ? { ...i, qty: Math.min(product.stock || 99, i.qty + 1) }
            : i
        );
      }
      return [
        ...prev,
        {
          ...product,
          unit: unitLabel,
          price: unitPrice,
          mrp: unitMrp,
          cartKey,
          qty: 1,
        },
      ];
    });
  }

  function handleUpdateQty(cartKeyOrId, newQty) {
    setCart((prev) => {
      const match = (i) => (i.cartKey || `${i.id}:${i.unit}`) === cartKeyOrId || i.id === cartKeyOrId;
      if (newQty <= 0) return prev.filter((i) => !match(i));
      return prev.map((i) => (match(i) ? { ...i, qty: newQty } : i));
    });
  }

  function handleClearCart() {
    setCart([]);
  }

  async function handleLogout() {
    await apiFetch('/auth/logout', { method: 'POST' }).catch(() => {});
    localStorage.removeItem('yug_user_token');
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
      <AdminPanel
        settings={settings}
        categories={categories}
        areas={areas}
        coupons={coupons}
        onBackToStore={backToStore}
        onRefreshStore={loadStoreData}
      />
    );
  }

  return (
    <Storefront
      settings={settings}
      categories={categories}
      products={products}
      areas={areas}
      coupons={coupons}
      cart={cart}
      userBundle={userBundle}
      onAuthBundle={setUserBundle}
      onLogout={handleLogout}
      onAddToCart={handleAddToCart}
      onUpdateQty={handleUpdateQty}
      onClearCart={handleClearCart}
      onRefreshData={loadStoreData}
    />
  );
}
