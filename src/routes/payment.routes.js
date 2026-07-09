// =============================================================
//  PAYMENT ROUTES — mounted at /pay
// =============================================================
const router = require("express").Router();
const pay = require("../controllers/payment.controller");
const { checkoutLimiter } = require("../middleware/rateLimiters");

// PayHere server-to-server callback (must be before /:slug)
router.post("/notify", pay.notify);

// Build checkout params
router.post("/checkout-data", checkoutLimiter, pay.checkoutData);

// Result pages
router.get("/success", pay.success);
router.get("/cancel", pay.cancel);

// Custom-amount checkout
router.get("/", pay.checkoutPage);

// Fixed plan pages: /pay/plan-basic, /pay/plan-pro, ...
router.get("/:slug", pay.planPage);

module.exports = router;
