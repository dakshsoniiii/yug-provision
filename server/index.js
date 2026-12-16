try {
  require('dotenv').config({ quiet: true });
} catch (_) {}

const express = require('express');
const compression = require('compression');
const cors = require('cors');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const cloudinary = require('cloudinary').v2;
const {
  isTurso,
  initDatabase,
  dbGet,
  dbAll,
  dbRun,
  dbBatch,
  withTransaction,
  getSetting,
  setSetting,
  setSettingsBulk,
  getAllSettings,
} = require('./db');
const { seedDatabase, buildAutoVariants, buildSeoDescription, suggestSubcategory } = require('./seed');
const {
  ensureVapidKeys,
  savePushSubscription,
  removePushSubscription,
  dispatchWebPush,
} = require('./push');

const app = express();
app.set('trust proxy', 1);
const PORT = process.env.PORT || 3050;

// ==================== CLOUDINARY / LOCAL MEDIA CONFIG ====================

const cloudName = (process.env.CLOUDINARY_CLOUD_NAME || process.env.CLOUD_NAME || '').trim();
const cloudKey = (process.env.CLOUDINARY_API_KEY || '').trim();
const cloudSecret = (process.env.CLOUDINARY_API_SECRET || '').trim();
const isCloudinaryConfigured = Boolean(
  (cloudName && cloudKey && cloudSecret) || (process.env.CLOUDINARY_URL || '').trim()
);

if (cloudName && cloudKey && cloudSecret) {
  cloudinary.config({
    cloud_name: cloudName,
    api_key: cloudKey,
    api_secret: cloudSecret,
    secure: true,
  });
}

function extractCloudinaryPublicId(imageUrl) {
  if (!imageUrl || typeof imageUrl !== 'string') return null;
  try {
    const u = new URL(imageUrl);
    if (!u.hostname.endsWith('res.cloudinary.com')) return null;
    if (cloudName && !u.pathname.startsWith(`/${cloudName}/`)) return null;
    const uploadMarker = '/upload/';
    const idx = u.pathname.indexOf(uploadMarker);
    if (idx === -1) return null;
    const parts = u.pathname.slice(idx + uploadMarker.length).split('/').filter(Boolean);
    const verIdx = parts.findIndex((seg) => /^v\d+$/.test(seg));
    let assetParts = verIdx >= 0 ? parts.slice(verIdx + 1) : parts;
    if (verIdx === -1) {
      assetParts = assetParts.filter(
        (seg, i) => !(i === 0 && (seg.includes(',') || /^(w|h|q|f|c|fl|g|ar|b|e|r|t|dpr)_/.test(seg)))
      );
    }
    if (assetParts.length === 0) return null;
    const joined = decodeURIComponent(assetParts.join('/'));
    return joined.replace(/\.[a-zA-Z0-9]{2,5}$/, '');
  } catch {
    return null;
  }
}

async function cleanupUnusedCloudinaryImages(urls = []) {
  if (!isCloudinaryConfigured || !Array.isArray(urls) || urls.length === 0) return 0;
  const uniqueUrls = [...new Set(urls.map((u) => String(u || '').trim()).filter(Boolean))];
  let deletedCount = 0;

  for (const url of uniqueUrls) {
    const publicId = extractCloudinaryPublicId(url);
    if (!publicId) continue;
    try {
      // Only destroy when no remaining product in DB references this image URL
      const refRow = await dbGet('SELECT COUNT(*) as c FROM products WHERE image_url = ?', url);
      if (Number(refRow?.c || 0) === 0) {
        const res = await cloudinary.uploader.destroy(publicId, { invalidate: true });
        if (res?.result === 'ok' || res?.result === 'not found') {
          deletedCount++;
        }
      }
    } catch (err) {
      console.warn(`Cloudinary cleanup warning (${publicId}):`, err.message);
    }
  }
  return deletedCount;
}

// Local uploads fallback when Cloudinary env vars are not set
const uploadsDir = path.join(__dirname, '..', 'uploads');
if (!isCloudinaryConfigured && !fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

const storage = isCloudinaryConfigured
  ? multer.memoryStorage()
  : multer.diskStorage({
      destination: (_req, _file, cb) => cb(null, uploadsDir),
      filename: (_req, file, cb) => {
        const ext = path.extname(file.originalname) || '.png';
        const safeName = file.originalname
          .replace(ext, '')
          .replace(/[^a-zA-Z0-9_-]/g, '_')
          .slice(0, 40);
        cb(null, `${Date.now()}-${Math.round(Math.random() * 1e5)}-${safeName}${ext}`);
      },
    });

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024, files: 40 },
});

function uploadBufferToCloudinary(buffer, originalName) {
  return new Promise((resolve, reject) => {
    const safeName = String(originalName || 'upload')
      .replace(/\.[^.]+$/, '')
      .replace(/[^a-zA-Z0-9_-]/g, '_')
      .slice(0, 40);
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: 'yug-provision',
        public_id: `${Date.now()}-${Math.round(Math.random() * 1e5)}-${safeName}`,
        resource_type: 'image',
        transformation: [{ quality: 'auto', fetch_format: 'auto' }],
      },
      (err, result) => {
        if (err) reject(err);
        else resolve(result);
      }
    );
    stream.end(buffer);
  });
}

app.use(cors({ exposedHeaders: ['ETag'] }));
app.use(
  compression({
    filter: (req, res) => {
      if (req.path.includes('/notifications/stream') || req.path === '/api/events') return false;
      return compression.filter(req, res);
    },
  })
);
app.use(express.json({ limit: '25mb' }));
if (fs.existsSync(uploadsDir)) {
  app.use('/uploads', express.static(uploadsDir));
}

const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

// Health Check Endpoint (tiny response for Render + zero-bandwidth Keep-Alive pings)
app.get('/api/health', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.json({
    ok: true,
    db: isTurso ? 'turso' : 'local-sqlite',
    media: isCloudinaryConfigured ? 'cloudinary' : 'local-uploads',
  });
});
app.head('/api/health', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).end();
});

// Simple Admin PIN check middleware (RAM-cached for instant admin actions)
let adminPinCache = { value: null, expiresAt: 0 };
const ADMIN_PIN_TTL_MS = 60_000;

function invalidateAdminPinCache() {
  adminPinCache = { value: null, expiresAt: 0 };
}

const requireAdmin = asyncHandler(async (req, res, next) => {
  const pin = req.headers['x-admin-pin'] || req.query.pin;
  const now = Date.now();
  let savedPin = adminPinCache.value;
  if (!savedPin || now >= adminPinCache.expiresAt) {
    savedPin = await getSetting('admin_pin', '1234');
    adminPinCache = { value: savedPin, expiresAt: now + ADMIN_PIN_TTL_MS };
  }
  if (pin !== savedPin) {
    return res.status(401).json({ error: 'Invalid Admin PIN' });
  }
  next();
});

// ==================== CUSTOMER AUTH & PROFILE HELPERS ====================

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password, stored) {
  const [salt, origHash] = String(stored || '').split(':');
  if (!salt || !origHash) return false;
  const hashBuf = crypto.scryptSync(String(password), salt, 64);
  const origBuf = Buffer.from(origHash, 'hex');
  return hashBuf.length === origBuf.length && crypto.timingSafeEqual(hashBuf, origBuf);
}

function getAuthToken(req) {
  const auth = req.headers.authorization || '';
  if (auth.startsWith('Bearer ')) return auth.slice(7).trim();
  return req.headers['x-user-token'] || '';
}

const SESSION_CACHE_TTL_MS = 30_000;
const sessionCache = new Map();

function invalidateSessionUserCache(userId, token) {
  if (token) sessionCache.delete(token);
  if (userId) {
    for (const [k, v] of sessionCache.entries()) {
      if (Number(v.user?.id) === Number(userId)) sessionCache.delete(k);
    }
  }
}

async function getSessionUser(req) {
  const token = getAuthToken(req);
  if (!token) return null;
  const now = Date.now();
  const cached = sessionCache.get(token);
  if (cached && now < cached.expiresAt) {
    return cached.user;
  }
  const user = await dbGet(
    `SELECT u.id, u.name, u.phone, u.email, u.avatar_url, u.created_at
     FROM user_sessions s
     JOIN users u ON u.id = s.user_id
     WHERE s.token = ?`,
    token
  );
  if (!user) return null;
  if (sessionCache.size > 500) sessionCache.clear();
  sessionCache.set(token, { user, expiresAt: now + SESSION_CACHE_TTL_MS });
  return user;
}

const requireUser = asyncHandler(async (req, res, next) => {
  const user = await getSessionUser(req);
  if (!user) {
    return res.status(401).json({ error: 'Please sign in or create an account to place orders.' });
  }
  req.user = user;
  next();
});

async function attachOrderItems(orders) {
  if (!orders || orders.length === 0) return [];
  const ids = orders.map((o) => Number(o.id)).filter((id) => Number.isFinite(id));
  if (ids.length === 0) return orders.map((o) => ({ ...o, items: [] }));
  const placeholders = ids.map(() => '?').join(', ');
  const allItems = await dbAll(`SELECT * FROM order_items WHERE order_id IN (${placeholders})`, ...ids);
  const byOrder = new Map();
  for (const it of allItems) {
    const list = byOrder.get(it.order_id);
    if (list) list.push(it);
    else byOrder.set(it.order_id, [it]);
  }
  return orders.map((o) => ({ ...o, items: byOrder.get(o.id) || [] }));
}

