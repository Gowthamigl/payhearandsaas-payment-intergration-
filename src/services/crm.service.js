// =============================================================
//  CRM SERVICE — LeadsFactory CRM API 1.0
//  Payment data-ஐ directly CRM automation endpoint-க்கு send பண்றோம்.
//  (Pabbly webhook remove பண்ணிட்டோம்)
// =============================================================
const axios = require("axios");
const { config } = require("../config");

/**
 * Map PayHere payment record → CRM API 1.0 parameters.
 *
 * Required  : api_token, contact_name, contact_email | contact_phone
 * Optional  : any custom field key supported by the CRM automation
 */
function buildCRMPayload(record) {
  const fullName = `${record.first_name || ""} ${record.last_name || ""}`.trim();

  return {
    // ── Required ────────────────────────────────────────────
    api_token: config.crm.apiToken,
    contact_name: fullName || "Unknown",
    contact_email: record.email || "",
    contact_phone: record.phone ? normalizePhone(record.phone) : "",

    // ── Payment custom fields ────────────────────────────────
    // These keys must match what you set up in your CRM automation.
    "{%contact.order_id%}": record.order_id || "",
    "{%contact.payment_id%}": record.payment_id || "",
    "{%contact.payment_status%}": record.status || "",           // PAID | PENDING | CANCELLED | FAILED
    "{%contact.payment_status_code%}": String(record.status_code || ""),
    "{%contact.is_paid%}": record.is_paid ? "yes" : "no",
    "{%contact.plan_name%}": record.plan_name || "",
    "{%contact.amount%}": String(record.amount || ""),
    "{%contact.currency%}": record.currency || "",
    "{%contact.payment_method%}": record.method || "",
    "{%contact.mode%}": record.mode || "",                       // LIVE | SANDBOX
    "{%contact.notify_received_at%}": record.notify_received_at || "",
  };
}

/**
 * Phone arrives already in E.164 format (+CCXXXXXXXXX)
 * from intl-tel-input's getNumber() on the client.
 * Just pass-through; strip any stray whitespace.
 */
function normalizePhone(phone) {
  return (phone || "").trim();
}

/**
 * Send payment data to CRM API 1.0.
 * Retries up to `retries` times with exponential back-off.
 *
 * @param {object} record  — payment record from payment.controller
 * @param {number} retries — default 3
 * @returns {boolean}      — true if CRM accepted the request
 */
async function sendToCRM(record, retries = 3) {
  const payload = buildCRMPayload(record);

  // Log (mask api_token for security)
  console.log("📤 CRM payload:", { ...payload, api_token: "***" });

  for (let i = 1; i <= retries; i++) {
    try {
      const res = await axios.post(
        config.crm.automationEndpoint,   // Full URL with automation ID
        null,                             // No request body — params go as query string
        {
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          params: payload,               // CRM API 1.0 uses query parameters
          timeout: 10000,
        }
      );

      const data = res.data || {};
      if (data.status === "success") {
        console.log(`✅ CRM sent | Attempt ${i} | automation_id: ${data.data?.automation_id}`);
        return true;
      }

      // CRM returned 200 but status != success — log and retry
      console.warn(`⚠️  CRM non-success response | Attempt ${i}:`, JSON.stringify(data));
    } catch (err) {
      console.error(
        `❌ CRM attempt ${i}/${retries}:`,
        err.response ? `HTTP ${err.response.status} — ${JSON.stringify(err.response.data)}` : err.message
      );
    }

    if (i < retries) await new Promise((r) => setTimeout(r, 1000 * i)); // 1s, 2s back-off
  }

  console.error("🚨 CRM: all retries exhausted. Payment data NOT sent to CRM.");
  return false;
}

module.exports = { sendToCRM };
