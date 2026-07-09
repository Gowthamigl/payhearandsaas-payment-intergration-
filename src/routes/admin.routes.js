// =============================================================
//  ADMIN ROUTES — mounted at /admin
// =============================================================
const router = require("express").Router();
const admin = require("../controllers/admin.controller");
const { adminLimiter } = require("../middleware/rateLimiters");
const { requireAdmin } = require("../middleware/auth");

router.get("/", admin.dashboard);
router.post("/login", adminLimiter, admin.login);
router.post("/logout", requireAdmin, admin.logout);
router.get("/payments", requireAdmin, admin.payments);
router.get("/payments/:orderId", requireAdmin, admin.paymentDetail);
router.get("/export", requireAdmin, admin.exportCsv);

// Plans management (dynamic create / edit / delete)
router.get("/plans", requireAdmin, admin.listPlans);
router.post("/plans", requireAdmin, admin.createPlan);
router.put("/plans/:slug", requireAdmin, admin.updatePlan);
router.delete("/plans/:slug", requireAdmin, admin.deletePlan);

module.exports = router;
