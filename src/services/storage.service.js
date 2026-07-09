// =============================================================
//  STORAGE SERVICE — JSON file based (payments + orders)
//  In-memory source-of-truth + atomic disk writes.
//  Note: single-instance only (no PM2 cluster) — see README.
// =============================================================
const fs = require("fs");
const path = require("path");

const DATA_DIR = path.join(__dirname, "..", "..", "data");
const PAYMENTS_FILE = path.join(DATA_DIR, "payments.json");
const ORDERS_FILE = path.join(DATA_DIR, "orders.json");

if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

function loadJSON(file) {
  try {
    if (!fs.existsSync(file)) return [];
    return JSON.parse(fs.readFileSync(file, "utf8")) || [];
  } catch (e) {
    console.error("❌ JSON read:", e.message);
    return [];
  }
}

// Load once into memory — avoids read-modify-write race on every save
const cache = {
  payments: loadJSON(PAYMENTS_FILE),
  orders: loadJSON(ORDERS_FILE),
};

// Atomic write (tmp + rename). Synchronous => no interleaving within process.
function persist(file, data) {
  try {
    const tmp = file + ".tmp";
    fs.writeFileSync(tmp, JSON.stringify(data, null, 2), "utf8");
    fs.renameSync(tmp, file);
  } catch (e) {
    console.error("❌ JSON write:", e.message);
  }
}

function savePayment(record) {
  const idx = cache.payments.findIndex((p) => p.order_id === record.order_id);
  if (idx >= 0) {
    cache.payments[idx] = { ...cache.payments[idx], ...record, updated_at: new Date().toISOString() };
  } else {
    cache.payments.push({ ...record, created_at: new Date().toISOString() });
  }
  persist(PAYMENTS_FILE, cache.payments);
}

function saveOrder(orderId, data) {
  const idx = cache.orders.findIndex((o) => o.order_id === orderId);
  if (idx >= 0) {
    cache.orders[idx] = { ...cache.orders[idx], ...data };
  } else {
    cache.orders.push({ order_id: orderId, ...data, created_at: new Date().toISOString() });
  }
  if (cache.orders.length > 500) cache.orders.splice(0, cache.orders.length - 500); // keep last 500
  persist(ORDERS_FILE, cache.orders);
}

function getOrder(orderId) {
  return cache.orders.find((o) => o.order_id === orderId) || null;
}

function getAllPayments() {
  return cache.payments.slice(); // return a copy
}

module.exports = {
  PAYMENTS_FILE,
  ORDERS_FILE,
  savePayment,
  saveOrder,
  getOrder,
  getAllPayments,
};