function safeJsonArray(raw) {
  try {
    const parsed = JSON.parse(raw || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function getUserBundle(userId) {
  const [userRow, addresses, orders] = await Promise.all([
    dbGet('SELECT id, name, phone, email, avatar_url, cart_json, wishlist_json, created_at FROM users WHERE id = ?', userId),
    dbAll('SELECT * FROM user_addresses WHERE user_id = ? ORDER BY is_default DESC, id DESC', userId),
    dbAll('SELECT * FROM orders WHERE user_id = ? ORDER BY id DESC LIMIT 30', userId),
  ]);
  const cart = safeJsonArray(userRow?.cart_json);
  const wishlist = safeJsonArray(userRow?.wishlist_json).map((x) => Number(x)).filter((x) => Number.isFinite(x) && x > 0);
  const user = userRow
    ? {
        id: userRow.id,
        name: userRow.name,
        phone: userRow.phone,
        email: userRow.email,
        avatar_url: userRow.avatar_url,
        created_at: userRow.created_at,
      }
    : null;
  return {
    user,
    addresses,
    orders: await attachOrderItems(orders),
    cart,
    wishlist,
  };
}

// Register new customer account
app.post(
  '/api/auth/register',
  asyncHandler(async (req, res) => {
    const { name, phone, email, password, area, address, landmark, cart, wishlist } = req.body;
    const cleanPhone = String(phone || '').replace(/\D/g, '').slice(-10);
    if (!name || !name.trim()) return res.status(400).json({ error: 'Full name is required' });
    if (!/^[6-9]\d{9}$/.test(cleanPhone)) return res.status(400).json({ error: 'Enter a valid 10-digit mobile number' });
    if (!password || String(password).length < 4) return res.status(400).json({ error: 'Password must be at least 4 characters' });

    const existing = await dbGet('SELECT id FROM users WHERE phone = ?', cleanPhone);
    if (existing) {
      return res.status(409).json({ error: 'Account already exists with this mobile number. Please sign in.' });
    }

    const initCart = Array.isArray(cart) ? JSON.stringify(cart) : '[]';
    const initWishlist = Array.isArray(wishlist)
      ? JSON.stringify([...new Set(wishlist.map(Number).filter((n) => Number.isFinite(n) && n > 0))])
      : '[]';

    const token = crypto.randomBytes(24).toString('hex');
    const userId = await withTransaction(async (tx) => {
      const info = await tx.run(
        `INSERT INTO users (name, phone, email, password_hash, avatar_url, cart_json, wishlist_json)
         VALUES (?, ?, ?, ?, '', ?, ?)`,
        name.trim(),
        cleanPhone,
        (email || '').trim(),
        hashPassword(password),
        initCart,
        initWishlist
      );
      const newUserId = info.lastInsertRowid;

      if (address && address.trim()) {
        await tx.run(
          `INSERT INTO user_addresses (user_id, label, area, address, landmark, is_default)
           VALUES (?, 'Home', ?, ?, ?, 1)`,
          newUserId,
          area || 'Main Market & Jawahar Marg',
          address.trim(),
          landmark || ''
        );
      }

      // Link any past guest orders with matching phone to this new account
      await tx.run('UPDATE orders SET user_id = ? WHERE user_id IS NULL AND customer_phone LIKE ?', newUserId, `%${cleanPhone}`);
      await tx.run('INSERT INTO user_sessions (token, user_id) VALUES (?, ?)', token, newUserId);
      return newUserId;
    });

    res.status(201).json({ token, ...(await getUserBundle(userId)) });
  })
);

// Login customer account (phone or email + password)
app.post(
  '/api/auth/login',
  asyncHandler(async (req, res) => {
    const { identifier, password } = req.body;
    if (!identifier || !password) return res.status(400).json({ error: 'Enter mobile/email and password' });
    const idClean = String(identifier).trim();
    const phoneClean = idClean.replace(/\D/g, '').slice(-10);

    const userRow = await dbGet('SELECT * FROM users WHERE phone = ? OR LOWER(email) = LOWER(?)', phoneClean, idClean);
    if (!userRow || !verifyPassword(password, userRow.password_hash)) {
      return res.status(401).json({ error: 'Invalid mobile/email or password' });
    }

    const token = crypto.randomBytes(24).toString('hex');
    await dbRun('INSERT INTO user_sessions (token, user_id) VALUES (?, ?)', token, userRow.id);
    res.json({ token, ...(await getUserBundle(userRow.id)) });
  })
);

// Logout
app.post(
  '/api/auth/logout',
  asyncHandler(async (req, res) => {
    const token = getAuthToken(req);
    if (token) {
      invalidateSessionUserCache(null, token);
      await dbRun('DELETE FROM user_sessions WHERE token = ?', token);
    }
    res.json({ ok: true });
  })
);

// Sync customer account Cart across devices
app.put(
  '/api/auth/cart',
  requireUser,
  asyncHandler(async (req, res) => {
    const incoming = Array.isArray(req.body?.cart) ? req.body.cart : [];
    const cleanCart = incoming.slice(0, 100).map((it) => ({
      id: Number(it.id),
      name: String(it.name || ''),
      name_hi: String(it.name_hi || ''),
      category_slug: String(it.category_slug || ''),
      unit: String(it.unit || ''),
      price: Number(it.price || 0),
      mrp: Number(it.mrp || it.price || 0),
      stock: Number(it.stock ?? 50),
      image_url: String(it.image_url || ''),
      cartKey: String(it.cartKey || `${it.id}:${it.unit || ''}`),
      qty: Math.max(1, parseInt(it.qty, 10) || 1),
    })).filter((it) => Number.isFinite(it.id) && it.id > 0);
    await dbRun('UPDATE users SET cart_json = ? WHERE id = ?', JSON.stringify(cleanCart), req.user.id);
    res.json({ cart: cleanCart });
  })
);

// Sync customer account Wishlist across devices
app.put(
  '/api/auth/wishlist',
  requireUser,
  asyncHandler(async (req, res) => {
    const incoming = Array.isArray(req.body?.wishlist) ? req.body.wishlist : [];
    const cleanWishlist = [...new Set(incoming.map((x) => Number(x)).filter((n) => Number.isFinite(n) && n > 0))];
    await dbRun('UPDATE users SET wishlist_json = ? WHERE id = ?', JSON.stringify(cleanWishlist), req.user.id);
    res.json({ wishlist: cleanWishlist });
  })
);

// Delete customer account & personal data permanently (Play Store compliant)
async function deleteCustomerAccountData(userId) {
  await withTransaction(async (tx) => {
    await tx.run('DELETE FROM notification_reads WHERE viewer_key = ?', `u:${userId}`);
    await tx.run('DELETE FROM notifications WHERE user_id = ?', userId);
    await tx.run(
      `UPDATE orders
       SET user_id = NULL,
           customer_name = 'Deleted User',
           customer_phone = '0000000000',
           address = 'Deleted on user request',
           landmark = '',
           notes = '',
           parchhi_text = '',
           parchhi_image = ''
       WHERE user_id = ?`,
      userId
    );
    await tx.run('DELETE FROM user_addresses WHERE user_id = ?', userId);
    await tx.run('DELETE FROM user_sessions WHERE user_id = ?', userId);
    await tx.run('DELETE FROM push_subscriptions WHERE user_id = ?', userId);
    await tx.run('DELETE FROM users WHERE id = ?', userId);
  });
  invalidateSessionUserCache(userId);
}

app.delete(
  '/api/auth/account',
  requireUser,
  asyncHandler(async (req, res) => {
    await deleteCustomerAccountData(req.user.id);
    res.json({ ok: true, message: 'Your account and associated personal data have been permanently deleted.' });
  })
);

app.post(
  '/api/auth/delete-account',
  asyncHandler(async (req, res) => {
    const { identifier, password } = req.body;
    if (!identifier || !password) {
      return res.status(400).json({ error: 'Enter your registered mobile number or email and password.' });
    }
    const idClean = String(identifier).trim();
    const phoneClean = idClean.replace(/\D/g, '').slice(-10);
    const userRow = await dbGet('SELECT * FROM users WHERE phone = ? OR LOWER(email) = LOWER(?)', phoneClean, idClean);
    if (!userRow || !verifyPassword(password, userRow.password_hash)) {
      return res.status(401).json({ error: 'Invalid mobile/email or password.' });
    }
    await deleteCustomerAccountData(userRow.id);
    res.json({ ok: true, message: 'Your Yug Provision account and personal data have been permanently deleted.' });
  })
);

// Get current user profile, saved addresses & order history
app.get(
  '/api/auth/me',
  requireUser,
  asyncHandler(async (req, res) => {
    res.json(await getUserBundle(req.user.id));
  })
);

// Update user profile (name, email, phone, avatar_url, optional password)
app.put(
  '/api/auth/profile',
  requireUser,
  asyncHandler(async (req, res) => {
    const { name, phone, email, avatar_url, new_password } = req.body;
    const cleanPhone = phone ? String(phone).replace(/\D/g, '').slice(-10) : req.user.phone;
    if (!/^[6-9]\d{9}$/.test(cleanPhone)) return res.status(400).json({ error: 'Invalid 10-digit mobile number' });

    const dup = await dbGet('SELECT id FROM users WHERE phone = ? AND id != ?', cleanPhone, req.user.id);
    if (dup) return res.status(409).json({ error: 'This mobile number is already used by another account' });

    await dbRun(
      `UPDATE users
       SET name = COALESCE(?, name),
           phone = ?,
           email = COALESCE(?, email),
           avatar_url = COALESCE(?, avatar_url)
       WHERE id = ?`,
      name ? name.trim() : null,
      cleanPhone,
      email !== undefined ? email.trim() : null,
      avatar_url !== undefined ? avatar_url : null,
      req.user.id
    );

    if (new_password && String(new_password).length >= 4) {
      await dbRun('UPDATE users SET password_hash = ? WHERE id = ?', hashPassword(new_password), req.user.id);
    }
    invalidateSessionUserCache(req.user.id);

    res.json(await getUserBundle(req.user.id));
  })
);

// Add saved address
app.post(
  '/api/auth/addresses',
  requireUser,
  asyncHandler(async (req, res) => {
    const { label, area, address, landmark, is_default } = req.body;
    if (!address || !address.trim()) return res.status(400).json({ error: 'Address is required' });
    const countRow = await dbGet('SELECT COUNT(*) as c FROM user_addresses WHERE user_id = ?', req.user.id);
    const makeDefault = is_default || Number(countRow?.c || 0) === 0 ? 1 : 0;
    if (makeDefault) {
      await dbRun('UPDATE user_addresses SET is_default = 0 WHERE user_id = ?', req.user.id);
    }
    await dbRun(
      `INSERT INTO user_addresses (user_id, label, area, address, landmark, is_default)
       VALUES (?, ?, ?, ?, ?, ?)`,
      req.user.id,
      label || 'Home',
      area || 'Main Market & Jawahar Marg',
      address.trim(),
      landmark || '',
      makeDefault
    );
    res.status(201).json(await getUserBundle(req.user.id));
  })
);

// Set default address
app.patch(
  '/api/auth/addresses/:id/default',
  requireUser,
  asyncHandler(async (req, res) => {
    await dbRun('UPDATE user_addresses SET is_default = 0 WHERE user_id = ?', req.user.id);
    await dbRun('UPDATE user_addresses SET is_default = 1 WHERE id = ? AND user_id = ?', req.params.id, req.user.id);
    res.json(await getUserBundle(req.user.id));
  })
);

// Delete saved address
app.delete(
  '/api/auth/addresses/:id',
  requireUser,
  asyncHandler(async (req, res) => {
    await dbRun('DELETE FROM user_addresses WHERE id = ? AND user_id = ?', req.params.id, req.user.id);
    res.json(await getUserBundle(req.user.id));
  })
);

// ==================== PUBLIC STORE ENDPOINTS & FAST RAM CACHE ====================

const STORE_CACHE_TTL_MS = 120_000;
let storeInitCache = { data: null, expiresAt: 0 };
let storeEtagVersion = String(Date.now());

function invalidateStoreCache(broadcast = true) {
  storeInitCache = { data: null, expiresAt: 0 };
  storeEtagVersion = String(Date.now());
  if (broadcast && typeof emitSseEvent === 'function') {
    emitSseEvent({ userId: null, event: 'store_update', data: { ts: Date.now() } });
  }
}

function sendWithStoreEtag(req, res, payload) {
  const etag = `W/"store-${storeEtagVersion}"`;
  res.setHeader('ETag', etag);
  res.setHeader('Cache-Control', 'public, max-age=15, stale-while-revalidate=60');
  if (req.headers['if-none-match'] === etag) {
    return res.status(304).end();
  }
  return res.json(payload);
}

async function getStoreInitPayload() {
  const now = Date.now();
  if (storeInitCache.data && now < storeInitCache.expiresAt) {
    return storeInitCache.data;
  }
  const [settings, categories, subcategories, areas, coupons, products] = await Promise.all([
    getAllSettings(),
    dbAll('SELECT * FROM categories ORDER BY sort_order ASC, id ASC'),
    dbAll('SELECT * FROM subcategories ORDER BY sort_order ASC, id ASC'),
    dbAll('SELECT * FROM delivery_areas WHERE is_active = 1 ORDER BY id ASC'),
    dbAll('SELECT * FROM coupons WHERE is_active = 1 ORDER BY id ASC'),
    dbAll('SELECT * FROM products WHERE is_active = 1 ORDER BY is_featured DESC, id DESC'),
  ]);
  const { admin_pin, vapid_private_key, ...publicSettings } = settings;
  const payload = { settings: publicSettings, categories, subcategories, areas, coupons, products };
  storeInitCache = { data: payload, expiresAt: now + STORE_CACHE_TTL_MS };
  return payload;
}

// Single fast combined storefront endpoint (settings + categories + areas + coupons + products)
app.get(
  '/api/store/init',
  asyncHandler(async (req, res) => {
    return sendWithStoreEtag(req, res, await getStoreInitPayload());
  })
);

// Get full bootstrap data for storefront (settings, categories, areas, coupons)
app.get(
  '/api/store/bootstrap',
  asyncHandler(async (req, res) => {
    const { settings, categories, subcategories, areas, coupons } = await getStoreInitPayload();
    return sendWithStoreEtag(req, res, { settings, categories, subcategories, areas, coupons });
  })
);

// Get subcategories (all or filtered by category)
app.get(
  '/api/subcategories',
  asyncHandler(async (req, res) => {
    const { category } = req.query;
    const rows =
      category && category !== 'all'
        ? await dbAll('SELECT * FROM subcategories WHERE category_slug = ? ORDER BY sort_order ASC, id ASC', category)
        : await dbAll('SELECT * FROM subcategories ORDER BY sort_order ASC, id ASC');
    res.json(rows);
  })
);

// Get products with optional filtering
app.get(
  '/api/products',
  asyncHandler(async (req, res) => {
    const { category, subcategory, search, featured, includeInactive } = req.query;
    if (!includeInactive && (!category || category === 'all') && (!subcategory || subcategory === 'all') && !search && featured !== '1') {
      const { products } = await getStoreInitPayload();
      return sendWithStoreEtag(req, res, products);
    }

    let sql = 'SELECT * FROM products WHERE 1=1';
    const params = [];

    if (!includeInactive) {
      sql += ' AND is_active = 1';
    }
    if (category && category !== 'all') {
      sql += ' AND category_slug = ?';
      params.push(category);
    }
    if (subcategory && subcategory !== 'all') {
      sql += ' AND subcategory_slug = ?';
      params.push(subcategory);
    }
    if (featured === '1') {
      sql += ' AND is_featured = 1';
    }
    if (search && search.trim()) {
      const q = `%${search.trim().toLowerCase()}%`;
      sql += ' AND (LOWER(name) LIKE ? OR LOWER(name_hi) LIKE ? OR LOWER(brand) LIKE ? OR LOWER(category_slug) LIKE ?)';
      params.push(q, q, q, q);
    }

    sql += ' ORDER BY is_featured DESC, id DESC';
    const products = await dbAll(sql, ...params);
    res.json(products);
  })
);

// Validate coupon code
app.post(
  '/api/coupons/validate',
  asyncHandler(async (req, res) => {
    const { code, subtotal } = req.body;
    if (!code) return res.status(400).json({ error: 'Enter a coupon code' });
    const coupon = await dbGet('SELECT * FROM coupons WHERE UPPER(code) = UPPER(?) AND is_active = 1', code.trim());
    if (!coupon) return res.status(404).json({ error: 'Invalid or expired coupon code' });
    if (Number(subtotal) < coupon.min_order) {
      return res.status(400).json({ error: `Minimum order ₹${coupon.min_order} required for ${coupon.code}` });
    }
    let discount = coupon.type === 'percent' ? Math.round((Number(subtotal) * coupon.value) / 100) : coupon.value;
    if (coupon.max_discount > 0) discount = Math.min(discount, coupon.max_discount);
    res.json({ coupon, discount });
  })
);

// Upload single or multiple images (Cloudinary in production, local disk fallback offline)
app.post(
  '/api/upload/images',
  upload.array('images', 40),
  asyncHandler(async (req, res) => {
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({ error: 'No files uploaded' });
    }

    if (isCloudinaryConfigured) {
      const uploaded = await Promise.all(
        req.files.map(async (f) => {
          const result = await uploadBufferToCloudinary(f.buffer, f.originalname);
          return {
            url: result.secure_url,
            originalName: f.originalname,
          };
        })
      );
      return res.json({ files: uploaded });
    }

    const files = req.files.map((f) => ({
      url: `/uploads/${f.filename}`,
      originalName: f.originalname,
    }));
    res.json({ files });
  })
);

// Upload base64 pasted image (Ctrl+V clipboard paste!)
app.post(
  '/api/upload/base64',
  asyncHandler(async (req, res) => {
    const { dataUrl, filename } = req.body;
    if (!dataUrl || !dataUrl.startsWith('data:image/')) {
      return res.status(400).json({ error: 'Invalid image data' });
    }

    if (isCloudinaryConfigured) {
      const result = await cloudinary.uploader.upload(dataUrl, {
        folder: 'yug-provision',
        resource_type: 'image',
        transformation: [{ quality: 'auto', fetch_format: 'auto' }],
      });
      return res.json({ url: result.secure_url });
    }

    const matches = dataUrl.match(/^data:image\/([a-zA-Z0-9+]+);base64,(.+)$/);
    if (!matches) return res.status(400).json({ error: 'Malformed base64 image' });
    const ext = matches[1] === 'jpeg' ? 'jpg' : matches[1].replace('+xml', '');
    const buffer = Buffer.from(matches[2], 'base64');
    const safeBase = (filename || 'pasted').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 30);
    const outName = `${Date.now()}-${safeBase}.${ext}`;
    fs.writeFileSync(path.join(uploadsDir, outName), buffer);
    res.json({ url: `/uploads/${outName}` });
  })
);

// ==================== WHATSAPP AUTOMATION HELPER ====================

function formatIndianPhone(raw) {
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits.length === 10) return `91${digits}`;
  if (digits.length > 10 && digits.startsWith('91')) return digits;
  return `91${digits.slice(-10)}`;
}

