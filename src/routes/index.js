// =============================================================
//  ROUTES INDEX — mount everything
// =============================================================
const router = require("express").Router();
const admin = require("../controllers/admin.controller");

router.use("/", require("./site.routes"));
router.use("/pay", require("./payment.routes"));
router.use("/admin", require("./admin.routes"));

router.get("/health", admin.health);

module.exports = router;
