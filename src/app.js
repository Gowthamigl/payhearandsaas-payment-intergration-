// =============================================================
//  EXPRESS APP — middleware, view engine, routes
// =============================================================
const express = require("express");
const path = require("path");
const helmet = require("helmet");
const expressLayouts = require("express-ejs-layouts");

const { config } = require("./config");
const siteContent = require("./data/content");
const plansService = require("./services/plans.service");
const routes = require("./routes");
const site = require("./controllers/site.controller");

const app = express();

// Security headers + CSP
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        // 'unsafe-inline' needed for inline <script> blocks & onclick handlers
        // (removing it requires a nonce refactor — see README security notes)
        scriptSrc: ["'self'", "'unsafe-inline'"],
        // helmet defaults script-src-attr to 'none' which blocks inline onclick=
        // handlers (login button, etc). Allow them since the UI relies on them.
        scriptSrcAttr: ["'unsafe-inline'"],
        styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
        fontSrc: ["'self'", "https://fonts.gstatic.com"],
        imgSrc: ["'self'", "data:"],
        connectSrc: ["'self'"],
        // PayHere checkout redirect posts the form to these domains
        formAction: ["'self'", "https://sandbox.payhere.lk", "https://www.payhere.lk"],
        frameAncestors: ["'self'"],
        objectSrc: ["'none'"],
        baseUri: ["'self'"],
      },
    },
  })
);
app.set("trust proxy", 1);

// View engine
app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "..", "views"));
app.use(expressLayouts);
app.set("layout", "layout");

// Body parsers
app.use(express.urlencoded({ extended: true }));
app.use(express.json({ limit: "256kb" })); // tracking/header/footer code can be a few KB

// Static assets
app.use(express.static(path.join(__dirname, "..", "public")));

// Shared template locals
app.use((req, res, next) => {
  res.locals.site = siteContent;
  res.locals.brand = config.brandName;
  res.locals.plans = plansService.getMap();
  res.locals.year = new Date().getFullYear();
  res.locals.path = req.path;
  next();
});

// All routes
app.use("/", routes);

// 404 (HTML for pages, JSON for api-ish paths)
app.use((req, res) => {
  if (req.path.startsWith("/pay/") || req.path.startsWith("/admin/") || req.path === "/health") {
    return res.status(404).json({ error: "Not found" });
  }
  site.notFound(req, res);
});

// Global error handler — prevents a single bad request from crashing the app
app.use((err, req, res, next) => {
  console.error("💥 Unhandled error:", err.stack || err.message || err);
  if (res.headersSent) return next(err);
  const isApi = req.path.startsWith("/pay/") || req.path.startsWith("/admin/") || req.path === "/health";
  if (isApi) return res.status(500).json({ error: "Internal server error" });
  res.status(500).render("site/404", { title: "Error", pageClass: "page-inner" });
});

module.exports = app;
