import { useState, useEffect, useCallback, useRef } from 'react';
import { apiFetch } from '../api';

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

  const loadNotifications = useCallback(async () => {
    try {
      const list = await apiFetch(`/notifications?viewer_key=${encodeURIComponent(viewerKey)}`);
      setNotifications(list);
    } catch (_) {}
  }, [viewerKey]);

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
  }, [supportsNative, isIOS, isStandalone, permission]);

  // Register Service Worker & unlock iOS/Android audio on first touch
  useEffect(() => {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }
    const onFirstTouch = () => {
      unlockAudioContext();
    };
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

      // On mobile Chrome / Safari, first tap anywhere triggers the native permission dialog cleanly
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
  }, [supportsNative, isIOS, isStandalone, requestPushPermission]);

  // Load initial list & subscribe to Real-Time SSE stream
  useEffect(() => {
    loadNotifications();
    const token = localStorage.getItem('yug_user_token') || '';
    const es = new EventSource(
      `/api/notifications/stream?viewer_key=${encodeURIComponent(viewerKey)}&token=${encodeURIComponent(token)}`
    );

    es.addEventListener('notification', (ev) => {
      try {
        const incoming = JSON.parse(ev.data);
        setNotifications((prev) => {
          if (prev.some((n) => n.id === incoming.id)) return prev;
          return [{ ...incoming, is_read: 0 }, ...prev];
        });
        setLivePopup(incoming);
        clearTimeout(popupTimerRef.current);
        popupTimerRef.current = setTimeout(() => setLivePopup(null), 8500);
        playGentleChime();
        showNativeBrowserNotification(incoming);
        if (onRefreshStore && (incoming.type === 'order' || incoming.type === 'bill_ready')) {
          onRefreshStore();
        }
      } catch (_) {}
    });

    return () => {
      es.close();
      clearTimeout(popupTimerRef.current);
    };
  }, [viewerKey, userId, loadNotifications, onRefreshStore]);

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
