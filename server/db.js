try {
  require('dotenv').config({ quiet: true });
} catch (_) {}

const { createClient } = require('@libsql/client');
const { pathToFileURL } = require('node:url');
const path = require('node:path');
const fs = require('node:fs');

const tursoUrl = (process.env.TURSO_DATABASE_URL || '').trim();
const tursoToken = (process.env.TURSO_AUTH_TOKEN || '').trim();
const isTurso = Boolean(tursoUrl);

let client;
if (isTurso) {
  client = createClient({
    url: tursoUrl,
    authToken: tursoToken || undefined,
  });
} else {
  const dataDir = path.join(__dirname, '..', 'data');
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }
  const dbPath = path.join(dataDir, 'yug_provision.db');
  client = createClient({
    url: pathToFileURL(dbPath).href,
  });
}

function normalizeRow(row) {
  if (!row) return undefined;
  const obj = {};
  for (const [k, v] of Object.entries(row)) {
    obj[k] = typeof v === 'bigint' ? Number(v) : v;
  }
  return obj;
}

function sanitizeArgs(args) {
  return args.map((v) => (v === undefined ? null : v));
}

async function dbGet(sql, ...args) {
  const res = await client.execute({ sql, args: sanitizeArgs(args) });
  return res.rows.length > 0 ? normalizeRow(res.rows[0]) : undefined;
}

async function dbAll(sql, ...args) {
  const res = await client.execute({ sql, args: sanitizeArgs(args) });
  return res.rows.map(normalizeRow);
}

async function dbRun(sql, ...args) {
  const res = await client.execute({ sql, args: sanitizeArgs(args) });
  return {
    lastInsertRowid: res.lastInsertRowid !== undefined ? Number(res.lastInsertRowid) : 0,
    changes: Number(res.rowsAffected || 0),
  };
}

async function dbExec(sql) {
  await client.executeMultiple(sql);
}

async function dbBatch(statements) {
  if (!statements || statements.length === 0) return [];
  const formatted = statements.map((st) =>
    typeof st === 'string'
      ? { sql: st, args: [] }
      : { sql: st.sql, args: sanitizeArgs(st.args || []) }
  );
  return client.batch(formatted, 'write');
}

async function withTransaction(fn) {
  const tx = await client.transaction('write');
  const txApi = {
    async get(sql, ...args) {
      const res = await tx.execute({ sql, args: sanitizeArgs(args) });
      return res.rows.length > 0 ? normalizeRow(res.rows[0]) : undefined;
    },
    async all(sql, ...args) {
      const res = await tx.execute({ sql, args: sanitizeArgs(args) });
      return res.rows.map(normalizeRow);
    },
    async run(sql, ...args) {
      const res = await tx.execute({ sql, args: sanitizeArgs(args) });
      return {
        lastInsertRowid: res.lastInsertRowid !== undefined ? Number(res.lastInsertRowid) : 0,
        changes: Number(res.rowsAffected || 0),
      };
    },
  };

  try {
    const out = await fn(txApi);
    await tx.commit();
    return out;
  } catch (err) {
    try {
      await tx.rollback();
    } catch (_) {}
    throw err;
  } finally {
    try {
      tx.close();
    } catch (_) {}
  }
}

