// =============================================================
//  PAYMENT CONTROLLER — PayHere checkout + notify callback
// =============================================================
const crypto = require("crypto");
const { config } = require("../config");
const payhere = require("../services/payhere.service");
const crm = require("../services/crm.service");
const store = require("../services/storage.service");
const plans = require("../services/plans.service");

// Permissive CSP for thank-you pages so Meta Pixel / GTM / other tracking
// scripts pasted by admin can load (default helmet CSP blocks them).
function relaxCspForTracking(res) {
  res.setHeader(
    "Content-Security-Policy",
    [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline' https:",
      "script-src-attr 'unsafe-inline'",
      "script-src-elem 'self' 'unsafe-inline' https:",
      "style-src 'self' 'unsafe-inline' https:",
      "img-src 'self' data: https:",
      "font-src 'self' https: data:",
      "connect-src 'self' https:",
      "frame-src 'self' https:",
      "object-src 'none'",
      "base-uri 'self'",
    ].join("; ")
  );
}

// ── GET /pay  — custom amount checkout page ──
exports.checkoutPage = (req, res) => {
  res.render("pay/checkout", {
    title: "Make a Payment",
    plan: null, // null = custom editable amount
    layout: false,
  });
};

// ── GET /pay/:slug  — fixed plan checkout page ──
exports.planPage = (req, res, next) => {
  const slug = req.params.slug;
  const plan = plans.get(slug);
  if (!plan) return next(); // unknown plan -> 404
  res.render("pay/checkout", {
    title: `Pay ${plan.label}`,
    plan: { slug, ...plan },
    layout: false,
  });
};

// ── POST /pay/checkout-data  — build PayHere params ──
exports.checkoutData = (req, res) => {
  let { amount, currency, first_name, last_name, email, phone, plan_name, slug } = req.body;

  // Fixed plan: amount / currency / label-ஐ server-side store la irundhu edukurom
  // (client-side maathuna kooda secure-ah irukum).
  let returnSuffix = "";
  if (slug) {
    const plan = plans.get(String(slug).trim());
    if (!plan) return res.status(400).json({ error: "Unknown plan" });
    amount = plan.amount;
    currency = plan.currency;
    plan_name = plan.label;
    returnSuffix = "?plan=" + encodeURIComponent(plan.slug);
  }

  const err = payhere.validateInput({ first_name, last_name, email, phone, amount, currency });
  if (err) return res.status(400).json({ error: err });

  const orderId = "ORD_" + Date.now() + "_" + crypto.randomBytes(3).toString("hex").toUpperCase();
  const amt = parseFloat(amount).toFixed(2);
  const hash = payhere.generateHash(orderId, amt, currency);
  const itemName = (plan_name || "Payment").substring(0, 100);

  const orderData = {
    first_name: first_name.trim(),
    last_name: last_name.trim(),
    email: email.trim().toLowerCase(),
    phone: phone.trim(),
    amount: amt,
    currency,
    plan_name: itemName,
    plan_slug: slug ? String(slug).trim() : "",
    status: "INITIATED",
  };

  store.saveOrder(orderId, orderData);
  store.savePayment({
    order_id: orderId,
    ...orderData,
    payment_id: "",
    method: "",
    status: "INITIATED",
    status_code: "",
    crm_sent: false,
  });

  console.log(
    `📦 Checkout | ${orderId} | LKR ${amt} | ${itemName} | ${config.payhere.sandbox ? "SANDBOX" : "LIVE"}`
  );

  res.json({
    merchant_id: config.payhere.merchantId,
    order_id: orderId,
    amount: amt,
    currency,
    hash,
    items: itemName,
    notify_url: `${config.baseUrl}/pay/notify`,
    return_url: `${config.baseUrl}/pay/success${returnSuffix}`,
    cancel_url: `${config.baseUrl}/pay/cancel`,
    first_name: first_name.trim(),
    last_name: last_name.trim(),
    email: email.trim().toLowerCase(),
    phone: phone.trim(),
    payhere_checkout_url: config.payhere.checkoutUrl,
  });
};

// ── POST /pay/notify  — PayHere server-to-server callback ──
exports.notify = async (req, res) => {
  const data = req.body;
  const clientIP = (req.headers["x-forwarded-for"] || req.socket.remoteAddress || "")
    .split(",")[0]
    .trim();

  // IP check — WARN only, do not drop. Signature verification (below) is the
  // real security gate. PayHere can add/rotate notify IPs; silently dropping a
  // legit callback would lose the payment record. So we log mismatches instead.
  if (config.payhere.allowedIps.length > 0 && !config.payhere.allowedIps.includes(clientIP)) {
    console.warn(`⚠️  /notify from unlisted IP: ${clientIP} (continuing — signature will be verified)`);
  }

  // Signature check — this is what actually authenticates the callback
  if (!payhere.verifySignature(data)) {
    console.error("🚨 Signature mismatch | Order:", data.order_id);
    return res.status(400).send("Invalid signature");
  }

  const statusCode = String(data.status_code);
  const paymentStatus = payhere.STATUS_MAP[statusCode] || "UNKNOWN";
  const stored = store.getOrder(data.order_id) || {};

  const record = {
    order_id: data.order_id || "",
    payment_id: data.payment_id || "",
    status: paymentStatus,
    status_code: statusCode,
    plan_name: stored.plan_name || "",
    amount: data.payhere_amount || stored.amount || "",
    currency: data.payhere_currency || stored.currency || "",
    method: data.method || "",
    status_message: data.status_message || "",
    first_name: data.first_name || stored.first_name || "",
    last_name: data.last_name || stored.last_name || "",
    email: data.email || stored.email || "",
    phone: data.phone_no || stored.phone || "",
    custom_1: data.custom_1 || "",
    custom_2: data.custom_2 || "",
    mode: config.payhere.sandbox ? "SANDBOX" : "LIVE",
    notify_received_at: new Date().toISOString(),
  };

  // Amount tampering guard: warn if the paid amount differs from what we stored
  if (stored.amount && data.payhere_amount &&
      parseFloat(stored.amount).toFixed(2) !== parseFloat(data.payhere_amount).toFixed(2)) {
    console.warn(`⚠️  Amount mismatch | ${record.order_id} | expected ${stored.amount} got ${data.payhere_amount}`);
  }

  store.savePayment(record);
  console.log(`💳 ${record.status} | ${record.order_id} | LKR ${record.amount} | ${record.email}`);

  // Respond to PayHere IMMEDIATELY so it doesn't time out / retry, then
  // forward to Pabbly in the background (with its own retries).
  res.status(200).send("OK");

  crm
    .sendToCRM({ ...record, is_paid: statusCode === "2" })
    .then((ok) => store.savePayment({ ...record, crm_sent: ok }))
    .catch((err) => console.error("❌ CRM background error:", err.message));
};

// ── Success / Cancel ──
exports.success = (req, res) => {
  relaxCspForTracking(res); // allow Meta Pixel / tracking on this page

  const slug = (req.query.plan || "").trim();
  const ty = slug ? plans.thankYouFor(slug) : null;

  res.render("pay/success", {
    title: ty ? ty.title : "Payment Successful",
    layout: false,
    ty: ty || {
      title: plans.DEFAULT_TY_TITLE,
      message: plans.DEFAULT_TY_MESSAGE,
      wa_url: "",
      wa_label: plans.DEFAULT_WA_LABEL,
      header_code: "",
      footer_code: "",
      plan_label: "",
    },
  });
};
exports.cancel = (req, res) => res.render("pay/cancel", { title: "Payment Cancelled", layout: false });