function buildWhatsAppMessageWithSettings(order, eventType, settings = {}) {
  const storeName = settings.store_name || 'Yug Provision';
  const upiId = settings.upi_id || 'yugprovision@upi';
  const storeAddr = settings.address || 'Main Market, Jawahar Marg, Jobat';
  const isPickup = order.fulfillment_type === 'pickup';

  if (eventType === 'bill_ready') {
    return [
      `Namaste *${order.customer_name}* ji! 🙏`,
      `Aapki *${storeName}* Kirana Parchhi Order *#${order.order_number}* ka bill ready ho gaya hai!`,
      ``,
      `💰 *Total Bill Amount: ₹${order.total}*`,
      isPickup ? `🏪 *Mode:* Self Store Pickup (${storeAddr})` : `🛵 *Mode:* Doorstep Delivery (${order.area})`,
      ``,
      `Aap website ke *Profile → Order History* me jaake *Pay ₹${order.total} Now* button se UPI payment kar sakte hain, ya UPI ID *${upiId}* par scan/pay karein.`,
      `Dhanyawad!`,
    ].join('\n');
  }

  if (eventType === 'placed') {
    return [
      `Namaste *${order.customer_name}* ji! 🙏`,
      `Aapka order *#${order.order_number}* *${storeName}* par receive ho gaya hai.`,
      order.total > 0 ? `💰 *Amount:* ₹${order.total} (${order.payment_method})` : `📝 *Type:* Kirana Parchhi (Bill jald update hoga)`,
      isPickup ? `🏪 *Store Pickup:* ${storeAddr}` : `🛵 *Delivery:* ${order.address}, ${order.area}`,
      `Hum aapko har status update par WhatsApp karte rahenge!`,
    ].join('\n');
  }

  const statusEmoji = {
    Packing: '📦',
    'Ready for Pickup': '🏪',
    'Out for Delivery': '🛵',
    Delivered: '✅',
    Cancelled: '❌',
  }[order.status] || '🔔';

  const extra =
    order.status === 'Ready for Pickup'
      ? `\nAapka samaan pack ho chuka hai! Kripya *${storeName}* (${storeAddr}) se pickup kar lein.`
      : order.status === 'Out for Delivery'
      ? `\nHamare delivery partner aapke address (${order.area}) par nikal chuke hain.`
      : order.status === 'Packing'
      ? `\nHamne aapka order accept kar liya hai aur packing shuru ho gayi hai!`
      : '';

  return [
    `Namaste *${order.customer_name}* ji! 🙏`,
    `${statusEmoji} *Order #${order.order_number} Update:* Aapka order ab *${order.status}* hai.${extra}`,
    order.total > 0 ? `\n💰 *Total:* ₹${order.total} (${order.payment_status})` : '',
    `\n— *${storeName}, Jobat*`,
  ]
    .filter(Boolean)
    .join('\n');
}

function triggerWhatsAppAutomationFast(order, eventType, settings = {}) {
  const message = buildWhatsAppMessageWithSettings(order, eventType, settings);
  const phone91 = formatIndianPhone(order.customer_phone);
  const wa_link = `https://wa.me/${phone91}?text=${encodeURIComponent(message)}`;

  const mode = settings.wa_auto_mode || 'popup';
  const webhookUrl = (settings.wa_webhook_url || '').trim();
  const cloudPhoneId = (settings.wa_cloud_phone_id || '').trim();
  const cloudToken = (settings.wa_cloud_token || '').trim();

  // Fire remote webhook / Meta Cloud API asynchronously without blocking user/admin HTTP response
  if ((mode === 'cloud' && cloudPhoneId && cloudToken) || (mode === 'webhook' && webhookUrl)) {
    setImmediate(async () => {
      try {
        if (mode === 'cloud' && cloudPhoneId && cloudToken) {
          await fetch(`https://graph.facebook.com/v20.0/${cloudPhoneId}/messages`, {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${cloudToken}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              messaging_product: 'whatsapp',
              to: phone91,
              type: 'text',
              text: { body: message },
            }),
          });
        } else if (mode === 'webhook' && webhookUrl) {
          await fetch(webhookUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              phone: phone91,
              message,
              order_number: order.order_number,
              status: order.status,
              total: order.total,
              event: eventType,
            }),
          });
        }
      } catch (err) {
        console.warn('WhatsApp automation async warning:', err.message);
      }
    });
  }

  return { wa_link, wa_message: message, phone: phone91, autoDispatched: mode !== 'popup', eventType };
}