const SCHEMA_SQL = `
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS categories (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    name_hi TEXT DEFAULT '',
    slug TEXT UNIQUE NOT NULL,
    icon TEXT DEFAULT '🛒',
    color TEXT DEFAULT '#ecfdf5',
    sort_order INTEGER DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS subcategories (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    category_slug TEXT NOT NULL,
    name TEXT NOT NULL,
    name_hi TEXT DEFAULT '',
    slug TEXT UNIQUE NOT NULL,
    icon TEXT DEFAULT '🏷️',
    sort_order INTEGER DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS products (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    name_hi TEXT DEFAULT '',
    category_slug TEXT NOT NULL,
    subcategory_slug TEXT DEFAULT '',
    brand TEXT DEFAULT '',
    unit TEXT DEFAULT '1 pc',
    mrp REAL NOT NULL,
    price REAL NOT NULL,
    stock INTEGER DEFAULT 50,
    image_url TEXT DEFAULT '',
    badge TEXT DEFAULT '',
    is_featured INTEGER DEFAULT 0,
    is_active INTEGER DEFAULT 1,
    description TEXT DEFAULT '',
    variants_json TEXT DEFAULT '[]',
    created_at TEXT DEFAULT (datetime('now', '+5 hours', '+30 minutes')),
    updated_at TEXT DEFAULT (datetime('now', '+5 hours', '+30 minutes'))
  );

  CREATE TABLE IF NOT EXISTS contact_messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    phone TEXT NOT NULL,
    email TEXT DEFAULT '',
    subject TEXT DEFAULT 'General Inquiry',
    message TEXT NOT NULL,
    created_at TEXT DEFAULT (datetime('now', '+5 hours', '+30 minutes'))
  );

  CREATE TABLE IF NOT EXISTS notifications (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    type TEXT DEFAULT 'info',
    image_url TEXT DEFAULT '',
    cta_label TEXT DEFAULT '',
    cta_action TEXT DEFAULT 'home',
    order_id INTEGER,
    created_at TEXT DEFAULT (datetime('now', '+5 hours', '+30 minutes'))
  );

  CREATE TABLE IF NOT EXISTS notification_reads (
    notification_id INTEGER NOT NULL,
    viewer_key TEXT NOT NULL,
    read_at TEXT DEFAULT (datetime('now', '+5 hours', '+30 minutes')),
    PRIMARY KEY (notification_id, viewer_key)
  );

  CREATE TABLE IF NOT EXISTS delivery_areas (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE,
    eta TEXT DEFAULT '20-30 mins',
    fee REAL DEFAULT 0,
    min_order REAL DEFAULT 99,
    is_active INTEGER DEFAULT 1
  );

  CREATE TABLE IF NOT EXISTS coupons (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    code TEXT NOT NULL UNIQUE,
    type TEXT NOT NULL DEFAULT 'flat',
    value REAL NOT NULL,
    min_order REAL DEFAULT 199,
    max_discount REAL DEFAULT 200,
    description TEXT DEFAULT '',
    is_active INTEGER DEFAULT 1
  );

  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    phone TEXT UNIQUE NOT NULL,
    email TEXT DEFAULT '',
    password_hash TEXT NOT NULL,
    avatar_url TEXT DEFAULT '',
    cart_json TEXT DEFAULT '[]',
    wishlist_json TEXT DEFAULT '[]',
    created_at TEXT DEFAULT (datetime('now', '+5 hours', '+30 minutes'))
  );

  CREATE TABLE IF NOT EXISTS user_addresses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    label TEXT DEFAULT 'Home',
    area TEXT NOT NULL,
    address TEXT NOT NULL,
    landmark TEXT DEFAULT '',
    is_default INTEGER DEFAULT 0,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS user_sessions (
    token TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL,
    created_at TEXT DEFAULT (datetime('now', '+5 hours', '+30 minutes')),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    order_number TEXT UNIQUE NOT NULL,
    customer_name TEXT NOT NULL,
    customer_phone TEXT NOT NULL,
    area TEXT NOT NULL,
    address TEXT NOT NULL,
    landmark TEXT DEFAULT '',
    fulfillment_type TEXT DEFAULT 'delivery',
    delivery_slot TEXT DEFAULT 'Express (20-30 mins)',
    payment_method TEXT DEFAULT 'COD',
    payment_status TEXT DEFAULT 'Pending',
    payment_ref TEXT DEFAULT '',
    subtotal REAL NOT NULL DEFAULT 0,
    discount REAL NOT NULL DEFAULT 0,
    delivery_fee REAL NOT NULL DEFAULT 0,
    total REAL NOT NULL DEFAULT 0,
    coupon_code TEXT DEFAULT '',
    notes TEXT DEFAULT '',
    status TEXT DEFAULT 'Placed',
    order_type TEXT DEFAULT 'cart',
    parchhi_text TEXT DEFAULT '',
    parchhi_image TEXT DEFAULT '',
    created_at TEXT DEFAULT (datetime('now', '+5 hours', '+30 minutes')),
    updated_at TEXT DEFAULT (datetime('now', '+5 hours', '+30 minutes'))
  );

  CREATE TABLE IF NOT EXISTS order_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id INTEGER NOT NULL,
    product_id INTEGER,
    product_name TEXT NOT NULL,
    unit TEXT DEFAULT '',
    qty INTEGER NOT NULL,
    price REAL NOT NULL,
    mrp REAL NOT NULL,
    image_url TEXT DEFAULT '',
    FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS push_subscriptions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    endpoint TEXT UNIQUE NOT NULL,
    p256dh TEXT NOT NULL,
    auth TEXT NOT NULL,
    user_id INTEGER,
    viewer_key TEXT DEFAULT '',
    user_agent TEXT DEFAULT '',
    created_at TEXT DEFAULT (datetime('now', '+5 hours', '+30 minutes'))
  );

  CREATE INDEX IF NOT EXISTS idx_orders_user_id ON orders(user_id, id DESC);
  CREATE INDEX IF NOT EXISTS idx_order_items_order_id ON order_items(order_id);
  CREATE INDEX IF NOT EXISTS idx_notifications_user_id ON notifications(user_id, id DESC);
  CREATE INDEX IF NOT EXISTS idx_products_active ON products(is_active, is_featured DESC, id DESC);
  CREATE INDEX IF NOT EXISTS idx_products_cat ON products(category_slug, is_active);
  CREATE INDEX IF NOT EXISTS idx_subcategories_cat ON subcategories(category_slug, sort_order);
  CREATE INDEX IF NOT EXISTS idx_push_user_id ON push_subscriptions(user_id);
  CREATE INDEX IF NOT EXISTS idx_push_viewer_key ON push_subscriptions(viewer_key);
`;

