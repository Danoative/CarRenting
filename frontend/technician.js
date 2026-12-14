import { api } from "/api.js";
import { startLiveRefresh } from "/liveRefresh.js";
import { setSidebarIcon } from "/sidebar.js";

const allowed = ["TECHNICIAN", "ADMIN", "MANAGER"];
const esc = (value = "") => String(value).replace(/[&<>"']/g, (c) => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c]));
const THEME_KEY = "velora-theme";
const themeIcon = (dark) => dark
  ? '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>'
  : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 15.2A8.4 8.4 0 0 1 8.8 4 8.5 8.5 0 1 0 20 15.2Z"/></svg>';
let reports = [];
let cars = [];
let selected = null;
let filter = "All reports";
let mailboxView = "Inbox";

function notice(text, error = false) {
  let node = document.querySelector(".workflow-toast");
  if (!node) { node = document.createElement("div"); node.className = "workflow-toast"; document.body.append(node); }
  node.setAttribute("role", error ? "alert" : "status"); node.setAttribute("aria-live", error ? "assertive" : "polite");
  node.innerHTML = `<span>${esc(text)}</span><button type="button" aria-label="Dismiss message">×</button>`;
  node.querySelector("button").addEventListener("click", () => node.remove());
  node.focus(); window.setTimeout(() => node.isConnected && node.remove(), 8000);
}

async function renderNavigation(user) {
  const dark = localStorage.getItem(THEME_KEY) === "dark";
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  const toggle = document.querySelector(".theme-toggle");
  toggle.innerHTML = themeIcon(dark);
  toggle.setAttribute("aria-label", `Switch to ${dark ? "light" : "dark"} theme`);
  toggle.addEventListener("click", () => {
    const nextDark = document.documentElement.dataset.theme !== "dark";
    document.documentElement.dataset.theme = nextDark ? "dark" : "light";
    localStorage.setItem(THEME_KEY, nextDark ? "dark" : "light");
    toggle.innerHTML = themeIcon(nextDark);
    toggle.setAttribute("aria-label", `Switch to ${nextDark ? "light" : "dark"} theme`);
  });
  const links = [
    ["/homepage", "Overview"],
    ["/rentalform", "Rent a car"],
    ["/rentaldetails", "My reservation"],
  ];
  if (["STAFF", "MANAGER", "ADMIN"].includes(user.role)) links.push(["/staff", "Staff desk"]);
  if (["TECHNICIAN", "MANAGER", "ADMIN"].includes(user.role)) links.push(["/technician", "Technician inbox"]);
  if (["MANAGER", "ADMIN"].includes(user.role)) links.push(["/manager", "Manager inbox"]);
  if (user.role === "ADMIN") {
    try { links.push([await api.getAdminDashboardPath(), "Admin dashboard"]); }
    catch (error) { notice(error.message, true); }
  }
  document.querySelector(".workflow-nav").innerHTML = links.map(([href, label]) => `<a class="${href === "/technician" ? "is-active" : ""}" href="${esc(href)}">${esc(label)}</a>`).join("");
  document.querySelector(".mobile-menu").addEventListener("click", () => document.querySelector(".workflow-nav").classList.toggle("is-open"));
}

function filtered() {
  return reports.filter((r) => {
    const matchesType = filter === "All reports" || r.issue_type === filter;
    const matchesView = mailboxView === "Inbox" ? !["Ready for fleet"].includes(r.status) : mailboxView === "In progress" ? ["In progress", "Waiting for parts"].includes(r.status) : r.status === "Ready for fleet";
    return matchesType && matchesView;
  });
}
function renderList() {
  const items = filtered();
  document.querySelector(".tech-mail-list").innerHTML = items.map((r) => `<button class="tech-mail ${selected?.id === r.id ? "selected" : ""}" data-report="${r.id}"><span class="mail-priority ${r.status === "Needs inspection" ? "priority" : ""}"></span><span class="mail-car car-sage">🚘</span><span class="mail-copy"><strong>${esc(r.notes.slice(0, 42))}${r.notes.length > 42 ? "…" : ""}</strong><small>Staff · ${esc(r.staff_name)}</small><span>${esc(r.car_model)} · ${esc(r.car_id)} · Parking ${esc(r.parking_area)}</span></span><span class="mail-time"><b>${new Date(r.created_at).toLocaleDateString()}</b><small class="mail-tag ${r.issue_type === "Missing parts" ? "missing" : "repair"}">${esc(r.issue_type)}</small></span></button>`).join("") || "<p class='tech-empty'>No reports in this view.</p>";
  document.querySelectorAll(".tech-mail").forEach((button) => button.addEventListener("click", () => { selected = reports.find((r) => String(r.id) === button.dataset.report); renderList(); renderDetails(); }));
  const count = items.length;
  document.querySelector(".tech-inbox-head > div > span").textContent = `${count} report${count === 1 ? "" : "s"}`;
  document.querySelectorAll(".tech-sidebar nav a").forEach((link, index) => {
    const views = ["Inbox", "In progress", "Completed"];
    const badge = link.querySelector("b");
    if (!badge) return;
    const view = views[index];
    const viewCount = reports.filter((report) => view === "Inbox"
      ? report.status !== "Ready for fleet"
      : view === "In progress"
        ? ["In progress", "Waiting for parts"].includes(report.status)
        : report.status === "Ready for fleet").length;
    badge.textContent = String(viewCount);
    badge.hidden = viewCount === 0;
  });
}
function renderDetails() {
  const panel = document.querySelector(".tech-message");
  if (!selected) { panel.innerHTML = "<p>Select a report from the inbox.</p>"; return; }
  const r = selected;
  panel.innerHTML = `<div class="message-actions"><span>Maintenance report #${r.id}</span><span>${new Date(r.created_at).toLocaleString()}</span></div><div class="message-heading"><span class="mail-tag ${r.issue_type === "Missing parts" ? "missing" : "repair"}">${esc(r.issue_type)}</span><h2>${esc(r.notes.slice(0, 70))}</h2><p>${esc(r.car_model)} · ${esc(r.car_id)}</p></div><div class="message-sender"><span class="row-avatar sage">${esc(r.staff_name.split(/\s+/).map((p) => p[0]).slice(-2).join(""))}</span><div><strong>${esc(r.staff_name)} <small>· Staff</small></strong><span>Reservation ${esc(r.rental_id)}</span></div></div><div class="message-body"><p>${esc(r.notes)}</p><div class="message-vehicle"><span>🚘</span><div><small>Vehicle</small><strong>${esc(r.car_model)}</strong><span>${esc(r.car_id)} · ${esc(r.license_plate)}</span></div><div><small>Current location</small><strong>Parking ${esc(r.parking_area)}</strong></div></div></div><div class="message-footer"><label>Work status<select name="status"><option ${r.status === "Needs inspection" ? "selected" : ""}>Needs inspection</option><option ${r.status === "In progress" ? "selected" : ""}>In progress</option><option ${r.status === "Waiting for parts" ? "selected" : ""}>Waiting for parts</option><option ${r.status === "Ready for fleet" ? "selected" : ""}>Ready for fleet</option></select></label><button class="button" data-save>Save update</button></div>`;
  panel.querySelector("[data-save]").addEventListener("click", async () => {
    const nextStatus = panel.querySelector("[name=status]").value;
    if (nextStatus === "Ready for fleet" && !confirm("Finish the inspection and return this car to the company fleet?")) return;
    try { await api.updateMaintenanceReport(r.id, nextStatus); await load(); notice(nextStatus === "Ready for fleet" ? "Inspection complete. Car returned to the fleet." : "Maintenance status updated."); }
    catch (error) { notice(error.message, true); }
  });
}
async function load() {
  reports = await api.getMaintenanceReports();
  cars = await api.getCars();
  renderCars();
  selected = filtered().find((r) => String(r.id) === String(selected?.id)) || filtered()[0] || null;
  renderList(); renderDetails();
}

function renderCars() {
  let section = document.querySelector(".registered-cars");
  if (!section) {
    section = document.createElement("section");
    section.className = "registered-cars";
    document.querySelector(".tech-content").prepend(section);
  }
  section.innerHTML = `<div class="registered-cars-head"><div><h2>Registered fleet</h2><span>${cars.length} cars in the database</span></div><button class="button button-small" data-request-repair>Request repair</button></div><div class="registered-cars-list">${cars.map((car) => `<div><strong>${esc(car.model)}</strong><span>${esc(car.id)} · ${esc(car.plate)} · Parking ${esc(car.area)}</span><b class="status-pill status-${car.status === "MAINTENANCE" ? "maintenance" : car.status === "RENTED" ? "rented" : "available"}">${esc(car.status)}</b></div>`).join("") || "<p>No registered cars.</p>"}</div><form class="direct-repair" hidden><label>Car<select name="carId" required>${cars.map((car) => `<option value="${esc(car.id)}">${esc(car.id)} · ${esc(car.model)}</option>`).join("")}</select></label><label>Issue type<select name="issueType"><option>Missing parts</option><option>Repair needed</option><option>Other</option><option>Clean</option></select></label><label>Repair notes<textarea name="notes" rows="5" maxlength="2000" required placeholder="Describe the inspection or repair request"></textarea></label><button class="button button-small">Send request</button></form>`;
  section.querySelector("[data-request-repair]").addEventListener("click", () => { const form = section.querySelector(".direct-repair"); form.hidden = !form.hidden; });
  section.querySelector(".direct-repair").addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    try {
      await api.createTechnicianRepairRequest({ carId:data.get("carId"), issueType:data.get("issueType"), notes:data.get("notes") });
      notice("Repair request sent to Manager for approval.");
      form.reset(); form.hidden = true; await load();
    } catch (error) { notice(error.message, true); }
  });
}