// ==================== IN-HOUSE REAL-TIME NOTIFICATION & LIVE SYNC HUB ====================

const sseClients = new Set();

function emitSseEvent({ userId = null, event, data }) {
  const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const client of sseClients) {
    if (userId === null || (client.userId && Number(client.userId) === Number(userId))) {
      try {
        client.res.write(payload);
      } catch (_) {
        sseClients.delete(client);
      }
    }
  }
}

async function createAndPushNotification({
  user_id = null,
  title,
  message,
  type = 'info',
  image_url = '',
  cta_label = '',
  cta_action = 'home',
  order_id = null,
  skipWaitPush = true,
}) {
  const info = await dbRun(
    `INSERT INTO notifications (user_id, title, message, type, image_url, cta_label, cta_action, order_id)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    user_id,
    title,
    message,
    type,
    image_url || '',
    cta_label || '',
    cta_action || 'home',
    order_id
  );

  const notif = {
    id: info.lastInsertRowid,
    user_id,
    title,
    message,
    type,
    image_url: image_url || '',
    cta_label: cta_label || '',
    cta_action: cta_action || 'home',
    order_id,
    created_at: new Date().toISOString(),
  };

  emitSseEvent({ userId: user_id, event: 'notification', data: notif });

  if (skipWaitPush) {
    setImmediate(() => dispatchWebPush({ userId: user_id, notif }));
  } else {
    await dispatchWebPush({ userId: user_id, notif });
  }
  return notif;
}

// Web Push VAPID public key & subscription endpoints (100% Free iOS/Android/Desktop Push)
app.get(
  '/api/push/vapid-public-key',
  asyncHandler(async (_req, res) => {
    const publicKey = await ensureVapidKeys();
    res.json({ publicKey });
  })
);

app.post(
  '/api/push/subscribe',
  asyncHandler(async (req, res) => {
    const user = await getSessionUser(req);
    const { subscription, viewer_key } = req.body || {};
    await savePushSubscription({
      subscription,
      userId: user?.id || null,
      viewerKey: String(viewer_key || (user ? `u:${user.id}` : '')),
      userAgent: req.headers['user-agent'] || '',
    });
    res.json({ ok: true });
  })
);

app.delete(
  '/api/push/subscribe',
  asyncHandler(async (req, res) => {
    const { endpoint } = req.body || {};
    await removePushSubscription(endpoint);
    res.json({ ok: true });
  })
);

// SSE Live Notification & Order/Store Sync Stream (/api/events + /api/notifications/stream)
const handleSseStream = asyncHandler(async (req, res) => {
  const token = req.query.token || getAuthToken(req);
  let userId = null;
  if (token) {
    const sess = await dbGet('SELECT user_id FROM user_sessions WHERE token = ?', token);
    if (sess) userId = sess.user_id;
  }

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();
  res.write(`event: connected\ndata: ${JSON.stringify({ ok: true, userId, ts: Date.now() })}\n\n`);

  const client = { res, userId };
  sseClients.add(client);

  const heartbeat = setInterval(() => {
    try {
      res.write(': ping\n\n');
    } catch (_) {
      clearInterval(heartbeat);
      sseClients.delete(client);
    }
  }, 15000);

  req.on('close', () => {
    clearInterval(heartbeat);
    sseClients.delete(client);
  });
});

app.get('/api/notifications/stream', handleSseStream);
app.get('/api/events', handleSseStream);

// Fetch notifications for current customer/guest
app.get(
  '/api/notifications',
  asyncHandler(async (req, res) => {
    const user = await getSessionUser(req);
    const viewerKey = String(req.query.viewer_key || (user ? `u:${user.id}` : 'guest'));
    const rows = user
      ? await dbAll(
          `SELECT n.*, CASE WHEN r.notification_id IS NOT NULL THEN 1 ELSE 0 END AS is_read
           FROM notifications n
           LEFT JOIN notification_reads r ON r.notification_id = n.id AND r.viewer_key = ?
           WHERE n.user_id IS NULL OR n.user_id = ?
           ORDER BY n.id DESC LIMIT 40`,
          viewerKey,
          user.id
        )
      : await dbAll(
          `SELECT n.*, CASE WHEN r.notification_id IS NOT NULL THEN 1 ELSE 0 END AS is_read
           FROM notifications n
           LEFT JOIN notification_reads r ON r.notification_id = n.id AND r.viewer_key = ?
           WHERE n.user_id IS NULL
           ORDER BY n.id DESC LIMIT 25`,
          viewerKey
        );
    res.json(rows);
  })
);

// Mark notification(s) as read
app.post(
  '/api/notifications/read',
  asyncHandler(async (req, res) => {
    const user = await getSessionUser(req);
    const viewerKey = String(req.body.viewer_key || (user ? `u:${user.id}` : 'guest'));
    const { notification_id, all } = req.body;
    if (all) {
      if (user) {
        await dbRun(
          'INSERT OR IGNORE INTO notification_reads (notification_id, viewer_key) SELECT id, ? FROM notifications WHERE user_id IS NULL OR user_id = ?',
          viewerKey,
          user.id
        );
      } else {
        await dbRun(
          'INSERT OR IGNORE INTO notification_reads (notification_id, viewer_key) SELECT id, ? FROM notifications WHERE user_id IS NULL',
          viewerKey
        );
      }
    } else if (notification_id) {
      await dbRun('INSERT OR IGNORE INTO notification_reads (notification_id, viewer_key) VALUES (?, ?)', notification_id, viewerKey);
    }
    res.json({ ok: true });
  })
);

// Admin Broadcast Notifications CRUD
app.get(
  '/api/admin/notifications',
  requireAdmin,
  asyncHandler(async (_req, res) => {
    res.json(await dbAll('SELECT * FROM notifications WHERE user_id IS NULL ORDER BY id DESC LIMIT 50'));
  })
);

app.post(
  '/api/admin/notifications/broadcast',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const { title, message, type, image_url, cta_label, cta_action } = req.body;
    if (!title || !message) {
      return res.status(400).json({ error: 'Title and message are required' });
    }
    const created = await createAndPushNotification({
      user_id: null,
      title: title.trim(),
      message: message.trim(),
      type: type || 'event',
      image_url: image_url || '',
      cta_label: cta_label || 'Shop Now',
      cta_action: cta_action || 'home',
    });
    res.status(201).json(created);
  })
);

app.delete(
  '/api/admin/notifications/:id',
  requireAdmin,
  asyncHandler(async (req, res) => {
    await dbRun('DELETE FROM notifications WHERE id = ?', req.params.id);
    res.json({ ok: true });
  })
);

// Place an order (REQUIRES authenticated customer account!)
app.post(
  '/api/orders',
  requireUser,
  asyncHandler(async (req, res) => {
    const {
      customer_name,
      customer_phone,
      area,
      address,
      landmark,
      fulfillment_type,
      delivery_slot,
      payment_method,
      coupon_code,
      notes,
      items,
      order_type,
      parchhi_text,
      parchhi_image,
    } = req.body;

    const isPickup = fulfillment_type === 'pickup';
    const storeData = await getStoreInitPayload();
    const cachedSettings = storeData.settings || {};
    const finalArea = isPickup ? 'Self Store Pickup' : area;
    const finalAddress = isPickup
      ? (cachedSettings.address || 'Main Market, Jawahar Marg, Jobat, MP 457990')
      : address;

    if (!customer_name || !customer_phone || !finalArea || !finalAddress) {
      return res.status(400).json({ error: 'Name, mobile number, area, and address are required.' });
    }

    const isParchhi = order_type === 'parchhi';
    if (!isParchhi && (!Array.isArray(items) || items.length === 0)) {
      return res.status(400).json({ error: 'Your cart is empty.' });
    }

    let subtotal = 0;
    const verifiedItems = [];

    if (!isParchhi) {
      // Always validate stock freshly against DB so out-of-stock (stock <= 0) items can never be ordered
      const prodIds = [...new Set(items.map((it) => Number(it.product_id || it.id)).filter((id) => Number.isFinite(id) && id > 0))];
      const prodMap = new Map();
      if (prodIds.length > 0) {
        const ph = prodIds.map(() => '?').join(', ');
        const dbRows = await dbAll(`SELECT * FROM products WHERE id IN (${ph})`, ...prodIds);
        for (const r of dbRows) prodMap.set(Number(r.id), r);
      }

      for (const item of items) {
        const prod = prodMap.get(Number(item.product_id || item.id));
        const qty = Math.max(1, parseInt(item.qty, 10) || 1);
        if (!prod || !prod.is_active) {
          return res.status(400).json({ error: `${item.name || 'One of the items'} is no longer available.` });
        }
        if (Number(prod.stock ?? 0) <= 0) {
          return res.status(400).json({
            error: `"${prod.name}" is currently Out of Stock. Please remove it from your cart before placing the order.`,
          });
        }
        let unitLabel = prod.unit;
        let unitPrice = prod.price;
        let unitMrp = prod.mrp;
        if (item.variant_label && prod.variants_json) {
          try {
            const variants = JSON.parse(prod.variants_json);
            const matched = variants.find((v) => v.label === item.variant_label);
            if (matched) {
              unitLabel = matched.label;
              unitPrice = Number(matched.price) || prod.price;
              unitMrp = Number(matched.mrp) || unitPrice;
            }
          } catch (_) {}
        }
        subtotal += unitPrice * qty;
        verifiedItems.push({
          product_id: prod.id,
          product_name: prod.name,
          unit: unitLabel,
          qty,
          price: unitPrice,
          mrp: unitMrp,
          image_url: prod.image_url || '',
        });
      }
    }

    const areaRow = (storeData.areas || []).find((a) => a.name === finalArea);
    const freeAbove = Number(cachedSettings.free_delivery_above || 299);
    const defaultFee = Number(cachedSettings.default_delivery_fee || 20);
    let delivery_fee = isPickup ? 0 : areaRow ? Number(areaRow.fee) : defaultFee;
    if (!isPickup && !isParchhi && subtotal >= freeAbove) {
      delivery_fee = 0;
    }

    let discount = 0;
    let validCoupon = '';
    if (coupon_code && !isParchhi) {
      const codeUpper = coupon_code.trim().toUpperCase();
      const coupon = (storeData.coupons || []).find((c) => String(c.code || '').toUpperCase() === codeUpper);
      if (coupon && subtotal >= coupon.min_order) {
        discount = coupon.type === 'percent' ? Math.round((subtotal * coupon.value) / 100) : coupon.value;
        if (coupon.max_discount > 0) discount = Math.min(discount, coupon.max_discount);
        validCoupon = coupon.code;
      }
    }

    const total = Math.max(0, subtotal - discount + delivery_fee);
    const orderNumber = `YP-${Math.floor(100000 + Math.random() * 900000)}`;
    const finalSlot = delivery_slot || (isPickup ? 'Ready in 10-15 mins (Store Pickup)' : 'Express (20-30 mins)');
    const finalPayMethod = payment_method || 'COD';
    const finalPayStatus = finalPayMethod === 'UPI_NOW' ? 'Awaiting Verification' : 'Pending';

    const insertOrderInfo = await dbRun(
      `INSERT INTO orders (
        user_id, order_number, customer_name, customer_phone, area, address, landmark,
        fulfillment_type, delivery_slot, payment_method, payment_status, subtotal, discount, delivery_fee,
        total, coupon_code, notes, status, order_type, parchhi_text, parchhi_image
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Placed', ?, ?, ?)`,
      req.user.id,
      orderNumber,
      customer_name.trim(),
      customer_phone.trim(),
      finalArea,
      finalAddress.trim(),
      landmark || '',
      isPickup ? 'pickup' : 'delivery',
      finalSlot,
      finalPayMethod,
      finalPayStatus,
      subtotal,
      discount,
      delivery_fee,
      total,
      validCoupon,
      notes || '',
      isParchhi ? 'parchhi' : 'cart',
      parchhi_text || '',
      parchhi_image || ''
    );
    const orderId = insertOrderInfo.lastInsertRowid;

    // Single Turso HTTP batch for order_items + stock update + cart clear!
    const followBatch = [];
    if (verifiedItems.length > 0) {
      const rowPlaceholders = verifiedItems.map(() => '(?, ?, ?, ?, ?, ?, ?, ?)').join(', ');
      const itemArgs = [];
      for (const vi of verifiedItems) {
        itemArgs.push(orderId, vi.product_id, vi.product_name, vi.unit, vi.qty, vi.price, vi.mrp, vi.image_url);
        followBatch.push({
          sql: 'UPDATE products SET stock = MAX(0, stock - ?) WHERE id = ?',
          args: [vi.qty, vi.product_id],
        });
      }
      followBatch.unshift({
        sql: `INSERT INTO order_items (order_id, product_id, product_name, unit, qty, price, mrp, image_url) VALUES ${rowPlaceholders}`,
        args: itemArgs,
      });
    }
    if (!isParchhi) {
      followBatch.push({ sql: "UPDATE users SET cart_json = '[]' WHERE id = ?", args: [req.user.id] });
    }
    if (followBatch.length > 0) {
      await dbBatch(followBatch);
    }
    if (!isParchhi) invalidateStoreCache(false);

    const createdOrder = {
      id: orderId,
      user_id: req.user.id,
      order_number: orderNumber,
      customer_name: customer_name.trim(),
      customer_phone: customer_phone.trim(),
      area: finalArea,
      address: finalAddress.trim(),
      landmark: landmark || '',
      fulfillment_type: isPickup ? 'pickup' : 'delivery',
      delivery_slot: finalSlot,
      payment_method: finalPayMethod,
      payment_status: finalPayStatus,
      payment_ref: '',
      subtotal,
      discount,
      delivery_fee,
      total,
      coupon_code: validCoupon,
      notes: notes || '',
      status: 'Placed',
      order_type: isParchhi ? 'parchhi' : 'cart',
      parchhi_text: parchhi_text || '',
      parchhi_image: parchhi_image || '',
      created_at: new Date().toISOString(),
    };
    const createdItems = verifiedItems.map((vi, idx) => ({ id: idx + 1, order_id: orderId, ...vi }));
    const wa_notification = triggerWhatsAppAutomationFast(createdOrder, 'placed', cachedSettings);

    // Emit instant SSE update & reply immediately without waiting on remote push fanout!
    emitSseEvent({ userId: req.user.id, event: 'order_update', data: { order: { ...createdOrder, items: createdItems } } });
    setImmediate(() => {
      createAndPushNotification({
        user_id: req.user.id,
        title: `Order #${createdOrder.order_number} Placed!`,
        message: isParchhi
          ? 'Your Kirana Parchhi was received. We will update your bill amount shortly!'
          : `Total ₹${createdOrder.total} • ${isPickup ? 'Self Store Pickup' : `Delivering to ${createdOrder.area}`}`,
        type: 'order',
        cta_label: 'Track Order',
        cta_action: `track:${createdOrder.order_number}`,
        order_id: createdOrder.id,
      }).catch(() => {});
    });

    res.status(201).json({ ...createdOrder, items: createdItems, wa_notification });
  })
);

