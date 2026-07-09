// =============================================================
//  RATE LIMITERS
// =============================================================
const rateLimit = require("express-rate-limit");

const checkoutLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 20,
  message: { error: "Too many requests. Try again later." },
  standardHeaders: true,
  legacyHeaders: false,
});

const adminLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  message: { error: "Too many login attempts." },
  standardHeaders: true,
  legacyHeaders: false,
});

module.exports = { checkoutLimiter, adminLimiter };
