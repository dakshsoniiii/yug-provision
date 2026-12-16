import { useState, useEffect, useCallback, useRef } from 'react';
import { apiFetch, API_BASE } from '../api';

function getViewerKey(userId) {
  if (userId) return `u:${userId}`;
  let gk = localStorage.getItem('yug_guest_key');
  if (!gk) {
    gk = `g:${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem('yug_guest_key', gk);
  }
  return gk;
}

function detectPlatform() {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return { isIOS: false, isStandalone: false, supportsNative: false };
  }
  const ua = navigator.userAgent || '';
  const isIOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isStandalone =
    Boolean(window.matchMedia?.('(display-mode: standalone)')?.matches) || window.navigator.standalone === true;
  const supportsNative =
    'Notification' in window && typeof window.Notification?.requestPermission === 'function';
  return { isIOS, isStandalone, supportsNative };
}

function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

let sharedAudioCtx = null;

function unlockAudioContext() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    if (!sharedAudioCtx) sharedAudioCtx = new AudioCtx();
    if (sharedAudioCtx.state === 'suspended') {
      sharedAudioCtx.resume().catch(() => {});
    }
  } catch (_) {}
}

function playGentleChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    if (!sharedAudioCtx) sharedAudioCtx = new AudioCtx();
    if (sharedAudioCtx.state === 'suspended') {
      sharedAudioCtx.resume().catch(() => {});
    }
    const ctx = sharedAudioCtx;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.14);
    gain.gain.setValueAtTime(0.06, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.25);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.26);
  } catch (_) {}
}

async function showNativeBrowserNotification(notif) {
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
  const options = {
    body: notif.message,
    icon: '/favicon.png',
    badge: '/favicon.png',
    image: notif.image_url || undefined,
    tag: `yug-notif-${notif.id}`,
    data: { url: '/' },
  };
  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg && reg.showNotification) {
        await reg.showNotification(notif.title, options);
        return;
      }
    }
    new Notification(notif.title, options);
  } catch (_) {}
}

async function ensureWebPushSubscribed(viewerKey) {
  try {
    if (
      typeof window === 'undefined' ||
      !('serviceWorker' in navigator) ||
      !('PushManager' in window) ||
      typeof Notification === 'undefined' ||
      Notification.permission !== 'granted'
    ) {
      return false;
    }
    const reg = await navigator.serviceWorker.ready;
    if (!reg || !reg.pushManager) return false;

    let sub = await reg.pushManager.getSubscription();
    if (!sub) {
      const { publicKey } = await apiFetch('/push/vapid-public-key');
      if (!publicKey) return false;
      sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(publicKey),
      });
    }
    if (sub) {
      await apiFetch('/push/subscribe', {
        method: 'POST',
        body: { subscription: sub.toJSON ? sub.toJSON() : sub, viewer_key: viewerKey },
      });
      return true;
    }
  } catch (_) {}
  return false;
}

export function useNotifications(userId, onRefreshStore) {
  const { isIOS, isStandalone, supportsNative } = detectPlatform();
  const [notifications, setNotifications] = useState([]);
  const [livePopup, setLivePopup] = useState(null);
  const [permission, setPermission] = useState(() => {
    if (supportsNative) return Notification.permission;
    if (isIOS && !isStandalone) return 'ios-safari-tab';
    return 'unsupported';
  });
  const [autoPromptMode, setAutoPromptMode] = useState(null); // null | 'native' | 'ios-guide'
  const viewerKey = getViewerKey(userId);
  const popupTimerRef = useRef(null);
  const firstGestureAttemptedRef = useRef(false);
  const latestNotifIdRef = useRef(0);
  const hasLoadedOnceRef = useRef(false);

  const showLiveAlert = useCallback((incoming, alsoNative = false) => {
    setLivePopup(incoming);
    clearTimeout(popupTimerRef.current);
    popupTimerRef.current = setTimeout(() => setLivePopup(null), 8500);
    playGentleChime();
    if (alsoNative) showNativeBrowserNotification(incoming);
  }, []);

  const loadNotifications = useCallback(
    async ({ popupIfNew = false } = {}) => {
      try {
        const list = await apiFetch(`/notifications?viewer_key=${encodeURIComponent(viewerKey)}`);
        setNotifications(list);
        if (Array.isArray(list) && list.length > 0) {
          const newest = list[0];
          if (hasLoadedOnceRef.current && popupIfNew && newest.id > latestNotifIdRef.current && !newest.is_read) {
            showLiveAlert(newest, false);
          }
          if (newest.id > latestNotifIdRef.current) {
            latestNotifIdRef.current = newest.id;
          }
        }
        hasLoadedOnceRef.current = true;
      } catch (_) {}
    },
    [viewerKey, showLiveAlert]
  );

  const requestPushPermission = useCallback(async () => {
    unlockAudioContext();
    if (!supportsNative) {
      if (isIOS && !isStandalone) {
        playGentleChime();
        setLivePopup({
          id: 'ios-sound-ready',
          title: 'Live In-App Sound & Popup Alerts ON! 🔔',
          message:
            'Is Safari tab me alerts active hain! Phone lock-screen alerts ke liye niche Share (⬆️) → "Add to Home Screen" karein.',
          type: 'info',
        });
        clearTimeout(popupTimerRef.current);
        popupTimerRef.current = setTimeout(() => setLivePopup(null), 7000);
        return 'ios-safari-tab';
      }
      return 'unsupported';
    }

    try {
      const res = await Notification.requestPermission();
      setPermission(res);
      if (res !== 'default') {
        setAutoPromptMode(null);
      }
      if (res === 'granted') {
        playGentleChime();
        await ensureWebPushSubscribed(viewerKey);
        showNativeBrowserNotification({
          id: 'welcome',
          title: 'Yug Provision Alerts Enabled! 🔔',
          message: 'Ab aapko har order status, Parchhi bill aur Jobat offer ka instant alert milega.',
        });
      }
      return res;
    } catch (_) {
      return permission;
    }
  }, [supportsNative, isIOS, isStandalone, permission, viewerKey]);

  // Register Service Worker, persist browser/PWA storage, listen for push messages, and re-sync VAPID subscription if granted
  useEffect(() => {
    if (navigator.storage?.persist) {
      navigator.storage.persist().catch(() => {});
    }
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker
        .register('/sw.js')
        .then(() => {
          if (supportsNative && Notification.permission === 'granted') {
            ensureWebPushSubscribed(viewerKey);
          }
        })
        .catch(() => {});

      const onSwMessage = (ev) => {
        if (ev.data?.type === 'YUG_PUSH_RECEIVED') {
          loadNotifications({ popupIfNew: true });
          if (onRefreshStore) onRefreshStore();
        }
      };
      navigator.serviceWorker.addEventListener('message', onSwMessage);
      return () => navigator.serviceWorker.removeEventListener('message', onSwMessage);
    }
  }, [supportsNative, viewerKey, loadNotifications, onRefreshStore]);

  // Unlock audio on first touch
  useEffect(() => {
    const onFirstTouch = () => unlockAudioContext();
    window.addEventListener('pointerdown', onFirstTouch, { passive: true, once: true });
    return () => window.removeEventListener('pointerdown', onFirstTouch);
  }, []);

  // Automatically request notification permission on site load (with gesture fallback & iOS Safari prompt)
  useEffect(() => {
    if (sessionStorage.getItem('yug_notif_prompt_dismissed') === '1') return;

    if (supportsNative && Notification.permission === 'default') {
      const timer = setTimeout(async () => {
        try {
          const res = await Notification.requestPermission();
          setPermission(res);
          if (res === 'granted') {
            setAutoPromptMode(null);
            await ensureWebPushSubscribed(viewerKey);
            showNativeBrowserNotification({
              id: 'welcome',
              title: 'Yug Provision Alerts Enabled! 🔔',
              message: 'Instant order status, Parchhi bill & Jobat offers are now ON!',
            });
            return;
          }
          if (res === 'default') {
            setAutoPromptMode('native');
          }
        } catch (_) {
          // Safari / Mobile Chrome blocks non-gesture requestPermission -> show 1-tap prompt & arm first gesture
          setAutoPromptMode('native');
        }
      }, 650);

      const onGestureAsk = () => {
        if (firstGestureAttemptedRef.current) return;
        if (sessionStorage.getItem('yug_notif_prompt_dismissed') === '1') return;
        firstGestureAttemptedRef.current = true;
        if (typeof Notification !== 'undefined' && Notification.permission === 'default') {
          requestPushPermission();
        }
      };
      window.addEventListener('pointerdown', onGestureAsk, { passive: true, once: true });

      return () => {
        clearTimeout(timer);
        window.removeEventListener('pointerdown', onGestureAsk);
      };
    }

    if (isIOS && !isStandalone && !supportsNative) {
      const timer = setTimeout(() => {
        setAutoPromptMode('ios-guide');
      }, 850);
      return () => clearTimeout(timer);
    }
  }, [supportsNative, isIOS, isStandalone, requestPushPermission, viewerKey]);

  // Real-Time SSE Stream + Auto-Reconnect + iPhone/Android Foreground Wakeup Sync
  useEffect(() => {
    loadNotifications({ popupIfNew: false });

    let es = null;
    let reconnectTimer = null;
    let closedByCleanup = false;
    let retryDelayMs = 3000;
    let lastWakeSyncAt = Date.now();

    const connectSse = () => {
      if (closedByCleanup || document.hidden) return;
      try {
        if (es) es.close();
      } catch (_) {}

      const token = localStorage.getItem('yug_user_token') || '';
      es = new EventSource(
        `${API_BASE}/events?viewer_key=${encodeURIComponent(viewerKey)}&token=${encodeURIComponent(token)}`
      );

      es.onopen = () => {
        retryDelayMs = 3000;
      };

      es.addEventListener('notification', (ev) => {
        try {
          const incoming = JSON.parse(ev.data);
          if (incoming.id && incoming.id > latestNotifIdRef.current) {
            latestNotifIdRef.current = incoming.id;
          }
          setNotifications((prev) => {
            if (prev.some((n) => n.id === incoming.id)) return prev;
            return [{ ...incoming, is_read: 0 }, ...prev];
          });
          showLiveAlert(incoming, true);
          if (onRefreshStore && (incoming.type === 'order' || incoming.type === 'bill_ready')) {
            onRefreshStore();
          }
        } catch (_) {}
      });

      es.addEventListener('order_update', () => {
        if (onRefreshStore) onRefreshStore();
      });

      es.addEventListener('store_update', () => {
        if (onRefreshStore) onRefreshStore();
      });

      es.onerror = () => {
        if (closedByCleanup) return;
        try {
          es.close();
        } catch (_) {}
        clearTimeout(reconnectTimer);
        if (!document.hidden) {
          const wait = retryDelayMs;
          retryDelayMs = Math.min(30000, retryDelayMs * 2);
          reconnectTimer = setTimeout(connectSse, wait);
        }
      };
    };

    connectSse();

    // Critical for iPhone Add-to-Home-Screen PWA & Android background resume:
    // iOS suspends JS timers when backgrounded; wake cleanly with 15s throttle so tab switches don't burn egress!
    const handleForegroundWake = () => {
      if (document.visibilityState && document.visibilityState !== 'visible') return;
      const now = Date.now();
      if (now - lastWakeSyncAt >= 15000) {
        lastWakeSyncAt = now;
        loadNotifications({ popupIfNew: true });
        if (onRefreshStore) onRefreshStore();
      }
      if (!es || es.readyState === EventSource.CLOSED) {
        retryDelayMs = 3000;
        connectSse();
      }
    };

    window.addEventListener('visibilitychange', handleForegroundWake);
    window.addEventListener('pageshow', handleForegroundWake);
    window.addEventListener('focus', handleForegroundWake);
    window.addEventListener('online', handleForegroundWake);

    return () => {
      closedByCleanup = true;
      clearTimeout(reconnectTimer);
      clearTimeout(popupTimerRef.current);
      window.removeEventListener('visibilitychange', handleForegroundWake);
      window.removeEventListener('pageshow', handleForegroundWake);
      window.removeEventListener('focus', handleForegroundWake);
      window.removeEventListener('online', handleForegroundWake);
      try {
        if (es) es.close();
      } catch (_) {}
    };
  }, [viewerKey, userId, loadNotifications, onRefreshStore, showLiveAlert]);

  async function markRead(id) {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: 1 } : n)));
    await apiFetch('/notifications/read', {
      method: 'POST',
      body: { notification_id: id, viewer_key: viewerKey },
    }).catch(() => {});
  }

  async function markAllRead() {
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: 1 })));
    await apiFetch('/notifications/read', {
      method: 'POST',
      body: { all: true, viewer_key: viewerKey },
    }).catch(() => {});
  }

  function dismissAutoPrompt() {
    sessionStorage.setItem('yug_notif_prompt_dismissed', '1');
    setAutoPromptMode(null);
  }

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  return {
    notifications,
    unreadCount,
    livePopup,
    dismissLivePopup: () => setLivePopup(null),
    markRead,
    markAllRead,
    permission,
    isIOS,
    isStandalone,
    autoPromptMode,
    dismissAutoPrompt,
    requestPushPermission,
    reloadNotifications: loadNotifications,
  };
}