// Customer pays for an order / Parchhi bill after bill amount is ready
app.post(
  '/api/orders/:id/pay',
  requireUser,
  asyncHandler(async (req, res) => {
    const { id } = req.params;
    const { payment_method, payment_ref } = req.body;
    const order = await dbGet('SELECT * FROM orders WHERE id = ?', id);
    if (!order) return res.status(404).json({ error: 'Order not found' });
    if (order.user_id && order.user_id !== req.user.id) {
      return res.status(403).json({ error: 'Not authorized for this order' });
    }
    if (!order.total || order.total <= 0) {
      return res.status(400).json({ error: 'Bill amount not finalized by store yet' });
    }

    await dbRun(
      `UPDATE orders
       SET payment_method = ?,
           payment_status = ?,
           payment_ref = ?,
           updated_at = datetime('now', '+5 hours', '+30 minutes')
       WHERE id = ?`,
      payment_method || 'UPI_NOW',
      payment_ref ? 'Paid (UPI Verification)' : 'Awaiting Verification',
      (payment_ref || '').trim(),
      id
    );

    const updated = await dbGet('SELECT * FROM orders WHERE id = ?', id);
    const items = await dbAll('SELECT * FROM order_items WHERE order_id = ?', id);

    if (updated.user_id) {
      emitSseEvent({ userId: updated.user_id, event: 'order_update', data: { order: { ...updated, items } } });
      setImmediate(() => {
        createAndPushNotification({
          user_id: updated.user_id,
          title: `Payment Submitted for #${updated.order_number}`,
          message: `₹${updated.total} UPI payment confirmation received. Thank you!`,
          type: 'order',
          cta_label: 'View Order',
          cta_action: 'account',
          order_id: updated.id,
        }).catch(() => {});
      });
    }

    res.json({ ...updated, items });
  })
);

// Track order by Order Number or Customer Phone
app.get(
  '/api/orders/track',
  asyncHandler(async (req, res) => {
    const { query } = req.query;
    if (!query || !query.trim()) {
      return res.status(400).json({ error: 'Enter Order ID or Mobile Number' });
    }
    const q = query.trim();
    const orders = await dbAll(
      `SELECT * FROM orders
       WHERE UPPER(order_number) = UPPER(?) OR customer_phone LIKE ?
       ORDER BY id DESC LIMIT 10`,
      q,
      `%${q}%`
    );

    res.json(await attachOrderItems(orders));
  })
);

// Get recent orders by customer phone (for App Reorder & Order History)
app.get(
  '/api/orders/by-phone/:phone',
  asyncHandler(async (req, res) => {
    const clean = req.params.phone.replace(/\D/g, '').slice(-10);
    if (clean.length < 10) return res.json([]);
    const orders = await dbAll('SELECT * FROM orders WHERE customer_phone LIKE ? ORDER BY id DESC LIMIT 15', `%${clean}`);
    res.json(await attachOrderItems(orders));
  })
);

// ==================== ADMIN ENDPOINTS ====================

// Verify Admin PIN
app.post(
  '/api/admin/login',
  asyncHandler(async (req, res) => {
    const { pin } = req.body;
    const savedPin = await getSetting('admin_pin', '1234');
    if (String(pin) === String(savedPin)) {
      return res.json({ ok: true });
    }
    res.status(401).json({ error: 'Galat PIN! Default PIN is 1234' });
  })
);

// Admin Dashboard Summary
app.get(
  '/api/admin/stats',
  requireAdmin,
  asyncHandler(async (_req, res) => {
    const [totalProducts, lowStock, outOfStock, pendingOrders, todayStats, totalRevenue] = await Promise.all([
      dbGet('SELECT COUNT(*) as c FROM products'),
      dbGet('SELECT COUNT(*) as c FROM products WHERE stock <= 10 AND is_active = 1'),
      dbGet('SELECT COUNT(*) as c FROM products WHERE stock = 0 AND is_active = 1'),
      dbGet("SELECT COUNT(*) as c FROM orders WHERE status IN ('Placed', 'Packing', 'Out for Delivery')"),
      dbGet(
        "SELECT COUNT(*) as cnt, COALESCE(SUM(total), 0) as rev FROM orders WHERE date(created_at) = date('now', '+5 hours', '+30 minutes') AND status != 'Cancelled'"
      ),
      dbGet("SELECT COALESCE(SUM(total), 0) as rev, COUNT(*) as cnt FROM orders WHERE status != 'Cancelled'"),
    ]);

    res.json({
      totalProducts: totalProducts?.c || 0,
      lowStock: lowStock?.c || 0,
      outOfStock: outOfStock?.c || 0,
      pendingOrders: pendingOrders?.c || 0,
      todayOrders: todayStats?.cnt || 0,
      todayRevenue: todayStats?.rev || 0,
      totalOrders: totalRevenue?.cnt || 0,
      totalRevenue: totalRevenue?.rev || 0,
    });
  })
);

// Create single product
app.post(
  '/api/admin/products',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const { name, name_hi, category_slug, subcategory_slug, brand, unit, mrp, price, stock, image_url, badge, is_featured, description, variants_json } = req.body;
    if (!name || price === undefined) {
      return res.status(400).json({ error: 'Product name and selling price are required' });
    }
    const sellPrice = Number(price);
    const mrpVal = Math.max(mrp ? Number(mrp) : sellPrice, sellPrice);
    const baseProd = {
      name: name.trim(),
      name_hi: name_hi || '',
      category_slug: category_slug || 'atta-rice-dal',
      subcategory_slug: subcategory_slug || '',
      brand: brand || '',
      unit: unit || '1 pc',
      mrp: mrpVal,
      price: sellPrice,
      description: description || '',
    };
    baseProd.subcategory_slug = baseProd.subcategory_slug || suggestSubcategory(baseProd);
    const finalVariants =
      variants_json && String(variants_json).trim() && String(variants_json) !== '[]'
        ? String(variants_json)
        : JSON.stringify(buildAutoVariants(baseProd));

    const info = await dbRun(
      `INSERT INTO products (name, name_hi, category_slug, subcategory_slug, brand, unit, mrp, price, stock, image_url, badge, is_featured, is_active, description, variants_json)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`,
      baseProd.name,
      baseProd.name_hi,
      baseProd.category_slug,
      baseProd.subcategory_slug,
      baseProd.brand,
      baseProd.unit,
      baseProd.mrp,
      baseProd.price,
      stock !== undefined ? parseInt(stock, 10) : 50,
      image_url || '',
      badge || '',
      is_featured ? 1 : 0,
      buildSeoDescription(baseProd),
      finalVariants
    );
    const created = await dbGet('SELECT * FROM products WHERE id = ?', info.lastInsertRowid);
    invalidateStoreCache();
    res.status(201).json(created);
  })
);

