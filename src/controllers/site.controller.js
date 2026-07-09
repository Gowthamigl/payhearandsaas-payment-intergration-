// =============================================================
//  SITE CONTROLLER — WIMT campus pages
// =============================================================
exports.home = (req, res) => res.render("site/home", { title: "Home", pageClass: "page-home" });
exports.about = (req, res) => res.render("site/about", { title: "About Us", pageClass: "page-inner" });
exports.programs = (req, res) => res.render("site/programs", { title: "Our Programs", pageClass: "page-inner" });

exports.contact = (req, res) =>
  res.render("site/contact", { title: "Contact", pageClass: "page-inner", sent: false });

exports.contactSubmit = (req, res) => {
  const { name, email, phone, program, message } = req.body;
  // TODO: connect email service / database here
  console.log("📩 New enquiry:", { name, email, phone, program, message });
  res.render("site/contact", { title: "Contact", pageClass: "page-inner", sent: true });
};

exports.staticPage = (heading) => (req, res) =>
  res.render("site/static-page", { title: heading, heading, pageClass: "page-inner" });

exports.notFound = (req, res) =>
  res.status(404).render("site/404", { title: "Not Found", pageClass: "page-inner" });
