// =============================================================
//  ADMIN AUTH — in-memory session tokens
// =============================================================
const crypto = require("crypto");
const { config } = require("../config");

const adminSessions = new Set();

function generateToken() {
  return crypto.randomBytes(32).toString("hex");
}

function createSession() {
  const token = generateToken();
  adminSessions.add(token);
  setTimeout(() => adminSessions.delete(token), config.admin.sessionTtlMs);
  return token;
}

function destroySession(token) {
  adminSessions.delete(token);
}

function checkPassword(password) {
  const ih = crypto.createHash("sha256").update(String(password)).digest("hex");
  const ch = crypto.createHash("sha256").update(config.admin.password).digest("hex");
  try {
    return crypto.timingSafeEqual(Buffer.from(ih), Buffer.from(ch));
  } catch {
    return false;
  }
}

function requireAdmin(req, res, next) {
  // Header only — never accept token via query string (avoids logs/history leak)
  const token = req.headers["x-admin-token"];
  if (!token || !adminSessions.has(token)) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  next();
}

module.exports = { createSession, destroySession, checkPassword, requireAdmin };