// SUPER-FAST BULK PRODUCT UPLOAD
app.post(
  '/api/admin/products/bulk',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const { products } = req.body;
    if (!Array.isArray(products) || products.length === 0) {
      return res.status(400).json({ error: 'Provide an array of products' });
    }

    const rows = [];
    for (const p of products) {
      if (!p.name || !String(p.name).trim()) continue;
      const sellPrice = Number(p.price) || 0;
      if (sellPrice <= 0) continue;
      const mrpVal = Math.max(Number(p.mrp) || sellPrice, sellPrice);
      const baseProd = {
        name: String(p.name).trim(),
        name_hi: p.name_hi ? String(p.name_hi).trim() : '',
        category_slug: p.category_slug || 'atta-rice-dal',
        subcategory_slug: p.subcategory_slug ? String(p.subcategory_slug).trim() : '',
        brand: p.brand ? String(p.brand).trim() : '',
        unit: p.unit ? String(p.unit).trim() : '1 pc',
        mrp: mrpVal,
        price: sellPrice,
        description: p.description || '',
      };
      baseProd.subcategory_slug = baseProd.subcategory_slug || suggestSubcategory(baseProd);
      const finalVariants =
        p.variants_json && String(p.variants_json) !== '[]'
          ? String(p.variants_json)
          : JSON.stringify(buildAutoVariants(baseProd));

      rows.push([
        baseProd.name,
        baseProd.name_hi,
        baseProd.category_slug,
        baseProd.subcategory_slug,
        baseProd.brand,
        baseProd.unit,
        baseProd.mrp,
        baseProd.price,
        p.stock !== undefined && p.stock !== '' ? parseInt(p.stock, 10) : 50,
        p.image_url || '',
        p.badge || '',
        p.is_featured ? 1 : 0,
        buildSeoDescription(baseProd),
        finalVariants,
      ]);
    }

    const statements = [];
    const CHUNK = 30;
    for (let i = 0; i < rows.length; i += CHUNK) {
      const slice = rows.slice(i, i + CHUNK);
      const ph = slice.map(() => '(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)').join(', ');
      statements.push({
        sql: `INSERT INTO products (name, name_hi, category_slug, subcategory_slug, brand, unit, mrp, price, stock, image_url, badge, is_featured, is_active, description, variants_json) VALUES ${ph}`,
        args: slice.flat(),
      });
    }
    if (statements.length > 0) await dbBatch(statements);

    invalidateStoreCache();
    res.status(201).json({ inserted: rows.length, ids: [] });
  })
);

// 1-Click Starter Kirana Essentials Pack Loader
app.post(
  '/api/admin/products/seed-pack',
  requireAdmin,
  asyncHandler(async (_req, res) => {
    const inserted = await seedDatabase(true);
    invalidateStoreCache();
    res.json({ inserted });
  })
);

// Update product
app.patch(
  '/api/admin/products/:id',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const { id } = req.params;
    const existing = await dbGet('SELECT * FROM products WHERE id = ?', id);
    if (!existing) return res.status(404).json({ error: 'Product not found' });

    const fields = ['name', 'name_hi', 'category_slug', 'subcategory_slug', 'brand', 'unit', 'mrp', 'price', 'stock', 'image_url', 'badge', 'is_featured', 'is_active', 'description', 'variants_json'];
    const updates = [];
    const values = [];

    for (const f of fields) {
      if (req.body[f] !== undefined) {
        updates.push(`${f} = ?`);
        values.push(req.body[f]);
      }
    }
    if (updates.length === 0) return res.json(existing);

    // Keep pack variants synced whenever Price, MRP, or Unit is edited without explicit variants_json
    if (
      req.body.variants_json === undefined &&
      (req.body.price !== undefined || req.body.mrp !== undefined || req.body.unit !== undefined)
    ) {
      const merged = {
        ...existing,
        price: req.body.price !== undefined ? Number(req.body.price) : existing.price,
        mrp: req.body.mrp !== undefined ? Number(req.body.mrp) : existing.mrp,
        unit: req.body.unit !== undefined ? req.body.unit : existing.unit,
      };
      updates.push('variants_json = ?');
      values.push(JSON.stringify(buildAutoVariants(merged)));
    }

    updates.push("updated_at = datetime('now', '+5 hours', '+30 minutes')");
    values.push(id);

    await dbRun(`UPDATE products SET ${updates.join(', ')} WHERE id = ?`, ...values);
    if (req.body.image_url !== undefined && req.body.image_url !== existing.image_url && existing.image_url) {
      cleanupUnusedCloudinaryImages([existing.image_url]).catch(() => {});
    }
    invalidateStoreCache();
    const updated = await dbGet('SELECT * FROM products WHERE id = ?', id);
    res.json(updated);
  })
);

// Delete product (+ auto-delete unreferenced Cloudinary image)
app.delete(
  '/api/admin/products/:id',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const existing = await dbGet('SELECT id, image_url FROM products WHERE id = ?', req.params.id);
    await dbRun('DELETE FROM products WHERE id = ?', req.params.id);
    const cloudinaryCleaned = existing?.image_url
      ? await cleanupUnusedCloudinaryImages([existing.image_url])
      : 0;
    invalidateStoreCache();
    res.json({ ok: true, cloudinaryCleaned });
  })
);

// Bulk delete products (+ auto-delete unreferenced Cloudinary images)
app.post(
  '/api/admin/products/bulk-delete',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const { ids } = req.body;
    if (!Array.isArray(ids) || ids.length === 0) return res.status(400).json({ error: 'Provide product ids' });
    const cleanIds = ids.map(Number).filter((x) => Number.isFinite(x));
    if (cleanIds.length === 0) return res.json({ deleted: 0, cloudinaryCleaned: 0 });
    const ph = cleanIds.map(() => '?').join(', ');
    const rows = await dbAll(`SELECT image_url FROM products WHERE id IN (${ph})`, ...cleanIds);
    const info = await dbRun(`DELETE FROM products WHERE id IN (${ph})`, ...cleanIds);
    const cloudinaryCleaned = await cleanupUnusedCloudinaryImages(rows.map((r) => r.image_url));
    invalidateStoreCache();
    res.json({ deleted: info.changes, cloudinaryCleaned });
  })
);

// List all orders for Admin
app.get(
  '/api/admin/orders',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const { status } = req.query;
    let sql = 'SELECT * FROM orders';
    const params = [];
    if (status && status !== 'All') {
      sql += ' WHERE status = ?';
      params.push(status);
    }
    sql += ' ORDER BY id DESC LIMIT 200';
    const orders = await dbAll(sql, ...params);
    res.json(await attachOrderItems(orders));
  })
);

// Update order status / payment status / total + trigger Notifications
app.patch(
  '/api/admin/orders/:id',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const { id } = req.params;
    const { status, payment_status, total } = req.body;
    const [order, storeData] = await Promise.all([
      dbGet('SELECT * FROM orders WHERE id = ?', id),
      getStoreInitPayload(),
    ]);
    if (!order) return res.status(404).json({ error: 'Order not found' });

    const [, items] = await Promise.all([
      dbRun(
        `UPDATE orders
         SET status = COALESCE(?, status),
             payment_status = COALESCE(?, payment_status),
             total = COALESCE(?, total),
             updated_at = datetime('now', '+5 hours', '+30 minutes')
         WHERE id = ?`,
        status || null,
        payment_status || null,
        total !== undefined ? Number(total) : null,
        id
      ),
      dbAll('SELECT * FROM order_items WHERE order_id = ?', id),
    ]);

    const updated = {
      ...order,
      status: status || order.status,
      payment_status: payment_status || order.payment_status,
      total: total !== undefined ? Number(total) : order.total,
      updated_at: new Date().toISOString(),
    };

    let eventType = 'status';
    if (total !== undefined && Number(total) > 0 && Number(total) !== Number(order.total)) {
      eventType = 'bill_ready';
    }
    const wa_notification = triggerWhatsAppAutomationFast(updated, eventType, storeData.settings || {});

    if (updated.user_id) {
      // Emit instant real-time order update via SSE so customer phone updates immediately!
      emitSseEvent({ userId: updated.user_id, event: 'order_update', data: { order: { ...updated, items } } });

      setImmediate(() => {
        if (eventType === 'bill_ready') {
          createAndPushNotification({
            user_id: updated.user_id,
            title: `Bill Ready: ₹${updated.total} (#${updated.order_number})`,
            message: `Your Kirana Parchhi bill is ready! Tap Pay Now to pay ₹${updated.total} via UPI.`,
            type: 'bill_ready',
            cta_label: `Pay ₹${updated.total} Now`,
            cta_action: `pay:${updated.id}`,
            order_id: updated.id,
          }).catch(() => {});
        } else if (status && status !== order.status) {
          const statusMsgMap = {
            Packing: `Order #${updated.order_number} accepted! Our team is packing your items.`,
            'Ready for Pickup': `Order #${updated.order_number} is packed & ready for pickup at Yug Provision counter!`,
            'Out for Delivery': `Order #${updated.order_number} is out for delivery to ${updated.area}!`,
            Delivered: `Order #${updated.order_number} delivered! Dhanyawad for shopping with Yug Provision.`,
            Cancelled: `Order #${updated.order_number} has been cancelled.`,
          };
          createAndPushNotification({
            user_id: updated.user_id,
            title: `Order #${updated.order_number}: ${updated.status}`,
            message: statusMsgMap[updated.status] || `Your order status changed to ${updated.status}.`,
            type: 'order',
            cta_label: updated.total > 0 && updated.payment_status !== 'Paid' ? `Pay ₹${updated.total}` : 'Track Order',
            cta_action: updated.total > 0 && updated.payment_status !== 'Paid' ? `pay:${updated.id}` : `track:${updated.order_number}`,
            order_id: updated.id,
          }).catch(() => {});
        }
      });
    }

    res.json({ ...updated, items, wa_notification });
  })
);

// Delete single order
app.delete(
  '/api/admin/orders/:id',
  requireAdmin,
  asyncHandler(async (req, res) => {
    await dbRun('DELETE FROM orders WHERE id = ?', req.params.id);
    res.json({ ok: true });
  })
);

