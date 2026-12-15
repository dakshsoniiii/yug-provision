import { useState, useEffect, useRef, useCallback } from 'react';

const VALID_TABS = ['home', 'categories', 'reorder', 'account', 'about', 'contact', 'privacy', 'terms', 'delete-account'];

function parseInitialNav(defaultSplitCategory) {
  const savedState = window.history.state;
  if (savedState?.yugNav && savedState?.state) {
    return {
      state: {
        appTab: VALID_TABS.includes(savedState.state.appTab) ? savedState.state.appTab : 'home',
        selectedCategory: savedState.state.selectedCategory || 'all',
        splitCategory: savedState.state.splitCategory || defaultSplitCategory || 'atta-rice-dal',
        search: savedState.state.search || '',
        overlayStack: Array.isArray(savedState.state.overlayStack) ? savedState.state.overlayStack : [],
      },
      depth: Number(savedState.yugDepth || 0),
    };
  }

  const params = new URLSearchParams(window.location.search);
  const page = params.get('page');
  const view = params.get('view');
  const category = params.get('category');
  const productId = params.get('product');

  let appTab = 'home';
  if (page === 'wishlist') appTab = 'reorder';
  else if (page === 'account') appTab = 'account';
  else if (['about', 'contact', 'privacy', 'terms', 'delete-account'].includes(page)) appTab = page;
  else if (view === 'categories') appTab = 'categories';

  const overlayStack = [];
  if (productId && !Number.isNaN(Number(productId))) {
    overlayStack.push({ type: 'product', productId: Number(productId), product: null });
  }

  return {
    state: {
      appTab,
      selectedCategory: category || 'all',
      splitCategory: category || defaultSplitCategory || 'atta-rice-dal',
      search: '',
      overlayStack,
    },
    depth: 0,
  };
}

function buildUrl(nav) {
  if (
    window.location.pathname === '/admin' ||
    window.location.pathname === '/yug-admin' ||
    window.location.hash === '#admin'
  ) {
    return window.location.href;
  }

  const topOverlay = nav.overlayStack?.[nav.overlayStack.length - 1];
  if (topOverlay?.type === 'product' && (topOverlay.productId || topOverlay.product?.id)) {
    return `/?product=${encodeURIComponent(topOverlay.productId || topOverlay.product.id)}`;
  }

  if (['about', 'contact', 'privacy', 'terms', 'delete-account'].includes(nav.appTab)) {
    return `/?page=${nav.appTab}`;
  }
  if (nav.appTab === 'categories') return '/?view=categories';
  if (nav.appTab === 'reorder') return '/?page=wishlist';
  if (nav.appTab === 'account') return '/?page=account';
  if (nav.appTab === 'home' && nav.selectedCategory && nav.selectedCategory !== 'all') {
    return `/?category=${encodeURIComponent(nav.selectedCategory)}`;
  }
  return '/';
}

/**
 * Keeps every view tab, category filter, search state, and modal/drawer stack
 * synchronized with browser/Android history so hardware/browser Back closes only
 * the current feature instead of exiting the site.
 */
