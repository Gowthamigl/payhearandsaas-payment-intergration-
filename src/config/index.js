// =============================================================
//  CENTRAL CONFIG
//  Ella environment settings-um, payment plans-um inga.
// =============================================================
require("dotenv").config();

const config = {
  env: process.env.NODE_ENV || "development",
  port: process.env.PORT || 3000,
  baseUrl: process.env.BASE_URL || "http://localhost:3000",
  brandName: process.env.BRAND_NAME || "WIMT Campus",

  payhere: {
    merchantId: process.env.MERCHANT_ID,
    merchantSecret: process.env.MERCHANT_SECRET,
    sandbox: process.env.SANDBOX === "true",
    checkoutUrl:
      process.env.SANDBOX === "true"
        ? "https://sandbox.payhere.lk/pay/checkout"
        : "https://www.payhere.lk/pay/checkout",
    // PayHere notify-server IPs (live + sandbox)
    allowedIps: [
      "175.157.236.218",
      "104.21.51.218",
      "172.67.154.222",
      "46.101.130.222", // sandbox
    ],
  },

  crm: {
    // LeadsFactory CRM API 1.0
    // Full endpoint: https://admin.leadsfactoryindia.io/api/automations/<ID>/execute
    automationEndpoint: process.env.CRM_AUTOMATION_ENDPOINT,
    apiToken: process.env.CRM_API_TOKEN,
  },

  admin: {
    password: process.env.ADMIN_PASSWORD,
    sessionTtlMs: 8 * 60 * 60 * 1000, // 8 hours
  },

  // ───────────────────────────────────────────────
  // PAYMENT PLANS — amount / label inga mattum maathunga
  // ───────────────────────────────────────────────
  plans: {
    "plan-basic": { amount: "50.00", currency: "LKR", label: "Basic Plan", icon: "🌱" },
    "plan-starter": { amount: "100.00", currency: "LKR", label: "Starter Plan", icon: "🚀" },
    "plan-pro": { amount: "250.00", currency: "LKR", label: "Pro Plan", icon: "⭐" },
    "plan-premium": { amount: "500.00", currency: "LKR", label: "Premium Plan", icon: "👑" },
    "leads-factory-digital-growth-kit": { amount: "29999.00", currency: "LKR", label: "Leads Factory Digital Growth Kit", icon: "👑" },
    "wb-srilanka-tamil": { amount: "299.00", currency: "LKR", label: "WB Srilanka Tamil", icon: "👑" },
    "leads-factory-digital-growth-kit-booking": { amount: "1999.00", currency: "LKR", label: "Leads Factory Digital Growth Kit Booking", icon: "👑" },
    "leads-factory-digital-growth-kit-emi-first": { amount: "14999.00", currency: "LKR", label: "Leads Factory Digital Growth Kit EMI - Part 1", icon: "👑" },
    "leads-factory-digital-growth-kit-emi-second": { amount: "15000.00", currency: "LKR", label: "Leads Factory Digital Growth Kit EMI - Part 2", icon: "👑" },
    "test": { amount: "35.00", currency: "LKR", label: "test", icon: "👑" },
  },

  supportedCurrencies: ["LKR", "USD", "GBP", "EUR", "AUD"],
};

// Fail fast if critical PayHere vars missing
function validate() {
  const missing = [];
  if (!config.payhere.merchantId) missing.push("MERCHANT_ID");
  if (!config.payhere.merchantSecret) missing.push("MERCHANT_SECRET");
  if (!config.crm.automationEndpoint) missing.push("CRM_AUTOMATION_ENDPOINT");
  if (!config.crm.apiToken) missing.push("CRM_API_TOKEN");
  if (!config.admin.password) missing.push("ADMIN_PASSWORD");
  if (missing.length) {
    console.error("❌ Missing env vars:", missing.join(", "));
    process.exit(1);
  }
}

module.exports = { config, validate };