// Bulk delete orders
app.post(
  '/api/admin/orders/bulk-delete',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const { ids, status } = req.body;
    if (status) {
      const info = await dbRun('DELETE FROM orders WHERE status = ?', status);
      return res.json({ deleted: info.changes });
    }
    if (Array.isArray(ids) && ids.length > 0) {
      const cleanIds = ids.map(Number).filter((x) => Number.isFinite(x));
      if (cleanIds.length === 0) return res.json({ deleted: 0 });
      const ph = cleanIds.map(() => '?').join(', ');
      const info = await dbRun(`DELETE FROM orders WHERE id IN (${ph})`, ...cleanIds);
      return res.json({ deleted: info.changes });
    }
    res.status(400).json({ error: 'Provide order ids or status' });
  })
);

// Contact Us Inquiry Submission (Public)
app.post(
  '/api/contact',
  asyncHandler(async (req, res) => {
    const { name, phone, email, subject, message } = req.body;
    if (!name || !phone || !message) {
      return res.status(400).json({ error: 'Name, phone number, and message are required.' });
    }
    const info = await dbRun(
      `INSERT INTO contact_messages (name, phone, email, subject, message)
       VALUES (?, ?, ?, ?, ?)`,
      name.trim(),
      phone.trim(),
      (email || '').trim(),
      subject || 'General Inquiry',
      message.trim()
    );
    res.status(201).json({ ok: true, id: info.lastInsertRowid });
  })
);

// Admin Contact Messages Inbox
app.get(
  '/api/admin/messages',
  requireAdmin,
  asyncHandler(async (_req, res) => {
    res.json(await dbAll('SELECT * FROM contact_messages ORDER BY id DESC LIMIT 100'));
  })
);

app.delete(
  '/api/admin/messages/:id',
  requireAdmin,
  asyncHandler(async (req, res) => {
    await dbRun('DELETE FROM contact_messages WHERE id = ?', req.params.id);
    res.json({ ok: true });
  })
);

// Admin Category create, update, delete
app.post(
  '/api/admin/categories',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const { name, name_hi, icon, color, sort_order } = req.body;
    if (!name) return res.status(400).json({ error: 'Category name required' });
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
    const info = await dbRun(
      'INSERT INTO categories (name, name_hi, slug, icon, color, sort_order) VALUES (?, ?, ?, ?, ?, ?)',
      name.trim(),
      name_hi || '',
      slug,
      icon || '🛒',
      color || '#ecfdf5',
      sort_order !== undefined ? parseInt(sort_order, 10) : 99
    );
    invalidateStoreCache();
    res.status(201).json(await dbGet('SELECT * FROM categories WHERE id = ?', info.lastInsertRowid));
  })
);

app.patch(
  '/api/admin/categories/:id',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const { id } = req.params;
    const existing = await dbGet('SELECT * FROM categories WHERE id = ?', id);
    if (!existing) return res.status(404).json({ error: 'Category not found' });
    const fields = ['name', 'name_hi', 'icon', 'color', 'sort_order'];
    const updates = [];
    const values = [];
    for (const f of fields) {
      if (req.body[f] !== undefined) {
        updates.push(`${f} = ?`);
        values.push(f === 'sort_order' ? parseInt(req.body[f], 10) || 0 : req.body[f]);
      }
    }
    if (updates.length > 0) {
      values.push(id);
      await dbRun(`UPDATE categories SET ${updates.join(', ')} WHERE id = ?`, ...values);
      invalidateStoreCache();
    }
    res.json(await dbGet('SELECT * FROM categories WHERE id = ?', id));
  })
);

app.delete(
  '/api/admin/categories/:id',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const existing = await dbGet('SELECT * FROM categories WHERE id = ?', req.params.id);
    if (!existing) return res.status(404).json({ error: 'Category not found' });
    await dbRun('DELETE FROM subcategories WHERE category_slug = ?', existing.slug);
    await dbRun('DELETE FROM categories WHERE id = ?', req.params.id);
    invalidateStoreCache();
    res.json({ ok: true });
  })
);

// Admin Subcategories CRUD
app.post(
  '/api/admin/subcategories',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const { category_slug, name, name_hi, icon, sort_order } = req.body;
    if (!category_slug || !name || !String(name).trim()) {
      return res.status(400).json({ error: 'Parent category and subcategory name are required' });
    }
    let baseSlug = String(name).trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
    if (!baseSlug) baseSlug = `sub-${Date.now()}`;
    const dup = await dbGet('SELECT id FROM subcategories WHERE slug = ?', baseSlug);
    const slug = dup ? `${baseSlug}-${Date.now().toString(36).slice(-4)}` : baseSlug;
    const info = await dbRun(
      'INSERT INTO subcategories (category_slug, name, name_hi, slug, icon, sort_order) VALUES (?, ?, ?, ?, ?, ?)',
      category_slug,
      String(name).trim(),
      name_hi || '',
      slug,
      icon || '🏷️',
      sort_order !== undefined ? parseInt(sort_order, 10) : 50
    );
    invalidateStoreCache();
    res.status(201).json(await dbGet('SELECT * FROM subcategories WHERE id = ?', info.lastInsertRowid));
  })
);

app.patch(
  '/api/admin/subcategories/:id',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const { id } = req.params;
    const existing = await dbGet('SELECT * FROM subcategories WHERE id = ?', id);
    if (!existing) return res.status(404).json({ error: 'Subcategory not found' });
    const fields = ['category_slug', 'name', 'name_hi', 'icon', 'sort_order'];
    const updates = [];
    const values = [];
    for (const f of fields) {
      if (req.body[f] !== undefined) {
        updates.push(`${f} = ?`);
        values.push(f === 'sort_order' ? parseInt(req.body[f], 10) || 0 : req.body[f]);
      }
    }
    if (updates.length > 0) {
      values.push(id);
      await dbRun(`UPDATE subcategories SET ${updates.join(', ')} WHERE id = ?`, ...values);
      invalidateStoreCache();
    }
    res.json(await dbGet('SELECT * FROM subcategories WHERE id = ?', id));
  })
);

app.delete(
  '/api/admin/subcategories/:id',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const existing = await dbGet('SELECT * FROM subcategories WHERE id = ?', req.params.id);
    if (!existing) return res.status(404).json({ error: 'Subcategory not found' });
    await dbRun("UPDATE products SET subcategory_slug = '' WHERE subcategory_slug = ?", existing.slug);
    await dbRun('DELETE FROM subcategories WHERE id = ?', req.params.id);
    invalidateStoreCache();
    res.json({ ok: true });
  })
);

// Admin Settings update
app.put(
  '/api/admin/settings',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const allowed = [
      'store_name', 'store_name_hi', 'tagline', 'city', 'address', 'phone', 'whatsapp',
      'upi_id', 'store_open', 'open_hours', 'free_delivery_above', 'default_delivery_fee',
      'delivery_promise', 'delivery_partner_name', 'delivery_partner_phone', 'announcement',
      'wa_auto_mode', 'wa_popup_on_update', 'wa_webhook_url', 'wa_cloud_phone_id', 'wa_cloud_token',
      'admin_pin',
    ];
    const entries = [];
    for (const key of allowed) {
      if (req.body[key] !== undefined) {
        entries.push([key, req.body[key]]);
      }
    }
    if (entries.length > 0) {
      await setSettingsBulk(entries);
    }
    invalidateAdminPinCache();
    invalidateStoreCache();
    const { admin_pin, vapid_private_key, ...publicSettings } = await getAllSettings();
    res.json(publicSettings);
  })
);

// Admin Analytics
app.get(
  '/api/admin/analytics',
  requireAdmin,
  asyncHandler(async (_req, res) => {
    const [daily, topProducts, khataSummary, categoryCounts] = await Promise.all([
      dbAll(`
        SELECT date(created_at) as day, COUNT(*) as orders, COALESCE(SUM(total), 0) as revenue
        FROM orders
        WHERE status != 'Cancelled' AND date(created_at) >= date('now', '+5 hours', '+30 minutes', '-6 days')
        GROUP BY date(created_at)
        ORDER BY day ASC
      `),
      dbAll(`
        SELECT product_name, SUM(qty) as total_qty, SUM(qty * price) as total_sales
        FROM order_items oi
        JOIN orders o ON o.id = oi.order_id
        WHERE o.status != 'Cancelled'
        GROUP BY product_name
        ORDER BY total_qty DESC
        LIMIT 6
      `),
      dbGet(`
        SELECT COUNT(*) as cnt, COALESCE(SUM(total), 0) as total
        FROM orders
        WHERE payment_method = 'KHATA' AND payment_status != 'Paid' AND status != 'Cancelled'
      `),
      dbAll(`
        SELECT c.name, c.icon, COUNT(p.id) as count
        FROM categories c
        LEFT JOIN products p ON p.category_slug = c.slug AND p.is_active = 1
        GROUP BY c.id
        ORDER BY count DESC
      `),
    ]);

    res.json({ daily, topProducts, khataSummary, categoryCounts });
  })
);

// Bulk Price / Stock Adjuster
app.post(
  '/api/admin/products/bulk-adjust',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const { action, category_slug, subcategory_slug, ids, percent, flat, stock_value } = req.body;
    if (action === 'set_subcategory') {
      const cleanIds = Array.isArray(ids) ? ids.map(Number).filter((x) => Number.isFinite(x)) : [];
      if (cleanIds.length === 0) return res.status(400).json({ error: 'Select at least one product' });
      const ph = cleanIds.map(() => '?').join(', ');
      const info = category_slug && category_slug !== 'all'
        ? await dbRun(`UPDATE products SET category_slug = ?, subcategory_slug = ? WHERE id IN (${ph})`, category_slug, subcategory_slug || '', ...cleanIds)
        : await dbRun(`UPDATE products SET subcategory_slug = ? WHERE id IN (${ph})`, subcategory_slug || '', ...cleanIds);
      invalidateStoreCache();
      return res.json({ updated: info.changes });
    }
    if (action === 'auto_subcategorize') {
      const rows = await dbAll("SELECT * FROM products WHERE subcategory_slug IS NULL OR subcategory_slug = ''");
      let updated = 0;
      const stmts = [];
      for (const r of rows) {
        const sc = suggestSubcategory(r);
        if (sc) {
          stmts.push({ sql: 'UPDATE products SET subcategory_slug = ? WHERE id = ?', args: [sc, r.id] });
          updated++;
        }
      }
      if (stmts.length > 0) await dbBatch(stmts);
      invalidateStoreCache();
      return res.json({ updated });
    }
    if (action === 'restock_low') {
      const target = parseInt(stock_value || '50', 10);
      const info = await dbRun('UPDATE products SET stock = ? WHERE stock <= 10', target);
      invalidateStoreCache();
      return res.json({ updated: info.changes });
    }
    if (action === 'price_percent' && percent) {
      const mult = 1 + Number(percent) / 100;
      const sql =
        category_slug && category_slug !== 'all'
          ? 'UPDATE products SET price = MAX(1, ROUND(price * ?)), mrp = MAX(price, ROUND(mrp * ?)) WHERE category_slug = ?'
          : 'UPDATE products SET price = MAX(1, ROUND(price * ?)), mrp = MAX(price, ROUND(mrp * ?))';
      const info =
        category_slug && category_slug !== 'all'
          ? await dbRun(sql, mult, mult, category_slug)
          : await dbRun(sql, mult, mult);
      const affected =
        category_slug && category_slug !== 'all'
          ? await dbAll('SELECT * FROM products WHERE category_slug = ?', category_slug)
          : await dbAll('SELECT * FROM products');
      if (affected.length > 0) {
        await dbBatch(
          affected.map((p) => ({
            sql: 'UPDATE products SET variants_json = ? WHERE id = ?',
            args: [JSON.stringify(buildAutoVariants(p)), p.id],
          }))
        );
      }
      invalidateStoreCache();
      return res.json({ updated: info.changes });
    }
    if (action === 'price_flat' && flat) {
      const delta = Number(flat);
      const sql =
        category_slug && category_slug !== 'all'
          ? 'UPDATE products SET price = MAX(1, price + ?) WHERE category_slug = ?'
          : 'UPDATE products SET price = MAX(1, price + ?)';
      const info =
        category_slug && category_slug !== 'all'
          ? await dbRun(sql, delta, category_slug)
          : await dbRun(sql, delta);
      const affected =
        category_slug && category_slug !== 'all'
          ? await dbAll('SELECT * FROM products WHERE category_slug = ?', category_slug)
          : await dbAll('SELECT * FROM products');
      if (affected.length > 0) {
        await dbBatch(
          affected.map((p) => ({
            sql: 'UPDATE products SET variants_json = ? WHERE id = ?',
            args: [JSON.stringify(buildAutoVariants(p)), p.id],
          }))
        );
      }
      invalidateStoreCache();
      return res.json({ updated: info.changes });
    }
    res.status(400).json({ error: 'Invalid bulk adjust action' });
  })
);

