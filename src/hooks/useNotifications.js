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

function playGentleChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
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
  const [notifications, setNotifications] = useState([]);
  const [livePopup, setLivePopup] = useState(null);
  const [permission, setPermission] = useState(() =>
    typeof Notification !== 'undefined' ? Notification.permission : 'unsupported'
  );
  const viewerKey = getViewerKey(userId);
  const popupTimerRef = useRef(null);

  const loadNotifications = useCallback(async () => {
    try {
      const list = await apiFetch(`/notifications?viewer_key=${encodeURIComponent(viewerKey)}`);
      setNotifications(list);
    } catch (_) {}
  }, [viewerKey]);

  // Register Service Worker once
  useEffect(() => {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }
  }, []);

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

  async function requestPushPermission() {
    if (typeof Notification === 'undefined') return 'unsupported';
    const res = await Notification.requestPermission();
    setPermission(res);
    if (res === 'granted') {
      showNativeBrowserNotification({
        id: 'welcome',
        title: 'Yug Provision Alerts Enabled! 🔔',
        message: 'You will now receive instant order status, Parchhi bill & Jobat offer notifications.',
      });
    }
    return res;
  }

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

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  return {
    notifications,
    unreadCount,
    livePopup,
    dismissLivePopup: () => setLivePopup(null),
    markRead,
    markAllRead,
    permission,
    requestPushPermission,
    reloadNotifications: loadNotifications,
  };
}
