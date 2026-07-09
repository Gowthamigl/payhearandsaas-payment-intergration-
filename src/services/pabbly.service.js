// =============================================================
//  PABBLY SERVICE — send payment data to webhook (with retries)
// =============================================================
const axios = require("axios");
const { config } = require("../config");

async function sendToPabbly(payload, retries = 3) {
  for (let i = 1; i <= retries; i++) {
    try {
      const res = await axios.post(config.pabbly.webhookUrl, payload, {
        headers: { "Content-Type": "application/json" },
        timeout: 10000,
      });
      console.log(`✅ Pabbly sent | Attempt ${i} | ${res.status}`);
      return true;
    } catch (err) {
      console.error(`❌ Pabbly attempt ${i}/${retries}:`, err.message);
      if (i < retries) await new Promise((r) => setTimeout(r, 1000 * i));
    }
  }
  return false;
}

module.exports = { sendToPabbly };
