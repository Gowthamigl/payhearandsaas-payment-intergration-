// =============================================================
//  ADMIN DASHBOARD JS
// =============================================================
let token = localStorage.getItem("admin_token") || "";
let currentPage = 1;
let currentFilter = "ALL";
let searchTerm = "";
let searchTimer = null;

window.onload = () => { if (token) loadDashboard(); };

async function adminLogin() {
  const pw = document.getElementById("admin-password").value;
  const err = document.getElementById("login-error");
  if (!pw) { err.textContent = "Enter password"; err.style.display = "block"; return; }
  try {
    const res = await fetch("/admin/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password: pw }),
    });
    const data = await res.json();
    if (!res.ok) { err.textContent = data.error || "Invalid password"; err.style.display = "block"; return; }
    token = data.token;
    localStorage.setItem("admin_token", token);
    loadDashboard();
  } catch (e) {
    err.textContent = "Connection error"; err.style.display = "block";
  }
}

function loadDashboard() {
  document.getElementById("login-screen").style.display = "none";
  document.getElementById("dashboard").style.display = "block";
  fetchPayments();
}

async function adminLogout() {
  try { await fetch("/admin/logout", { method: "POST", headers: { "x-admin-token": token } }); } catch {}
  localStorage.removeItem("admin_token");
  token = "";
  document.getElementById("login-screen").style.display = "flex";
  document.getElementById("dashboard").style.display = "none";
}

function setFilter(status, btn) {
  currentFilter = status; currentPage = 1;
  document.querySelectorAll(".filter-btn").forEach((b) => b.classList.remove("active"));
  btn.classList.add("active");
  fetchPayments();
}

function debounceSearch() {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => { currentPage = 1; fetchPayments(); }, 300);
}

async function fetchPayments() {
  searchTerm = document.getElementById("search-input").value.trim();
  document.getElementById("table-loader").style.display = "block";
  document.getElementById("payments-table").style.display = "none";
  document.getElementById("empty-state").style.display = "none";
  document.getElementById("pagination").style.display = "none";

  const params = new URLSearchParams({
    status: currentFilter, page: currentPage, limit: 50,
    ...(searchTerm ? { search: searchTerm } : {}),
  });

  try {
    const res = await fetch(`/admin/payments?${params}`, { headers: { "x-admin-token": token } });
    if (res.status === 401) { adminLogout(); return; }
    const data = await res.json();

    const s = data.stats || {};
    document.getElementById("s-total").textContent = s.total || 0;
    document.getElementById("s-paid").textContent = s.paid || 0;
    document.getElementById("s-pending").textContent = s.pending || 0;
    document.getElementById("s-failed").textContent = s.failed || 0;
    document.getElementById("s-revenue").textContent = `LKR ${parseFloat(s.total_amount || 0).toLocaleString()}`;

    const modeBadge = document.getElementById("mode-badge");
    const isLive = data.records?.[0]?.mode === "LIVE" || !data.records?.length;
    modeBadge.textContent = isLive ? "LIVE" : "SANDBOX";
    modeBadge.className = "mode-badge " + (isLive ? "mode-live" : "mode-sandbox");

    document.getElementById("table-loader").style.display = "none";

    if (!data.records || data.records.length === 0) {
      document.getElementById("empty-state").style.display = "block";
      return;
    }

    const tbody = document.getElementById("table-body");
    tbody.innerHTML = data.records.map((p) => `
      <tr onclick="showDetail('${escHtml(p.order_id || "")}')">
        <td><code style="font-size:12px">${escHtml(p.order_id || "—")}</code></td>
        <td>${escHtml(p.first_name || "")} ${escHtml(p.last_name || "")}</td>
        <td class="hide-mobile" style="color:var(--text-muted)">${escHtml(p.email || "—")}</td>
        <td><strong>${escHtml(p.amount || "—")} ${escHtml(p.currency || "")}</strong></td>
        <td><span class="badge badge-${escHtml(p.status || "UNKNOWN")}">${escHtml(p.status || "—")}</span></td>
        <td class="hide-mobile" style="color:var(--text-muted)">${escHtml(p.method || "—")}</td>
        <td class="hide-mobile" style="color:var(--text-muted);font-size:12px">${escHtml(formatDate(p.created_at))}</td>
      </tr>
    `).join("");

    document.getElementById("payments-table").style.display = "table";

    if (data.pages > 1) {
      document.getElementById("pg-prev").disabled = currentPage <= 1;
      document.getElementById("pg-next").disabled = currentPage >= data.pages;
      document.getElementById("pg-info").textContent = `Page ${currentPage} of ${data.pages} (${data.total} records)`;
      document.getElementById("pagination").style.display = "flex";
    }
  } catch (e) {
    document.getElementById("table-loader").style.display = "none";
    document.getElementById("empty-state").textContent = "Error loading data";
    document.getElementById("empty-state").style.display = "block";
  }
}

