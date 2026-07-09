// =============================================================
//  ADMIN CONTROLLER — dashboard + payments API
// =============================================================
const { config } = require("../config");
const store = require("../services/storage.service");
const plans = require("../services/plans.service");
const auth = require("../middleware/auth");

// ── GET /admin  — dashboard page ──
exports.dashboard = (req, res) =>
  res.render("admin/dashboard", { title: "Admin Dashboard", layout: false });

// ── POST /admin/login ──
exports.login = (req, res) => {
  const { password } = req.body;
  if (!password) return res.status(400).json({ error: "Password required" });
  if (!auth.checkPassword(password)) return res.status(401).json({ error: "Invalid password" });
  const token = auth.createSession();
  console.log(`🔐 Admin login | ${new Date().toISOString()}`);
  res.json({ token });
};

// ── POST /admin/logout ──
exports.logout = (req, res) => {
  auth.destroySession(req.headers["x-admin-token"]);
  res.json({ ok: true });
};

// ── GET /admin/payments  — list + filter + search + paginate + stats ──
exports.payments = (req, res) => {
  let list = store.getAllPayments();
  const { status, search, page = 1, limit = 50 } = req.query;

  if (status && status !== "ALL") list = list.filter((p) => p.status === status);
  if (search) {
    const s = search.toLowerCase();
    list = list.filter((p) =>
      ["email", "first_name", "last_name", "order_id", "payment_id", "plan_name"].some((k) =>
        (p[k] || "").toLowerCase().includes(s)
      )
    );
  }
  list.sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0));

  const total = list.length;
  const pageNum = parseInt(page);
  const pageSize = parseInt(limit);
  const records = list.slice((pageNum - 1) * pageSize, pageNum * pageSize);

  const all = store.getAllPayments();
  const stats = {
    total: all.length,
    paid: all.filter((p) => p.status === "PAID").length,
    pending: all.filter((p) => p.status === "PENDING").length,
    failed: all.filter((p) => ["FAILED", "CANCELLED", "CHARGEBACKED"].includes(p.status)).length,
    initiated: all.filter((p) => p.status === "INITIATED").length,
    total_amount: all
      .filter((p) => p.status === "PAID")
      .reduce((s, p) => s + parseFloat(p.amount || 0), 0)
      .toFixed(2),
  };

  res.json({ records, total, page: pageNum, pages: Math.ceil(total / pageSize), stats });
};

// ── GET /admin/payments/:orderId  — single record ──
exports.paymentDetail = (req, res) => {
  const record = store.getAllPayments().find((p) => p.order_id === req.params.orderId);
  if (!record) return res.status(404).json({ error: "Not found" });
  res.json(record);
};

// ── GET /admin/export  — CSV download ──
exports.exportCsv = (req, res) => {
  const list = store
    .getAllPayments()
    .sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0));
  const cols = [
    "order_id", "payment_id", "plan_name", "status", "amount", "currency",
    "method", "first_name", "last_name", "email", "phone", "mode",
    "created_at", "notify_received_at", "pabbly_sent",
  ];
  // Prevent CSV formula injection: prefix cells starting with = + - @ (tab/CR too)
  const safeCell = (val) => {
    let s = String(val == null ? "" : val);
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return `"${s.replace(/"/g, '""')}"`;
  };
  const csv = [
    cols.join(","),
    ...list.map((p) => cols.map((c) => safeCell(p[c])).join(",")),
  ].join("\n");
  res.setHeader("Content-Type", "text/csv");
  res.setHeader("Content-Disposition", `attachment; filename="payments_${Date.now()}.csv"`);
  res.send(csv);
};

// =============================================================
//  PLANS MANAGEMENT — dynamic CRUD (used by dashboard "Plans" tab)
// =============================================================

// ── GET /admin/plans  — list all plans ──
exports.listPlans = (req, res) => {
  res.json({ plans: plans.getAll(), baseUrl: config.baseUrl });
};

// ── POST /admin/plans  — create ──
exports.createPlan = (req, res) => {
  const { plan, error } = plans.create(req.body || {});
  if (error) return res.status(400).json({ error });
  console.log(`➕ Plan created | ${plan.slug}`);
  res.json({ plan });
};

// ── PUT /admin/plans/:slug  — update ──
exports.updatePlan = (req, res) => {
  const { plan, error } = plans.update(req.params.slug, req.body || {});
  if (error) return res.status(error === "Plan not found" ? 404 : 400).json({ error });
  console.log(`✏️  Plan updated | ${plan.slug}`);
  res.json({ plan });
};

// ── DELETE /admin/plans/:slug  — delete ──
exports.deletePlan = (req, res) => {
  const { plan, error } = plans.remove(req.params.slug);
  if (error) return res.status(404).json({ error });
  console.log(`🗑️  Plan deleted | ${plan.slug}`);
  res.json({ ok: true });
};

// ── GET /health ──
exports.health = (req, res) =>
  res.json({
    status: "ok",
    mode: config.payhere.sandbox ? "SANDBOX" : "LIVE",
    uptime: Math.floor(process.uptime()),
    total_payments: store.getAllPayments().length,
  });