try {
  const user = await api.loadCurrentUser();
  if (!user) location.replace("/login");
  else if (!allowed.includes(user.role)) location.replace("/homepage");
  else {
    await renderNavigation(user);
    const initials = user.name?.trim().split(/\s+/).map((part) => part[0]).slice(-2).join("").toUpperCase() || "V";
    document.querySelector(".tech-sidebar-bottom").innerHTML = `<span class="tech-avatar" aria-hidden="true">${esc(user.role.slice(0, 1))}</span><span><strong>${esc(user.role)}</strong></span>`;
    const selector = document.querySelector(".tech-inbox-head select");
    selector.insertAdjacentHTML("beforeend", "<option>Other</option><option>Clean</option>");
    selector.addEventListener("change", () => { filter = selector.value; selected = filtered()[0] || null; renderList(); renderDetails(); });
    const technicianTabs = [...document.querySelectorAll("[data-technician-tab]")];
    technicianTabs.forEach((tab, index) => {
      const tabName = tab.dataset.technicianTab;
      setSidebarIcon(tab, tabName === "Inbox" ? "inbox" : tabName === "In progress" ? "maintenance" : "report");
      tab.addEventListener("click", (event) => {
        event.preventDefault();
        mailboxView = tabName;
        technicianTabs.forEach((item) => {
          const isSelected = item === tab;
          item.classList.toggle("active", isSelected);
          item.setAttribute("aria-selected", String(isSelected));
          item.tabIndex = isSelected ? 0 : -1;
        });
        document.querySelector("#technician-reports-panel").setAttribute("aria-labelledby", tab.id);
        selected = filtered()[0] || null;
        renderList(); renderDetails();
      });
      tab.addEventListener("keydown", (event) => {
        if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
        event.preventDefault();
        const nextIndex = event.key === "Home" ? 0 : event.key === "End" ? technicianTabs.length - 1 : (index + (event.key === "ArrowDown" ? 1 : -1) + technicianTabs.length) % technicianTabs.length;
        technicianTabs[nextIndex].focus();
        technicianTabs[nextIndex].click();
      });
    });
    const topbarUser = document.querySelector(".workflow-user");
    if (topbarUser) {
      topbarUser.innerHTML = `<span class="tech-avatar" aria-hidden="true">${esc(initials)}</span><span><strong>${esc(user.name)}</strong><small>${esc(user.role)}</small></span>`;
    }
    await load();
    startLiveRefresh(load);
  }
} catch (error) { notice(error.message, true); }