function changePage(dir) { currentPage += dir; fetchPayments(); }

async function showDetail(orderId) {
  const overlay = document.getElementById("modal-overlay");
  const body = document.getElementById("modal-body");
  overlay.classList.add("open");
  body.innerHTML = '<div class="loader"><div class="spinner"></div></div>';
  try {
    const res = await fetch(`/admin/payments/${encodeURIComponent(orderId)}`, { headers: { "x-admin-token": token } });
    const p = await res.json();
    const e = escHtml; // escape every value before injecting into HTML
    const rows = [
      ["Order ID", e(p.order_id)], ["Payment ID", e(p.payment_id || "—")],
      ["Status", `<span class="badge badge-${e(p.status)}">${e(p.status)}</span>`],
      ["Amount", `${e(p.amount)} ${e(p.currency)}`], ["Method", e(p.method || "—")],
      ["First Name", e(p.first_name)], ["Last Name", e(p.last_name)],
      ["Email", e(p.email)], ["Phone", e(p.phone)],
      ["Custom 1", e(p.custom_1 || "—")], ["Custom 2", e(p.custom_2 || "—")],
      ["Mode", e(p.mode)], ["Pabbly Sent", p.pabbly_sent ? "✅ Yes" : "❌ No"],
      ["Created", e(formatDate(p.created_at))], ["Notify At", e(formatDate(p.notify_received_at))],
    ];
    body.innerHTML = rows.map(([k, v]) => `
      <div class="detail-row"><span class="detail-label">${k}</span><span class="detail-value">${v}</span></div>
    `).join("");
  } catch (e) {
    body.innerHTML = "<p style='color:red'>Failed to load details</p>";
  }
}

function closeModal(e) {
  if (!e || e.target.classList.contains("modal-overlay") || e.target.classList.contains("modal-close")) {
    document.getElementById("modal-overlay").classList.remove("open");
  }
}