// Walk-in / Phone POS Quick Order
app.post(
  '/api/admin/orders/pos',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const { customer_name, customer_phone, payment_method, items, area } = req.body;
    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: 'Add at least 1 product to POS bill' });
    }
    let subtotal = 0;
    const verified = [];
    for (const it of items) {
      const prod = await dbGet('SELECT * FROM products WHERE id = ?', it.id);
      const qty = Math.max(1, parseInt(it.qty, 10) || 1);
      if (prod) {
        subtotal += prod.price * qty;
        verified.push({ prod, qty });
      }
    }
    const orderNumber = `YP-${Math.floor(100000 + Math.random() * 900000)}`;
    const orderId = await withTransaction(async (tx) => {
      const info = await tx.run(
        `INSERT INTO orders (
          order_number, customer_name, customer_phone, area, address,
          delivery_slot, payment_method, payment_status, subtotal, discount, delivery_fee,
          total, status, order_type
        ) VALUES (?, ?, ?, ?, ?, 'Walk-in / Counter', ?, ?, ?, 0, 0, ?, 'Delivered', 'pos')`,
        orderNumber,
        customer_name || 'Walk-in Customer',
        customer_phone || '0000000000',
        area || 'Main Market & Jawahar Marg',
        'Counter / Walk-in Bill — Yug Provision',
        payment_method || 'COD',
        payment_method === 'KHATA' ? 'Pending' : 'Paid',
        subtotal,
        subtotal
      );
      const newOrderId = info.lastInsertRowid;
      for (const v of verified) {
        await tx.run(
          'INSERT INTO order_items (order_id, product_id, product_name, unit, qty, price, mrp, image_url) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
          newOrderId,
          v.prod.id,
          v.prod.name,
          v.prod.unit,
          v.qty,
          v.prod.price,
          v.prod.mrp,
          v.prod.image_url || ''
        );
        await tx.run('UPDATE products SET stock = MAX(0, stock - ?) WHERE id = ?', v.qty, v.prod.id);
      }
      return newOrderId;
    });

    const [created, createdItems] = await Promise.all([
      dbGet('SELECT * FROM orders WHERE id = ?', orderId),
      dbAll('SELECT * FROM order_items WHERE order_id = ?', orderId),
    ]);
    res.status(201).json({ ...created, items: createdItems });
  })
);

// Admin Delivery Areas CRUD
app.post(
  '/api/admin/areas',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const { name, eta, fee, min_order } = req.body;
    if (!name || !String(name).trim()) return res.status(400).json({ error: 'Area name required' });
    const feeVal = fee !== undefined && fee !== '' ? Math.max(0, Number(fee) || 0) : 0;
    const minVal = min_order !== undefined && min_order !== '' ? Math.max(0, Number(min_order) || 0) : 99;
    const info = await dbRun(
      'INSERT INTO delivery_areas (name, eta, fee, min_order, is_active) VALUES (?, ?, ?, ?, 1)',
      String(name).trim(),
      eta || '25-35 mins',
      feeVal,
      minVal
    );
    invalidateStoreCache();
    res.status(201).json(await dbGet('SELECT * FROM delivery_areas WHERE id = ?', info.lastInsertRowid));
  })
);

app.patch(
  '/api/admin/areas/:id',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const { id } = req.params;
    const existing = await dbGet('SELECT * FROM delivery_areas WHERE id = ?', id);
    if (!existing) return res.status(404).json({ error: 'Delivery area not found' });

    const { name, eta, fee, min_order, is_active } = req.body;
    const nextName = name !== undefined && String(name).trim() ? String(name).trim() : existing.name;
    const nextEta = eta !== undefined && String(eta).trim() ? String(eta).trim() : existing.eta;
    const nextFee = fee !== undefined && fee !== '' ? Math.max(0, Number(fee) || 0) : existing.fee;
    const nextMin = min_order !== undefined && min_order !== '' ? Math.max(0, Number(min_order) || 0) : existing.min_order;
    const nextActive = is_active !== undefined ? (is_active ? 1 : 0) : existing.is_active;

    await dbRun(
      'UPDATE delivery_areas SET name = ?, eta = ?, fee = ?, min_order = ?, is_active = ? WHERE id = ?',
      nextName,
      nextEta,
      nextFee,
      nextMin,
      nextActive,
      id
    );
    invalidateStoreCache();
    res.json(await dbGet('SELECT * FROM delivery_areas WHERE id = ?', id));
  })
);

app.delete(
  '/api/admin/areas/:id',
  requireAdmin,
  asyncHandler(async (req, res) => {
    await dbRun('DELETE FROM delivery_areas WHERE id = ?', req.params.id);
    invalidateStoreCache();
    res.json({ ok: true });
  })
);

// Admin Coupons CRUD
app.post(
  '/api/admin/coupons',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const { code, type, value, min_order, max_discount, description } = req.body;
    if (!code || !value) return res.status(400).json({ error: 'Coupon code and value required' });
    const info = await dbRun(
      'INSERT INTO coupons (code, type, value, min_order, max_discount, description, is_active) VALUES (?, ?, ?, ?, ?, ?, 1)',
      code.trim().toUpperCase(),
      type || 'flat',
      Number(value),
      Number(min_order) || 199,
      Number(max_discount) || 200,
      description || ''
    );
    invalidateStoreCache();
    res.status(201).json(await dbGet('SELECT * FROM coupons WHERE id = ?', info.lastInsertRowid));
  })
);

app.delete(
  '/api/admin/coupons/:id',
  requireAdmin,
  asyncHandler(async (req, res) => {
    await dbRun('DELETE FROM coupons WHERE id = ?', req.params.id);
    invalidateStoreCache();
    res.json({ ok: true });
  })
);

function getPublicOrigin(req) {
  const host = req.get('host') || `localhost:${PORT}`;
  const fwdProto = (req.headers['x-forwarded-proto'] || '').split(',')[0].trim();
  const proto = fwdProto || (host.includes('onrender.com') ? 'https' : req.protocol || 'http');
  return `${proto}://${host}`;
}

// Dynamic SEO robots.txt & sitemap.xml (RAM-cached for instant Googlebot fetch)
app.get('/robots.txt', (req, res) => {
  const host = getPublicOrigin(req);
  res.setHeader('Cache-Control', 'public, max-age=1800');
  res.type('text/plain').send(
    `User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api/admin\nSitemap: ${host}/sitemap.xml\n`
  );
});

app.get(
  '/sitemap.xml',
  asyncHandler(async (req, res) => {
    const host = getPublicOrigin(req);
    const { categories: cats, products: prods } = await getStoreInitPayload();
    const staticPages = ['/', '/?page=about', '/?page=contact', '/?page=privacy', '/?page=terms', '/?page=delete-account'];
    const urls = [
      ...staticPages.map((p) => `<url><loc>${host}${p}</loc><changefreq>daily</changefreq><priority>1.0</priority></url>`),
      ...cats.map((c) => `<url><loc>${host}/?category=${encodeURIComponent(c.slug)}</loc><changefreq>daily</changefreq><priority>0.8</priority></url>`),
      ...prods.map((p) => `<url><loc>${host}/?product=${p.id}</loc><changefreq>weekly</changefreq><priority>0.7</priority></url>`),
    ];
    res.setHeader('Cache-Control', 'public, max-age=1800');
    res.type('application/xml').send(
      `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>`
    );
  })
);

// Serve built Vite frontend in production with aggressive immutable caching for hashed assets
const distPath = path.join(__dirname, '..', 'dist');
if (fs.existsSync(distPath)) {
  app.use(
    '/assets',
    express.static(path.join(distPath, 'assets'), {
      maxAge: '365d',
      immutable: true,
    })
  );
  app.use(
    '/images',
    express.static(path.join(distPath, 'images'), {
      maxAge: '1d',
    })
  );
  app.use(
    express.static(distPath, {
      setHeaders: (res, filePath) => {
        if (filePath.endsWith('index.html') || filePath.endsWith('sw.js') || filePath.endsWith('manifest.json')) {
          res.setHeader('Cache-Control', 'no-cache');
        } else if (filePath.endsWith('.png') || filePath.endsWith('.jpg') || filePath.endsWith('.svg')) {
          res.setHeader('Cache-Control', 'public, max-age=86400');
        }
      },
    })
  );
  app.get('*', (_req, res) => {
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(path.join(distPath, 'index.html'));
  });
}

// Express error handler
app.use((err, _req, res, _next) => {
  console.error('Server Error:', err);
  res.status(500).json({ error: err.message || 'Internal Server Error' });
});

async function startServer() {
  await initDatabase();
  await ensureVapidKeys().catch((e) => console.warn('VAPID init warning:', e.message));
  await seedDatabase(false);
  await getStoreInitPayload().catch(() => {});
  app.listen(PORT, () => {
    console.log(
      `Yug Provision server running at http://localhost:${PORT} [DB: ${
        isTurso ? 'Turso Cloud' : 'Local SQLite'
      }, Media: ${isCloudinaryConfigured ? 'Cloudinary' : 'Local Disk'}]`
    );
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
