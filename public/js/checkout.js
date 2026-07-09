// =============================================================
//  CHECKOUT — works for both custom amount & fixed plan
//  window.CHECKOUT = { fixed, amount, label }
// =============================================================
const C = window.CHECKOUT || { fixed: false, amount: "", label: "Custom Payment" };

function setAmount(val) {
  document.getElementById("amount").value = val;
  syncAmountChips();
}

function syncAmountChips() {
  const val = parseFloat(document.getElementById("amount").value);
  document.querySelectorAll(".chip").forEach((c) => {
    c.classList.toggle("active", parseFloat(c.textContent.replace(/,/g, "")) === val);
  });
  updateBtnLabel();
}

function updateBtnLabel() {
  const btn = document.getElementById("pay-btn");
  let val = C.fixed ? parseFloat(C.amount) : parseFloat(document.getElementById("amount")?.value);
  if (!isNaN(val) && val > 0) {
    btn.textContent = "Pay LKR " + val.toLocaleString("en-LK", { minimumFractionDigits: 2 }) + " Securely";
  } else {
    btn.textContent = "Pay Securely";
  }
}

function isValidEmail(e) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
}


// ── intl-tel-input instance (initialised after DOM ready) ──
let itiPhone = null;

function initPhoneField() {
  const input = document.getElementById("phone");
  if (!input || typeof intlTelInput === "undefined") return;

  itiPhone = intlTelInput(input, {
    preferredCountries: ["lk", "in", "sg", "my", "ae", "gb", "au", "us"],
    separateDialCode: true,
    nationalMode: false,
    formatOnDisplay: true,
    utilsScript: "https://cdn.jsdelivr.net/npm/intl-tel-input@23/build/js/utils.js",
  });
}

async function initiatePayment() {
  const btn = document.getElementById("pay-btn");
  const errBox = document.getElementById("error-msg");

  const amount = C.fixed ? parseFloat(C.amount) : parseFloat(document.getElementById("amount").value);
  const fn = document.getElementById("first_name").value.trim();
  const ln = document.getElementById("last_name").value.trim();
  const em = document.getElementById("email").value.trim();
  const phoneInput = document.getElementById("phone");
  const ph = itiPhone ? itiPhone.getNumber() : phoneInput.value.trim(); // always E.164 e.g. +94771234567

  errBox.style.display = "none";
  document.querySelectorAll("input").forEach((i) => i.classList.remove("invalid"));

  let bad = false;
  if (!C.fixed && (!amount || amount < 1)) { document.getElementById("amount").classList.add("invalid"); bad = true; }
  if (!fn) { document.getElementById("first_name").classList.add("invalid"); bad = true; }
  if (!ln) { document.getElementById("last_name").classList.add("invalid"); bad = true; }
  if (!em || !isValidEmail(em)) { document.getElementById("email").classList.add("invalid"); bad = true; }
  const phoneValid = itiPhone ? itiPhone.isValidNumber() : (ph.length >= 7);
  if (!phoneValid) { document.getElementById("phone").classList.add("invalid"); bad = true; }

  if (bad) {
    errBox.textContent = "Please fill in all fields correctly.";
    errBox.style.display = "block";
    return;
  }

  btn.disabled = true;
  btn.innerHTML = '<span class="spinner"></span> Processing...';

  try {
    const res = await fetch("/pay/checkout-data", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        amount: amount.toFixed(2),
        currency: "LKR",
        plan_name: C.label,
        slug: C.slug || "",
        first_name: fn, last_name: ln, email: em, phone: ph, // already E.164 from intl-tel-input
      }),
    });
    const data = await res.json();
    if (!res.ok || data.error) throw new Error(data.error || "Server error");

    const form = document.getElementById("payhere-form");
    form.action = data.payhere_checkout_url;
    document.getElementById("f_merchant_id").value = data.merchant_id;
    document.getElementById("f_return_url").value = data.return_url;
    document.getElementById("f_cancel_url").value = data.cancel_url;
    document.getElementById("f_notify_url").value = data.notify_url;
    document.getElementById("f_order_id").value = data.order_id;
    document.getElementById("f_items").value = data.items;
    document.getElementById("f_currency").value = data.currency;
    document.getElementById("f_amount").value = data.amount;
    document.getElementById("f_hash").value = data.hash;
    document.getElementById("f_first_name").value = data.first_name;
    document.getElementById("f_last_name").value = data.last_name;
    document.getElementById("f_email").value = data.email;
    document.getElementById("f_phone").value = data.phone;
    form.submit();
  } catch (err) {
    errBox.textContent = err.message || "Something went wrong. Please try again.";
    errBox.style.display = "block";
    btn.disabled = false;
    updateBtnLabel();
  }
}

document.addEventListener("DOMContentLoaded", () => {
  initPhoneField();
  updateBtnLabel();
});
document.addEventListener("keydown", (e) => { if (e.key === "Enter") initiatePayment(); });
