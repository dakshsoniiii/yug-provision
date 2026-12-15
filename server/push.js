const webpush = require('web-push');
const { dbAll, dbRun, getSetting, setSettingsBulk } = require('./db');

let vapidReady = false;
let cachedPublicKey = '';

async function ensureVapidKeys() {
  if (vapidReady && cachedPublicKey) return cachedPublicKey;

  let pub = (process.env.VAPID_PUBLIC_KEY || '').trim() || (await getSetting('vapid_public_key', '')).trim();
  let priv = (process.env.VAPID_PRIVATE_KEY || '').trim() || (await getSetting('vapid_private_key', '')).trim();

  if (!pub || !priv) {
    const keys = webpush.generateVAPIDKeys();
    pub = keys.publicKey;
    priv = keys.privateKey;
    await setSettingsBulk([
      ['vapid_public_key', pub],
      ['vapid_private_key', priv],
    ]);
  }

  webpush.setVapidDetails(
    'mailto:yugprovisionjobat@gmail.com',
    pub,
    priv
  );
  cachedPublicKey = pub;
  vapidReady = true;
  return pub;
}

async function savePushSubscription({ subscription, userId = null, viewerKey = '', userAgent = '' }) {
  if (!subscription || !subscription.endpoint || !subscription.keys?.p256dh || !subscription.keys?.auth) {
    throw new Error('Invalid Web Push subscription payload');
  }
  await dbRun(
    `INSERT INTO push_subscriptions (endpoint, p256dh, auth, user_id, viewer_key, user_agent)
     VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(endpoint) DO UPDATE SET
       p256dh = excluded.p256dh,
       auth = excluded.auth,
       user_id = COALESCE(excluded.user_id, push_subscriptions.user_id),
       viewer_key = COALESCE(NULLIF(excluded.viewer_key, ''), push_subscriptions.viewer_key),
       user_agent = excluded.user_agent`,
    subscription.endpoint,
    subscription.keys.p256dh,
    subscription.keys.auth,
    userId || null,
    viewerKey || '',
    String(userAgent || '').slice(0, 220)
  );
}

async function removePushSubscription(endpoint) {
  if (!endpoint) return;
  await dbRun('DELETE FROM push_subscriptions WHERE endpoint = ?', endpoint);
}

async function dispatchWebPush({ userId = null, notif }) {
  try {
    await ensureVapidKeys();
    const subs = userId
      ? await dbAll('SELECT endpoint, p256dh, auth FROM push_subscriptions WHERE user_id = ?', userId)
      : await dbAll('SELECT endpoint, p256dh, auth FROM push_subscriptions');

    if (!subs || subs.length === 0) return;

    const payload = JSON.stringify({
      id: notif.id,
      title: notif.title,
      body: notif.message,
      type: notif.type || 'info',
      image: notif.image_url || '',
      cta_action: notif.cta_action || 'home',
      url: '/',
      tag: `yug-notif-${notif.id}`,
    });

    await Promise.allSettled(
      subs.map(async (row) => {
        try {
          await webpush.sendNotification(
            {
              endpoint: row.endpoint,
              keys: { p256dh: row.p256dh, auth: row.auth },
            },
            payload,
            { TTL: 86400 }
          );
        } catch (err) {
          if (err && (err.statusCode === 404 || err.statusCode === 410)) {
            await dbRun('DELETE FROM push_subscriptions WHERE endpoint = ?', row.endpoint).catch(() => {});
          }
        }
      })
    );
  } catch (err) {
    console.warn('WebPush dispatch warning:', err.message);
  }
}

module.exports = {
  ensureVapidKeys,
  savePushSubscription,
  removePushSubscription,
  dispatchWebPush,
};
