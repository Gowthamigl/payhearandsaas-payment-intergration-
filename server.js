// =============================================================
//  WIMT CAMPUS — ENTRY POINT
//  Run:  npm install   then   npm start
// =============================================================
const { config, validate } = require("./src/config");
const app = require("./src/app");

validate(); // exit if critical env vars missing

app.listen(config.port, () => {
  console.log("─────────────────────────────────────────────");
  console.log(`🚀 Server       → ${config.baseUrl}`);
  console.log(`🌐 Payment mode → ${config.payhere.sandbox ? "⚠️  SANDBOX" : "✅ LIVE"}`);
  console.log(`🏫 Website      → ${config.baseUrl}/`);
  console.log(`💳 Payments     → ${config.baseUrl}/pay`);
  console.log(`🔐 Admin panel  → ${config.baseUrl}/admin`);
  console.log(`💡 Plans        → ${Object.keys(config.plans).map((s) => `/pay/${s}`).join(", ")}`);
  console.log("─────────────────────────────────────────────");
});

// Crash guards — log instead of dying silently. A process manager (PM2 /
// Hostinger Node app) should auto-restart on a fatal exit. See README.
process.on("unhandledRejection", (reason) => {
  console.error("💥 Unhandled promise rejection:", reason);
});
process.on("uncaughtException", (err) => {
  console.error("💥 Uncaught exception:", err.stack || err.message || err);
  process.exit(1); // let the process manager restart cleanly
});
