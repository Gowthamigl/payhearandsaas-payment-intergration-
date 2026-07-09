// =============================================================
//  SITE ROUTES — WIMT campus pages
// =============================================================
const router = require("express").Router();
const site = require("../controllers/site.controller");

router.get("/", site.home);
router.get("/about", site.about);
router.get("/programs", site.programs);
router.get("/contact", site.contact);
router.post("/contact", site.contactSubmit);

router.get("/privacy", site.staticPage("Privacy Policy"));
router.get("/refund", site.staticPage("Refund & Returns Policy"));
router.get("/terms", site.staticPage("Terms & Conditions"));

module.exports = router;
