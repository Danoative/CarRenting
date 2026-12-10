import { api } from "/api.js";
const esc = (value = "") => String(value).replace(/[&<>"']/g, (c) => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c]));
let reports = [], selected = null, filter = "All statuses", scope = "All";
const themeIcon = (dark) => dark
  ? '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>'
  : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 15.2A8.4 8.4 0 0 1 8.8 4 8.5 8.5 0 1 0 20 15.2Z"/></svg>';
function note(text, error = false) { let n = document.querySelector(".workflow-toast"); if (!n) { n = document.createElement("div"); n.className = "workflow-toast"; document.body.append(n); } n.setAttribute("role", error ? "alert" : "status"); n.setAttribute("aria-live", error ? "assertive" : "polite"); n.innerHTML = `<span>${esc(text)}</span><button type="button" aria-label="Dismiss message">×</button>`; n.querySelector("button").addEventListener("click", () => n.remove()); n.focus(); window.setTimeout(() => n.isConnected && n.remove(), 8000); }
function shown() { return reports.filter((r) => (filter === "All statuses" || r.status === filter) && (scope === "All" || (scope === "Staff reports" && r.staff_role === "STAFF") || (scope === "Technician work" && r.status !== "Pending manager approval" && r.status !== "Rejected"))); }
function render() {
  const items = shown();
  document.querySelector(".tech-inbox-head span").textContent = `${items.length} issues · ${reports.filter((r) => r.status !== "Ready for fleet").length} open`;
  document.querySelectorAll(".tech-sidebar nav b").forEach((badge, i) => badge.textContent = String([reports.length, reports.filter((r) => r.staff_role === "STAFF").length, reports.filter((r) => r.status !== "Pending manager approval" && r.status !== "Rejected").length][i]));
  document.querySelector(".tech-mail-list").innerHTML = items.map((r) => `<button class="tech-mail ${selected?.id === r.id ? "selected" : ""}" data-report="${r.id}"><span class="mail-priority"></span><span class="mail-car car-sage">🚘</span><span class="mail-copy"><strong>${esc(r.notes.slice(0, 46))}</strong><small>${esc(r.staff_role)} · ${esc(r.staff_name)}</small><span>${esc(r.car_model)} · ${esc(r.car_id)} · ${esc(r.issue_type)}</span></span><span class="mail-time"><small class="mail-tag ${r.issue_type === "Missing parts" ? "missing" : "repair"}">${esc(r.status)}</small></span></button>`).join("") || "<p class='tech-empty'>No reports for this status.</p>";
  document.querySelectorAll(".tech-mail").forEach((b) => b.addEventListener("click", () => { selected = items.find((r) => String(r.id) === b.dataset.report); render(); }));
  const panel = document.querySelector(".tech-message");
  selected = items.find((r) => String(r.id) === String(selected?.id)) || items[0] || null;
  if (!selected) { panel.innerHTML = "<p>Select an issue to review.</p>"; return; }
  const r = selected;
  const review = r.status === "Pending manager approval";
  panel.innerHTML = `<div class="message-heading"><span class="mail-tag ${r.issue_type === "Missing parts" ? "missing" : "repair"}">${esc(r.issue_type)}</span><h2>${esc(r.notes.slice(0, 75))}</h2><p>${esc(r.car_model)} · ${esc(r.car_id)} · Parking ${esc(r.parking_area)}</p></div><div class="message-sender"><span class="row-avatar sage">${esc(r.staff_name.slice(0,1))}</span><div><strong>${esc(r.staff_name)} <small>· ${esc(r.staff_role)}</small></strong><span>${r.rental_id ? `Reservation ${esc(r.rental_id)}` : "Direct repair request"} · Report #${r.id}</span></div></div><div class="message-body"><p>${esc(r.notes)}</p></div>${review ? `<div class="message-footer"><button class="button" data-approve>Approve and send to technician</button><button class="button button-outline" data-reject>Reject request</button></div>` : `<div class="message-footer"><strong>Status: ${esc(r.status)}</strong></div>`}`;
  panel.querySelector("[data-approve]")?.addEventListener("click", () => update("Needs inspection", "Request approved and sent to the technician inbox."));
  panel.querySelector("[data-reject]")?.addEventListener("click", () => update("Rejected", "Request rejected."));
}
async function update(status, success) { try { await api.updateMaintenanceReport(selected.id, status); await load(); note(success); } catch (e) { note(e.message, true); } }
async function load() { reports = await api.getManagerReports(); render(); }
try {
  const user = await api.loadCurrentUser();
  if (!user) location.replace("/login"); else if (!["MANAGER", "ADMIN"].includes(user.role)) location.replace("/homepage"); else {
    document.querySelector(".tech-sidebar-bottom").innerHTML = `<span class="tech-avatar">${esc(user.name.slice(0,1))}</span><span><strong>${esc(user.name)}</strong><small>${esc(user.role)}</small></span>`;
    const links = [["/homepage", "Overview"], ["/rentalform", "Rent a car"], ["/rentaldetails", "My reservation"], ["/manager.html", "Manager inbox"], ["/staff.html", "Staff desk"], ["/technician.html", "Technician inbox"]];
    if (user.role === "ADMIN") { try { links.push([await api.getAdminDashboardPath(), "Admin dashboard"]); } catch {} }
    document.querySelector(".workflow-nav").innerHTML = links.map(([href, label]) => `<a href="${esc(href)}">${esc(label)}</a>`).join("");
    document.querySelector(".mobile-menu").addEventListener("click", () => document.querySelector(".workflow-nav").classList.toggle("is-open"));
    const themeToggle = document.querySelector(".theme-toggle");
    const applyTheme = (dark) => { document.documentElement.dataset.theme = dark ? "dark" : "light"; themeToggle.innerHTML = themeIcon(dark); themeToggle.setAttribute("aria-label", `Switch to ${dark ? "light" : "dark"} theme`); themeToggle.setAttribute("title", `Switch to ${dark ? "light" : "dark"} theme`); };
    applyTheme(localStorage.getItem("velora-theme") === "dark");
    themeToggle.addEventListener("click", () => { const dark = document.documentElement.dataset.theme !== "dark"; localStorage.setItem("velora-theme", dark ? "dark" : "light"); applyTheme(dark); });
    document.querySelector(".tech-inbox-head select").addEventListener("change", (e) => { filter = e.target.value; render(); });
    document.querySelectorAll(".tech-sidebar nav a").forEach((a, i) => a.addEventListener("click", (e) => { e.preventDefault(); scope = ["All", "Staff reports", "Technician work"][i]; document.querySelectorAll(".tech-sidebar nav a").forEach((x) => x.classList.remove("active")); a.classList.add("active"); render(); }));
    await load();
  }
} catch (e) { note(e.message, true); }