export function useAppNavigation(defaultSplitCategory) {
  const initialRef = useRef(null);
  if (!initialRef.current) {
    initialRef.current = parseInitialNav(defaultSplitCategory);
  }

  const [navState, setNavState] = useState(initialRef.current.state);
  const navRef = useRef(navState);
  const depthRef = useRef(initialRef.current.depth);
  const pendingPopRef = useRef(false);

  useEffect(() => {
    navRef.current = navState;
  }, [navState]);

  // Seed initial history entry & listen for browser/Android Back button (popstate)
  useEffect(() => {
    if (!window.history.state?.yugNav) {
      window.history.replaceState(
        { yugNav: true, yugDepth: depthRef.current, pushReason: 'init', state: navRef.current },
        '',
        buildUrl(navRef.current)
      );
    }

    const onPopState = (event) => {
      pendingPopRef.current = false;
      const incoming = event.state;
      if (incoming?.yugNav && incoming?.state) {
        depthRef.current = Number(incoming.yugDepth || 0);
        navRef.current = incoming.state;
        setNavState(incoming.state);
        if (typeof incoming.restoreScrollY === 'number' && (!incoming.state.overlayStack || incoming.state.overlayStack.length === 0)) {
          requestAnimationFrame(() => {
            window.scrollTo({ top: incoming.restoreScrollY, behavior: 'auto' });
          });
        }
      } else {
        // Fallback reset to Home if an external/unmanaged history entry appears
        const fallback = {
          appTab: 'home',
          selectedCategory: 'all',
          splitCategory: defaultSplitCategory || 'atta-rice-dal',
          search: '',
          overlayStack: [],
        };
        depthRef.current = 0;
        navRef.current = fallback;
        setNavState(fallback);
      }
    };

    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [defaultSplitCategory]);

  const commitPush = useCallback((nextState, pushReason = 'nav') => {
    // Save current scroll position on outgoing history entry before pushing new view
    const currentHist = window.history.state || {};
    if (currentHist.yugNav) {
      window.history.replaceState(
        { ...currentHist, restoreScrollY: window.scrollY },
        '',
        window.location.pathname + window.location.search
      );
    }
    const nextDepth = depthRef.current + 1;
    depthRef.current = nextDepth;
    navRef.current = nextState;
    window.history.pushState(
      { yugNav: true, yugDepth: nextDepth, pushReason, state: nextState },
      '',
      buildUrl(nextState)
    );
    setNavState(nextState);
  }, []);

  const commitReplace = useCallback((nextState, pushReason) => {
    const currentHist = window.history.state || {};
    navRef.current = nextState;
    window.history.replaceState(
      {
        yugNav: true,
        yugDepth: depthRef.current,
        pushReason: pushReason || currentHist.pushReason || 'nav',
        state: nextState,
      },
      '',
      buildUrl(nextState)
    );
    setNavState(nextState);
  }, []);

  const triggerBack = useCallback(() => {
    if (pendingPopRef.current) return false;
    if (depthRef.current > 0) {
      pendingPopRef.current = true;
      window.history.back();
      setTimeout(() => {
        pendingPopRef.current = false;
      }, 300);
      return true;
    }
    return false;
  }, []);

  const navigateTab = useCallback(
    (tab, options = {}) => {
      const cur = navRef.current;
      const isAlreadyHomeRoot =
        tab === 'home' &&
        cur.appTab === 'home' &&
        cur.selectedCategory === 'all' &&
        !cur.search &&
        cur.overlayStack.length === 0;

      if (isAlreadyHomeRoot) {
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }

      if (cur.appTab === tab && cur.overlayStack.length === 0 && !options.force) {
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }

      const next = {
        ...cur,
        appTab: tab,
        selectedCategory: tab === 'home' ? 'all' : cur.selectedCategory,
        search: tab === 'home' ? '' : cur.search,
        overlayStack: [],
      };
      commitPush(next, 'tab');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [commitPush]
  );

  const selectCategory = useCallback(
    (slug) => {
      const cur = navRef.current;
      if (slug === 'all') {
        if (window.history.state?.pushReason === 'category' && triggerBack()) {
          return;
        }
        if (cur.appTab === 'home' && cur.selectedCategory === 'all' && cur.overlayStack.length === 0) {
          return;
        }
        commitPush({ ...cur, appTab: 'home', selectedCategory: 'all', overlayStack: [] }, 'tab');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }

      if (cur.appTab === 'home' && cur.selectedCategory === slug && cur.overlayStack.length === 0) {
        return;
      }
      commitPush(
        {
          ...cur,
          appTab: 'home',
          selectedCategory: slug,
          splitCategory: slug,
          search: '',
          overlayStack: [],
        },
        'category'
      );
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [commitPush, triggerBack]
  );

  const setSplitCategory = useCallback(
    (slug) => {
      const cur = navRef.current;
      if (cur.splitCategory === slug) return;
      commitReplace({ ...cur, splitCategory: slug });
    },
    [commitReplace]
  );

  const updateSearch = useCallback(
    (value) => {
      const cur = navRef.current;
      const wasEmpty = !cur.search;
      const isEmpty = !value;

      if (wasEmpty && !isEmpty) {
        commitPush({ ...cur, appTab: 'home', search: value, overlayStack: [] }, 'search');
      } else if (!wasEmpty && isEmpty) {
        if (window.history.state?.pushReason === 'search' && triggerBack()) {
          return;
        }
        commitReplace({ ...cur, search: '' }, 'tab');
      } else if (cur.search !== value || cur.appTab !== 'home') {
        commitReplace({ ...cur, appTab: 'home', search: value });
      }
    },
    [commitPush, commitReplace, triggerBack]
  );

  const openOverlay = useCallback(
    (overlay) => {
      const cur = navRef.current;
      const top = cur.overlayStack[cur.overlayStack.length - 1];
      if (top?.type === overlay.type) {
        const replaced = [...cur.overlayStack.slice(0, -1), overlay];
        commitReplace({ ...cur, overlayStack: replaced }, 'overlay');
        return;
      }
      const filtered = cur.overlayStack.filter((o) => o.type !== overlay.type);
      commitPush({ ...cur, overlayStack: [...filtered, overlay] }, 'overlay');
    },
    [commitPush, commitReplace]
  );

  const replaceTopOverlay = useCallback(
    (overlay) => {
      const cur = navRef.current;
      const base = cur.overlayStack.slice(0, Math.max(0, cur.overlayStack.length - 1));
      const filtered = base.filter((o) => o.type !== overlay.type);
      commitReplace({ ...cur, overlayStack: [...filtered, overlay] }, 'overlay');
    },
    [commitReplace]
  );

  const closeOverlay = useCallback(
    (type) => {
      const cur = navRef.current;
      const top = cur.overlayStack[cur.overlayStack.length - 1];
      if (!top) return;

      const targetType = type || top.type;
      if (top.type === targetType && triggerBack()) {
        return;
      }
      commitReplace({
        ...cur,
        overlayStack: cur.overlayStack.filter((o) => o.type !== targetType),
      });
    },
    [commitReplace, triggerBack]
  );

  const replaceOverlaysAndNavigate = useCallback(
    ({ tab, category, overlay }) => {
      const cur = navRef.current;
      const next = {
        ...cur,
        appTab: tab || cur.appTab,
        selectedCategory: category !== undefined ? category : tab === 'home' ? 'all' : cur.selectedCategory,
        overlayStack: overlay ? [overlay] : [],
      };
      commitReplace(next, overlay ? 'overlay' : 'tab');
      if (!overlay) window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [commitReplace]
  );

  const goBackOrHome = useCallback(() => {
    if (triggerBack()) return;
    const cur = navRef.current;
    if (cur.overlayStack.length > 0 || cur.appTab !== 'home' || cur.selectedCategory !== 'all' || cur.search) {
      commitReplace(
        {
          ...cur,
          appTab: 'home',
          selectedCategory: 'all',
          search: '',
          overlayStack: [],
        },
        'init'
      );
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [commitReplace, triggerBack]);

  // Close topmost overlay cleanly on Escape key
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && navRef.current.overlayStack.length > 0) {
        closeOverlay();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [closeOverlay]);

  const topOverlay = navState.overlayStack[navState.overlayStack.length - 1] || null;
  const getOverlay = (type) => navState.overlayStack.find((o) => o.type === type) || null;

  return {
    navState,
    topOverlay,
    hasOverlay: (type) => navState.overlayStack.some((o) => o.type === type),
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
  };
}