let initPromise = null;

async function initDatabase() {
  if (initPromise) return initPromise;
  initPromise = (async () => {
    if (!isTurso) {
      await dbExec('PRAGMA journal_mode = WAL;');
    }
    await dbExec(SCHEMA_SQL);

    // Safe runtime migrations for pre-existing DBs
    try {
      const prodCols = (await dbAll('PRAGMA table_info(products)')).map((c) => c.name);
      if (!prodCols.includes('variants_json')) {
        await dbExec("ALTER TABLE products ADD COLUMN variants_json TEXT DEFAULT '[]';");
      }
      if (!prodCols.includes('subcategory_slug')) {
        await dbExec("ALTER TABLE products ADD COLUMN subcategory_slug TEXT DEFAULT '';");
      }
      await dbExec('CREATE INDEX IF NOT EXISTS idx_products_subcat ON products(category_slug, subcategory_slug, is_active);');
      const ordCols = (await dbAll('PRAGMA table_info(orders)')).map((c) => c.name);
      if (!ordCols.includes('fulfillment_type')) {
        await dbExec("ALTER TABLE orders ADD COLUMN fulfillment_type TEXT DEFAULT 'delivery';");
      }
      if (!ordCols.includes('payment_ref')) {
        await dbExec("ALTER TABLE orders ADD COLUMN payment_ref TEXT DEFAULT '';");
      }
      const userCols = (await dbAll('PRAGMA table_info(users)')).map((c) => c.name);
      if (!userCols.includes('cart_json')) {
        await dbExec("ALTER TABLE users ADD COLUMN cart_json TEXT DEFAULT '[]';");
      }
      if (!userCols.includes('wishlist_json')) {
        await dbExec("ALTER TABLE users ADD COLUMN wishlist_json TEXT DEFAULT '[]';");
      }
    } catch (_) {}
  })();
  return initPromise;
}

async function getSetting(key, fallback = '') {
  const row = await dbGet('SELECT value FROM settings WHERE key = ?', key);
  return row ? row.value : fallback;
}

async function setSetting(key, value) {
  await dbRun(
    `INSERT INTO settings (key, value) VALUES (?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
    key,
    String(value)
  );
}

async function setSettingsBulk(entries) {
  const list = entries.filter(([k]) => k);
  if (list.length === 0) return;
  const placeholders = list.map(() => '(?, ?)').join(', ');
  const args = [];
  for (const [k, v] of list) {
    args.push(String(k), String(v));
  }
  await dbRun(
    `INSERT INTO settings (key, value) VALUES ${placeholders}
     ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
    ...args
  );
}

async function getAllSettings() {
  const rows = await dbAll('SELECT key, value FROM settings');
  const obj = {};
  for (const r of rows) obj[r.key] = r.value;
  return obj;
}

module.exports = {
  client,
  isTurso,
  initDatabase,
  dbGet,
  dbAll,
  dbRun,
  dbExec,
  dbBatch,
  withTransaction,
  getSetting,
  setSetting,
  setSettingsBulk,
  getAllSettings,
};