async function exportCSV() {
  try {
    const res = await fetch("/admin/export", { headers: { "x-admin-token": token } });
    if (res.status === 401) { adminLogout(); return; }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `payments_${Date.now()}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  } catch (e) {
    alert("Export failed. Please try again.");
  }
}

function formatDate(iso) {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleString("en-IN", {
      day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit",
    });
  } catch { return iso; }
}

function escHtml(str) {
  return String(str).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

// =============================================================
//  TABS + PLANS MANAGEMENT
// =============================================================
let plansLoaded = false;
let baseUrl = "";

function switchTab(tab) {
  document.getElementById("tab-payments").style.display = tab === "payments" ? "block" : "none";
  document.getElementById("tab-plans").style.display = tab === "plans" ? "block" : "none";
  document.getElementById("tabbtn-payments").classList.toggle("active", tab === "payments");
  document.getElementById("tabbtn-plans").classList.toggle("active", tab === "plans");
  if (tab === "plans") fetchPlans();
}

async function fetchPlans() {
  document.getElementById("plans-loader").style.display = "block";
  document.getElementById("plans-table").style.display = "none";
  document.getElementById("plans-empty").style.display = "none";
  try {
    const res = await fetch("/admin/plans", { headers: { "x-admin-token": token } });
    if (res.status === 401) { adminLogout(); return; }
    const data = await res.json();
    baseUrl = data.baseUrl || "";
    plansLoaded = true;
    document.getElementById("plans-loader").style.display = "none";

    if (!data.plans || !data.plans.length) {
      document.getElementById("plans-empty").style.display = "block";
      return;
    }
    const body = document.getElementById("plans-body");
    body.innerHTML = data.plans.map((p) => {
      const link = `${baseUrl}/pay/${p.slug}`;
      const hasWa = p.wa_url ? `<span class="tick">✔</span>` : `<span class="cross">—</span>`;
      const hasMeta = (p.header_code || p.footer_code) ? `<span class="tick">✔</span>` : `<span class="cross">—</span>`;
      return `
      <tr>
        <td>${escHtml(p.icon || "")} <strong>${escHtml(p.label)}</strong><br><code style="font-size:11px;color:#889">${escHtml(p.slug)}</code></td>
        <td><strong>${escHtml(p.currency)} ${escHtml(p.amount)}</strong></td>
        <td class="hide-mobile"><span class="copy-link" title="Click to copy" onclick="copyLink('${escAttr(link)}')">${escHtml(link)}</span></td>
        <td class="hide-mobile" style="text-align:center">${hasWa}</td>
        <td class="hide-mobile" style="text-align:center">${hasMeta}</td>
        <td style="white-space:nowrap">
          <button class="plan-act edit" onclick='editPlan(${JSON.stringify(p).replace(/'/g, "&#39;")})'>Edit</button>
          <button class="plan-act del" onclick="deletePlan('${escAttr(p.slug)}','${escAttr(p.label)}')">Delete</button>
        </td>
      </tr>`;
    }).join("");
    document.getElementById("plans-table").style.display = "table";
  } catch (e) {
    document.getElementById("plans-loader").style.display = "none";
    document.getElementById("plans-empty").textContent = "Error loading plans";
    document.getElementById("plans-empty").style.display = "block";
  }
}

function copyLink(url) {
  navigator.clipboard?.writeText(url).then(
    () => alert("Link copied:\n" + url),
    () => prompt("Copy this link:", url)
  );
}

function openPlanForm() {
  document.getElementById("plan-form-title").textContent = "Add Plan";
  document.getElementById("plan-form-error").style.display = "none";
  ["pf-original-slug","pf-slug","pf-label","pf-icon","pf-amount",
   "pf-ty-title","pf-ty-message","pf-wa-url","pf-wa-label",
   "pf-header-code","pf-footer-code"].forEach((id) => document.getElementById(id).value = "");
  document.getElementById("pf-currency").value = "LKR";
  document.getElementById("pf-slug").disabled = false;
  document.getElementById("plan-overlay").classList.add("open");
}

function editPlan(p) {
  document.getElementById("plan-form-title").textContent = "Edit Plan";
  document.getElementById("plan-form-error").style.display = "none";
  document.getElementById("pf-original-slug").value = p.slug;
  document.getElementById("pf-slug").value = p.slug;
  document.getElementById("pf-label").value = p.label || "";
  document.getElementById("pf-icon").value = p.icon || "";
  document.getElementById("pf-amount").value = p.amount || "";
  document.getElementById("pf-currency").value = p.currency || "LKR";
  document.getElementById("pf-ty-title").value = p.ty_title || "";
  document.getElementById("pf-ty-message").value = p.ty_message || "";
  document.getElementById("pf-wa-url").value = p.wa_url || "";
  document.getElementById("pf-wa-label").value = p.wa_label || "";
  document.getElementById("pf-header-code").value = p.header_code || "";
  document.getElementById("pf-footer-code").value = p.footer_code || "";
  document.getElementById("plan-overlay").classList.add("open");
}

function closePlanForm(e) {
  if (!e || e.target.id === "plan-overlay" || e.target.classList.contains("modal-close")) {
    document.getElementById("plan-overlay").classList.remove("open");
  }
}

async function savePlan() {
  const err = document.getElementById("plan-form-error");
  err.style.display = "none";
  const original = document.getElementById("pf-original-slug").value;
  const payload = {
    slug: document.getElementById("pf-slug").value.trim(),
    label: document.getElementById("pf-label").value.trim(),
    icon: document.getElementById("pf-icon").value.trim(),
    amount: document.getElementById("pf-amount").value.trim(),
    currency: document.getElementById("pf-currency").value,
    ty_title: document.getElementById("pf-ty-title").value,
    ty_message: document.getElementById("pf-ty-message").value,
    wa_url: document.getElementById("pf-wa-url").value.trim(),
    wa_label: document.getElementById("pf-wa-label").value.trim(),
    header_code: document.getElementById("pf-header-code").value,
    footer_code: document.getElementById("pf-footer-code").value,
  };
  const isEdit = !!original;
  try {
    const res = await fetch(isEdit ? `/admin/plans/${encodeURIComponent(original)}` : "/admin/plans", {
      method: isEdit ? "PUT" : "POST",
      headers: { "Content-Type": "application/json", "x-admin-token": token },
      body: JSON.stringify(payload),
    });
    if (res.status === 401) { adminLogout(); return; }
    const data = await res.json();
    if (!res.ok) { err.textContent = data.error || "Save failed"; err.style.display = "block"; return; }
    closePlanForm();
    fetchPlans();
  } catch (e) {
    err.textContent = "Connection error"; err.style.display = "block";
  }
}

async function deletePlan(slug, label) {
  if (!confirm(`Delete plan "${label}" (${slug})?\nIdha undo panna mudiyaadhu.`)) return;
  try {
    const res = await fetch(`/admin/plans/${encodeURIComponent(slug)}`, {
      method: "DELETE",
      headers: { "x-admin-token": token },
    });
    if (res.status === 401) { adminLogout(); return; }
    if (!res.ok) { const d = await res.json(); alert(d.error || "Delete failed"); return; }
    fetchPlans();
  } catch (e) { alert("Connection error"); }
}

function escAttr(str) {
  return String(str).replace(/&/g, "&amp;").replace(/'/g, "&#39;").replace(/"/g, "&quot;");
}
