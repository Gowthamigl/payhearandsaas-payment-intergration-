// =============================================================
//  PLANS SERVICE — JSON file based (dynamic plans + thank-you)
//  Same pattern as storage.service: in-memory cache + atomic disk write.
//  First run la config.plans la irundhu auto-seed aagum.
// =============================================================
const fs = require("fs");
const path = require("path");
const { config } = require("../config");

const DATA_DIR = path.join(__dirname, "..", "..", "data");
const PLANS_FILE = path.join(DATA_DIR, "plans.json");

if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

// Default thank-you copy (plan la custom illana idhu kaattum)
const DEFAULT_TY_TITLE = "Payment Successful!";
const DEFAULT_TY_MESSAGE =
  "Thank you for your payment. Your transaction was completed successfully.";
const DEFAULT_WA_LABEL = "Join WhatsApp Group";

function loadJSON(file) {
  try {
    if (!fs.existsSync(file)) return null;
    const raw = fs.readFileSync(file, "utf8").trim();
    if (!raw) return null;
    return JSON.parse(raw);
  } catch (e) {
    console.error("❌ plans.json read:", e.message);
    return null;
  }
}

function persist() {
  try {
    const tmp = PLANS_FILE + ".tmp";
    fs.writeFileSync(tmp, JSON.stringify(cache, null, 2), "utf8");
    fs.renameSync(tmp, PLANS_FILE);
  } catch (e) {
    console.error("❌ plans.json write:", e.message);
  }
}

// Normalise one plan record into the full schema (fills thank-you fields)
function normalise(p) {
  return {
    slug: String(p.slug || "").trim(),
    amount: parseFloat(p.amount || 0).toFixed(2),
    currency: (p.currency || "LKR").trim().toUpperCase(),
    label: String(p.label || "").trim(),
    icon: (p.icon || "💳").trim(),
    // ── thank-you settings (per plan) ──
    ty_title: (p.ty_title || "").trim(),
    ty_message: (p.ty_message || "").trim(),
    wa_url: (p.wa_url || "").trim(),
    wa_label: (p.wa_label || "").trim(),
    // ── Meta Ads / tracking code (per thank-you page) ──
    header_code: p.header_code || "",
    footer_code: p.footer_code || "",
    created_at: p.created_at || new Date().toISOString(),
    updated_at: p.updated_at || new Date().toISOString(),
  };
}

// Seed from config.plans (hardcoded) -> array of full records
function seedFromConfig() {
  return Object.entries(config.plans || {}).map(([slug, p]) =>
    normalise({ slug, ...p })
  );
}

// Load cache: existing file wins, illana seed pannு file create pannu
let cache = loadJSON(PLANS_FILE);
if (!Array.isArray(cache)) {
  cache = seedFromConfig();
  persist();
  console.log(`🌱 plans.json seeded with ${cache.length} plans`);
} else {
  // Make sure older files get any new fields
  cache = cache.map(normalise);
}

// ── validation ──
const SLUG_RE = /^[a-z0-9-]+$/;
function validate(data, { isNew }) {
  const slug = String(data.slug || "").trim();
  if (!slug) return "Slug required";
  if (!SLUG_RE.test(slug)) return "Slug: only lowercase letters, numbers, hyphen";
  if (isNew && getRaw(slug)) return "Slug already exists";
  if (!data.label || !String(data.label).trim()) return "Label required";
  const amt = parseFloat(data.amount);
  if (isNaN(amt) || amt < 1) return "Amount must be at least 1";
  const cur = (data.currency || "LKR").toUpperCase();
  if (!config.supportedCurrencies.includes(cur)) return "Unsupported currency";
  if (data.wa_url && !/^https?:\/\//i.test(String(data.wa_url).trim()))
    return "WhatsApp URL must start with http(s)://";
  return null;
}

// ── read helpers ──
function getRaw(slug) {
  return cache.find((p) => p.slug === slug) || null;
}

function getAll() {
  return cache.slice().sort((a, b) => a.label.localeCompare(b.label));
}

// Object keyed by slug — for res.locals.plans backward-compat
function getMap() {
  const map = {};
  for (const p of cache) map[p.slug] = p;
  return map;
}

// A plan + its resolved thank-you view data (defaults applied)
function get(slug) {
  const p = getRaw(slug);
  if (!p) return null;
  return p;
}

function thankYouFor(slug) {
  const p = getRaw(slug);
  if (!p) return null;
  return {
    title: p.ty_title || DEFAULT_TY_TITLE,
    message: p.ty_message || DEFAULT_TY_MESSAGE,
    wa_url: p.wa_url || "",
    wa_label: p.wa_label || DEFAULT_WA_LABEL,
    header_code: p.header_code || "",
    footer_code: p.footer_code || "",
    plan_label: p.label,
  };
}

// ── write helpers ──
function create(data) {
  const err = validate(data, { isNew: true });
  if (err) return { error: err };
  const rec = normalise(data);
  cache.push(rec);
  persist();
  return { plan: rec };
}

function update(slug, data) {
  const existing = getRaw(slug);
  if (!existing) return { error: "Plan not found" };
  // slug change-ஐ allow panren but uniqueness check pannanum
  const newSlug = String(data.slug || slug).trim();
  if (newSlug !== slug && getRaw(newSlug)) return { error: "Slug already exists" };
  const err = validate({ ...data, slug: newSlug }, { isNew: false });
  if (err) return { error: err };
  const rec = normalise({
    ...existing,
    ...data,
    slug: newSlug,
    created_at: existing.created_at,
    updated_at: new Date().toISOString(),
  });
  const idx = cache.findIndex((p) => p.slug === slug);
  cache[idx] = rec;
  persist();
  return { plan: rec };
}

function remove(slug) {
  const idx = cache.findIndex((p) => p.slug === slug);
  if (idx < 0) return { error: "Plan not found" };
  const [removed] = cache.splice(idx, 1);
  persist();
  return { plan: removed };
}

module.exports = {
  PLANS_FILE,
  getAll,
  getMap,
  get,
  thankYouFor,
  create,
  update,
  remove,
  DEFAULT_TY_TITLE,
  DEFAULT_TY_MESSAGE,
  DEFAULT_WA_LABEL,
};
