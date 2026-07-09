// =============================================================
//  PAYHERE SERVICE — hashing, signature verify, validation
// =============================================================
const crypto = require("crypto");
const { config } = require("../config");

function md5Upper(str) {
  return crypto.createHash("md5").update(str).digest("hex").toUpperCase();
}

// Hash sent to PayHere when starting checkout
function generateHash(orderId, amount, currency) {
  const hSecret = md5Upper(config.payhere.merchantSecret);
  const amt = parseFloat(amount).toFixed(2);
  return md5Upper(
    `${config.payhere.merchantId}${orderId}${amt}${currency}${hSecret}`
  );
}

// Verify the signature PayHere sends back to /notify
function verifySignature(d) {
  const {
    merchant_id, order_id, payhere_amount,
    payhere_currency, status_code, md5sig,
  } = d;
  if (!merchant_id || !order_id || !payhere_amount || !payhere_currency || !status_code || !md5sig) {
    return false;
  }
  const hSecret = md5Upper(config.payhere.merchantSecret);
  const localSig = md5Upper(
    `${merchant_id}${order_id}${payhere_amount}${payhere_currency}${status_code}${hSecret}`
  );
  try {
    return crypto.timingSafeEqual(
      Buffer.from(localSig),
      Buffer.from(md5sig.toUpperCase())
    );
  } catch {
    return false;
  }
}

function validateInput({ first_name, last_name, email, phone, amount, currency }) {
  if (!first_name || !last_name || !email || !phone) return "All fields are required";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return "Invalid email";
  // Accept SL format: 9 digits (771234567), 10 digits (0771234567),
  // E.164 (+94771234567 = 12 chars), or 94XXXXXXXXX (11 digits)
  const phoneDigits = phone.replace(/[\s\-+()]/g, "");
  if (!/^(0?\d{9}|94\d{9}|\+94\d{9})$/.test(phoneDigits) && !/^\d{7,15}$/.test(phoneDigits)) {
    return "Invalid phone number (e.g. 771234567 or +94771234567)";
  }
  if (!amount || isNaN(parseFloat(amount)) || parseFloat(amount) < 1) return "Minimum amount is LKR 1";
  if (!config.supportedCurrencies.includes(currency)) return "Unsupported currency";
  return null;
}

const STATUS_MAP = {
  "2": "PAID",
  "0": "PENDING",
  "-1": "CANCELLED",
  "-2": "FAILED",
  "-3": "CHARGEBACKED",
};

module.exports = { generateHash, verifySignature, validateInput, STATUS_MAP };
