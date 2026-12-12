import { api } from "/api.js";
import { bindFeedbackQueue, renderFeedbackQueue } from "/feedbackQueue.js";
import { bindStaffReportQueue, renderStaffReportQueue } from "/staffReportQueue.js";
import { setSidebarIcon, setSidebarNotification } from "/sidebar.js";
import { startLiveRefresh } from "/liveRefresh.js";
const esc = (value = "") => String(value).replace(/[&<>"']/g, (c) => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c]));
let reports = [], feedbackReports = [], staffReports = [], selected = null, filter = "All statuses", scope = "All";
let queuesLoaded = false, knownFeedbackIds = new Set(), knownStaffReportIds = new Set();
const themeIcon = (dark) => dark
  ? '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>'
  : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 15.2A8.4 8.4 0 0 1 8.8 4 8.5 8.5 0 1 0 20 15.2Z"/></svg>';
function note(text, error = false) { let n = document.querySelector(".workflow-toast"); if (!n) { n = document.createElement("div"); n.className = "workflow-toast"; document.body.append(n); } n.setAttribute("role", error ? "alert" : "status"); n.setAttribute("aria-live", error ? "assertive" : "polite"); n.innerHTML = `<span>${esc(text)}</span><button type="button" aria-label="Dismiss message">×</button>`; n.querySelector("button").addEventListener("click", () => n.remove()); n.focus(); window.setTimeout(() => n.isConnected && n.remove(), 8000); }
function selectManagerTab(tabName) {
  document.querySelectorAll("[data-manager-tab]").forEach((tab) => {
    const selected = tab.dataset.managerTab === tabName;
    tab.setAttribute("aria-selected", String(selected));
    tab.tabIndex = selected ? 0 : -1;
    tab.classList.toggle("active", selected);
  });
  document.querySelectorAll("[data-manager-panel]").forEach((panel) => {
    const selected = panel.dataset.managerPanel === tabName;
    const tab = document.querySelector(`[data-manager-tab="${tabName}"]`);
    panel.hidden = !selected;
    panel.setAttribute("role", "tabpanel");
    panel.setAttribute("aria-labelledby", tab?.id || "");
  });
  const operationsNav = document.querySelector('.tech-sidebar a[href="#all"]')?.closest("nav");
  if (operationsNav) operationsNav.hidden = tabName !== "operations";
}
function shown() { return reports.filter((r) => (filter === "All statuses" || r.status === filter) && (scope === "All" || (scope === "Staff reports" && r.staff_role === "STAFF") || (scope === "Technician work" && r.status !== "Pending manager approval" && r.status !== "Rejected"))); }
function updateSidebarNotifications() {
  const managerTabs = [...document.querySelectorAll("[data-manager-tab]")];
  const feedbackTab = managerTabs.find((tab) => /feedback/i.test(tab.textContent));
  const staffReportsTab = managerTabs.find((tab) => /staff reports?/i.test(tab.textContent));
  setSidebarNotification(feedbackTab, feedbackReports.filter((report) => report.status !== "Resolved").length, "open customer feedback items");
  setSidebarNotification(staffReportsTab, staffReports.filter((report) => report.status !== "Resolved").length, "open staff reports");
}
function render() {
  const items = shown();
  document.querySelector(".tech-inbox-head span").textContent = `${items.length} issues · ${reports.filter((r) => r.status !== "Ready for fleet").length} open`;
  document.querySelectorAll(".tech-sidebar nav b").forEach((badge, i) => badge.textContent = String([reports.length, reports.filter((r) => r.staff_role === "STAFF").length, reports.filter((r) => r.status !== "Pending manager approval" && r.status !== "Rejected").length][i]));
  document.querySelector(".tech-mail-list").innerHTML = items.map((r) => `<button class="tech-mail ${selected?.id === r.id ? "selected" : ""}" data-report="${r.id}"><span class="mail-priority"></span><span class="mail-car car-sage">🚘</span><span class="mail-copy"><strong>${esc(r.notes.slice(0, 46))}</strong><small>${esc(r.staff_role)} · ${esc(r.staff_name)}</small><span>${esc(r.car_model)} · ${esc(r.car_id)} · ${esc(r.issue_type)}</span></span><span class="mail-time"><small class="mail-tag ${r.issue_type === "Missing parts" ? "missing" : "repair"}">${esc(r.status)}</small></span></button>`).join("") || "<p class='tech-empty'>No reports for this status.</p>";
  document.querySelector(".feedback-count").textContent = `${feedbackReports.filter((report) => report.status !== "Resolved").length} open · ${feedbackReports.length} total`;
  document.querySelector(".customer-feedback-list").innerHTML = renderFeedbackQueue(feedbackReports);
  document.querySelector(".staff-report-count").textContent = `${staffReports.filter((report) => report.status !== "Resolved").length} open · ${staffReports.length} total`;
  document.querySelector(".staff-report-list").innerHTML = renderStaffReportQueue(staffReports, { canReply: true });
  updateSidebarNotifications();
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
async function load() {
  const feedbackRequest = api.getStaffFeedback().catch((error) => {
    note(`Customer reports could not load: ${error.message}`, true);
    return [];
  });
  const staffReportRequest = api.getStaffReports().catch((error) => {
    note(`Internal reports could not load: ${error.message}`, true);
    return [];
  });
  [reports, feedbackReports, staffReports] = await Promise.all([api.getManagerReports(), feedbackRequest, staffReportRequest]);
  const feedbackIds = new Set(feedbackReports.map((report) => String(report.id)));
  const staffReportIds = new Set(staffReports.map((report) => String(report.id)));
  const newFeedbackCount = queuesLoaded ? [...feedbackIds].filter((id) => !knownFeedbackIds.has(id)).length : 0;
  const newStaffReportCount = queuesLoaded ? [...staffReportIds].filter((id) => !knownStaffReportIds.has(id)).length : 0;
  knownFeedbackIds = feedbackIds;
  knownStaffReportIds = staffReportIds;
  queuesLoaded = true;
  render();
  if (newFeedbackCount || newStaffReportCount) {
    const notices = [];
    if (newFeedbackCount) notices.push(`${newFeedbackCount} new customer feedback ${newFeedbackCount === 1 ? "item" : "items"}`);
    if (newStaffReportCount) notices.push(`${newStaffReportCount} new staff ${newStaffReportCount === 1 ? "report" : "reports"}`);
    note(`${notices.join(" and ")} received.`);
  }
}
async function updateCustomerFeedback(id, status) {
  try {
    await api.updateStaffFeedback(id, status);
    await load();
    note("Customer report status updated.");
  } catch (error) { note(error.message, true); }
}
async function replyToCustomerFeedback(id, reply) {
  try {
    await api.replyToFeedback(id, reply);
    await load();
    note("Reply sent to the customer.");
  } catch (error) { note(error.message, true); }
}
async function replyToInternalReport(id, reply) {
  try {
    await api.replyToStaffReport(id, reply);
    await load();
    note("Private reply sent to the staff member.");
  } catch (error) { note(error.message, true); }
}
async function updateInternalReportStatus(id, status) {
  try {
    await api.updateStaffReport(id, status);
    await load();
    note(status === "Resolved" ? "Internal report marked as resolved." : "Internal report reopened.");
  } catch (error) { note(error.message, true); }
}
try {
  const user = await api.loadCurrentUser();
  if (!user) location.replace("/login"); else if (!["MANAGER", "ADMIN"].includes(user.role)) location.replace("/homepage"); else {
    document.querySelector('.tech-sidebar nav a[href="#staff"] span').textContent = "Staff maintenance";
    const managerSectionNav = document.querySelector(".manager-workflow-tabs");
    if (managerSectionNav) {
      managerSectionNav.classList.add("manager-sidebar-nav");
      managerSectionNav.setAttribute("aria-orientation", "vertical");
      managerSectionNav.setAttribute("role", "tablist");
      managerSectionNav.setAttribute("aria-label", "Manager workspace");
      const operationsNav = document.querySelector('.tech-sidebar a[href="#all"]')?.closest("nav");
      document.querySelector(".tech-sidebar").insertBefore(managerSectionNav, operationsNav);
    }
    const managerTabs = [...document.querySelectorAll("[data-manager-tab]")];
    managerTabs.forEach((tab) => {
      const label = tab.textContent.toLowerCase();
      setSidebarIcon(tab, label.includes("feedback") ? "feedback" : label.includes("report") ? "report" : "operations");
      const panel = document.querySelector(`[data-manager-panel="${tab.dataset.managerTab}"]`);
      tab.id ||= `manager-${tab.dataset.managerTab}-tab`;
      tab.setAttribute("role", "tab");
      tab.setAttribute("aria-controls", panel?.id || `manager-${tab.dataset.managerTab}-panel`);
      if (panel && !panel.id) panel.id = `manager-${tab.dataset.managerTab}-panel`;
    });
    document.querySelectorAll(".tech-sidebar nav a").forEach((link) => {
      const icon = link.getAttribute("href") === "#staff" ? "report" : link.getAttribute("href") === "#tech" ? "maintenance" : "inbox";
      setSidebarIcon(link, icon);
    });
    managerTabs.forEach((tab, index) => {
      tab.addEventListener("click", (event) => { event.preventDefault(); selectManagerTab(tab.dataset.managerTab); });
      tab.addEventListener("keydown", (event) => {
        if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
        event.preventDefault();
        const nextIndex = event.key === "Home" ? 0 : event.key === "End" ? managerTabs.length - 1 : (index + (event.key === "ArrowDown" ? 1 : -1) + managerTabs.length) % managerTabs.length;
        managerTabs[nextIndex].focus();
        selectManagerTab(managerTabs[nextIndex].dataset.managerTab);
      });
    });
    const initialManagerTab = managerTabs.find((tab) => tab.getAttribute("aria-selected") === "true") || managerTabs[0];
    if (initialManagerTab) selectManagerTab(initialManagerTab.dataset.managerTab);
    const initials = user.name?.trim().split(/\s+/).map((part) => part[0]).slice(-2).join("").toUpperCase() || "V";
    document.querySelector(".tech-sidebar-bottom").innerHTML = `<span class="tech-avatar" aria-hidden="true">${esc(initials)}</span><span><strong>${esc(user.name)}</strong><small>${esc(user.role)}</small></span>`;
    const topbarThemeToggle = document.querySelector(".theme-toggle");
    const topbar = topbarThemeToggle?.closest(".topbar") || topbarThemeToggle?.parentElement;
    let topbarUser = topbar?.querySelector(".workflow-user");
    if (!topbarUser) {
      topbarUser = document.createElement("div");
      topbarUser.className = "workflow-user";
      topbarThemeToggle?.after(topbarUser);
    }
    topbarUser.innerHTML = `<span class="tech-avatar" aria-hidden="true">${esc(initials)}</span><span><strong>${esc(user.name)}</strong><small>${esc(user.role)}</small></span>`;
    const links = [["/homepage", "Overview"], ["/rentalform", "Rent a car"], ["/rentaldetails", "My reservation"], ["/manager.html", "Manager inbox"], ["/staff.html", "Staff desk"], ["/technician.html", "Technician inbox"]];
    if (user.role === "ADMIN") { try { links.push([await api.getAdminDashboardPath(), "Admin dashboard"]); } catch {} }
    document.querySelector(".workflow-nav").innerHTML = links.map(([href, label]) => `<a class="${href === "/manager.html" ? "is-active" : ""}" href="${esc(href)}">${esc(label)}</a>`).join("");
    document.querySelector(".mobile-menu").addEventListener("click", () => document.querySelector(".workflow-nav").classList.toggle("is-open"));
    const themeToggle = document.querySelector(".theme-toggle");
    const applyTheme = (dark) => { document.documentElement.dataset.theme = dark ? "dark" : "light"; themeToggle.innerHTML = themeIcon(dark); themeToggle.setAttribute("aria-label", `Switch to ${dark ? "light" : "dark"} theme`); themeToggle.setAttribute("title", `Switch to ${dark ? "light" : "dark"} theme`); };
    applyTheme(localStorage.getItem("velora-theme") === "dark");
    themeToggle.addEventListener("click", () => { const dark = document.documentElement.dataset.theme !== "dark"; localStorage.setItem("velora-theme", dark ? "dark" : "light"); applyTheme(dark); });
    document.querySelector(".tech-inbox-head select").addEventListener("change", (e) => { filter = e.target.value; render(); });
    document.querySelectorAll(".tech-sidebar nav a").forEach((a, i) => a.addEventListener("click", (e) => { e.preventDefault(); scope = ["All", "Staff reports", "Technician work"][i]; document.querySelectorAll(".tech-sidebar nav a").forEach((x) => x.classList.remove("active")); a.classList.add("active"); render(); }));
    bindFeedbackQueue(updateCustomerFeedback, replyToCustomerFeedback);
    bindStaffReportQueue(replyToInternalReport, updateInternalReportStatus);
    await load();
    startLiveRefresh(load);
  }
} catch (e) { note(e.message, true); }
