import { api } from "/api.js";

const allowed = ["STAFF", "ADMIN", "MANAGER"];
const esc = (value = "") => String(value).replace(/[&<>"']/g, (c) => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c]));
const date = (value) => new Date(value).toLocaleString([], { dateStyle:"medium", timeStyle:"short" });
const isReturnDue = (value) => new Date(value).setHours(0, 0, 0, 0) <= new Date().setHours(0, 0, 0, 0);
const THEME_KEY = "velora-theme";
const themeIcon = (dark) => dark
  ? '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>'
  : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 15.2A8.4 8.4 0 0 1 8.8 4 8.5 8.5 0 1 0 20 15.2Z"/></svg>';
let rentals = [];
let selected = null;
let view = "All";

function message(text, error = false) {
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
  if (["STAFF", "MANAGER", "ADMIN"].includes(user.role)) links.push(["/staff.html", "Staff desk"]);
  if (["TECHNICIAN", "MANAGER", "ADMIN"].includes(user.role)) links.push(["/technician.html", "Technician inbox"]);
  if (["MANAGER", "ADMIN"].includes(user.role)) links.push(["/manager.html", "Manager inbox"]);
  if (user.role === "ADMIN") {
    try { links.push([await api.getAdminDashboardPath(), "Admin dashboard"]); }
    catch (error) { message(error.message, true); }
  }
  document.querySelector(".workflow-nav").innerHTML = links.map(([href, label]) => `<a class="${href === "/staff.html" ? "is-active" : ""}" href="${esc(href)}">${esc(label)}</a>`).join("");
  document.querySelector(".mobile-menu").addEventListener("click", () => document.querySelector(".workflow-nav").classList.toggle("is-open"));
}

function renderList() {
  const query = (document.querySelector(".staff-search input")?.value || "").toLowerCase();
  const counts = {
    All: rentals.length,
    Pickup: rentals.filter((r) => r.status === "Confirmed" && !r.pickupConfirmedAt).length,
    "On rent": rentals.filter((r) => r.status === "Confirmed" && r.pickupConfirmedAt && !r.returnedConfirmedAt).length,
    Return: rentals.filter((r) => r.status === "Confirmed" && r.pickupConfirmedAt && isReturnDue(r.end)).length,
  };
  const filtered = rentals.filter((r) => {
    const matchesSearch = `${r.fullName} ${r.id} ${r.carModel}`.toLowerCase().includes(query);
    const matchesView = view === "All" || (view === "Pickup" && r.status === "Confirmed" && !r.pickupConfirmedAt) || (view === "On rent" && r.status === "Confirmed" && r.pickupConfirmedAt && !r.returnedConfirmedAt) || (view === "Return" && r.status === "Confirmed" && r.pickupConfirmedAt && isReturnDue(r.end));
    return matchesSearch && matchesView;
  });
  document.querySelectorAll(".staff-filters button").forEach((button) => {
    button.classList.toggle("selected", button.dataset.view === view);
    const count = button.querySelector("b");
    if (count) count.textContent = String(counts[button.dataset.view] ?? 0);
  });
  document.querySelector(".reservation-list").innerHTML = filtered.map((r) => `<button class="reservation-row ${selected?.id === r.id ? "selected" : ""}" data-rental="${esc(r.id)}"><span class="row-avatar sage">${esc(r.fullName.split(/\s+/).map((p) => p[0]).slice(-2).join(""))}</span><span class="row-main"><strong>${esc(r.fullName)}</strong><small>${esc(r.id)} · ${esc(r.carModel)}</small></span><span class="row-time"><strong>${date(r.start)}</strong><small>${r.returnedConfirmedAt ? "Returned" : r.pickupConfirmedAt ? "On rent" : "Pickup"}</small></span><span class="status-pill status-${r.status.toLowerCase()}">${esc(r.status)}</span></button>`).join("") || "<p class='staff-empty'>No matching reservations.</p>";
  document.querySelectorAll(".reservation-row").forEach((button) => button.addEventListener("click", () => { selected = rentals.find((r) => r.id === button.dataset.rental); renderList(); renderDetails(); }));
  const today = new Date().toDateString();
  document.querySelectorAll(".staff-stats article").forEach((card, index) => {
    const count = [
      rentals.filter((r) => r.status === "Confirmed" && !r.pickupConfirmedAt && new Date(r.start).toDateString() === today).length,
      rentals.filter((r) => r.status === "Confirmed" && r.pickupConfirmedAt && new Date(r.end).toDateString() === today).length,
      rentals.filter((r) => r.status === "Completed").length,
    ][index];
    card.querySelector("strong").textContent = String(count);
  });
}

function renderDetails() {
  const panel = document.querySelector(".staff-detail");
  if (!selected) { panel.innerHTML = "<p>Select a reservation to view details.</p>"; return; }
  const r = selected;
  const canReport = r.status === "Completed" || (r.status === "Confirmed" && r.pickupConfirmedAt);
  panel.innerHTML = `<div class="detail-top"><div><span class="eyebrow">Reservation · ${esc(r.id)}</span><h2>${esc(r.fullName)}</h2><p>${esc(r.email)} · ${esc(r.phone)}</p></div><span class="status-pill status-${r.status.toLowerCase()}">${esc(r.status)}</span></div><div class="staff-car"><div class="staff-car-art car-sage"><span>🚘</span></div><div><small>Reserved vehicle</small><strong>${esc(r.carModel)}</strong><span>${esc(r.plate)} · Parking ${esc(r.parkingArea)}</span></div></div><div class="staff-section-title"><h3>Reservation details</h3><span>${esc(r.transactionId)}</span></div><dl class="staff-details"><div><dt>Pickup</dt><dd>${date(r.start)}</dd></div><div><dt>Return</dt><dd>${date(r.end)}</dd></div><div><dt>Payment</dt><dd>${esc(r.paymentMethod)} · ${esc(r.paymentStatus || r.paymentTiming)}</dd></div><div><dt>Total</dt><dd>${Number(r.total).toLocaleString()} ₫</dd></div><div><dt>Driver license</dt><dd>${esc(r.driverLicenseId)} · ${esc(r.driverClass)}</dd></div><div><dt>Address</dt><dd>${esc(r.address)}</dd></div></dl><div class="staff-actions">${r.status === "Confirmed" && !r.pickupConfirmedAt ? `<button class="button button-dark" data-action="pickup">Confirm pickup</button>` : ""}${r.status === "Confirmed" && r.pickupConfirmedAt ? `<button class="button button-dark" data-action="return">Confirm return</button>` : ""}${r.status === "Confirmed" ? `<button class="button button-outline" data-action="cancel">Cancel reservation</button>` : ""}</div>${canReport ? `<form class="maintenance-box" data-completed="${r.status === "Completed"}"><div><span class="eyebrow">Return handoff</span><h3>Report maintenance</h3><p>Submit a missing part or repair to the technician inbox.</p></div><label>Issue type<select name="issueType"><option>Missing parts</option><option>Repair needed</option></select></label><label>Notes<textarea name="notes" required maxlength="2000" rows="3" placeholder="Describe the issue"></textarea></label><button class="button button-small">${r.status === "Completed" ? "Send to technician" : "Confirm return and send report"}</button></form>` : ""}`;
  panel.querySelectorAll("[data-action]").forEach((button) => button.addEventListener("click", () => act(button.dataset.action)));
  panel.querySelector(".maintenance-box")?.addEventListener("submit", async (event) => { event.preventDefault(); await act(event.currentTarget.dataset.completed === "true" ? "report-only" : "return-report", new FormData(event.currentTarget)); });
}

async function act(action, formData) {
  try {
    if (action === "pickup") await api.confirmRentalPickup(selected.id);
    if (action === "return" && !confirm("Confirm the customer returned this car?")) return;
    if (action === "return" || action === "return-report") {
      if (action === "return-report" && !confirm("Confirm return and send this maintenance report?")) return;
      await api.confirmRentalReturn(selected.id);
      if (action === "return-report") await api.createMaintenanceReport({ rentalId:selected.id, issueType:formData.get("issueType"), notes:formData.get("notes") });
    }
    if (action === "report-only") await api.createMaintenanceReport({ rentalId:selected.id, issueType:formData.get("issueType"), notes:formData.get("notes") });
    if (action === "cancel") { if (!confirm("Cancel this reservation?")) return; await api.cancelRental(selected.id); }
    await load();
    message(["return-report", "report-only"].includes(action) ? "Return confirmed. Request sent to Manager for approval." : "Reservation updated.");
  } catch (error) { message(error.message, true); }
}

async function load() {
  rentals = await api.getStaffRentals();
  selected = rentals.find((r) => r.id === selected?.id) || rentals[0] || null;
  renderList(); renderDetails();
}

try {
  const user = await api.loadCurrentUser();
  if (!user) location.replace("/login");
  else if (!allowed.includes(user.role)) location.replace("/homepage");
  else {
    await renderNavigation(user);
    document.querySelector(".staff-user").innerHTML = `<span class="staff-avatar">${esc(user.name?.split(/\s+/).map((p) => p[0]).slice(-2).join(""))}</span><span><strong>${esc(user.name)}</strong><small>${esc(user.role)}</small></span>`;
    document.querySelector(".staff-search input").addEventListener("input", renderList);
    document.querySelectorAll(".staff-filters button").forEach((button) => {
      const tab = button.textContent.trim().replace(/\s+\d+$/, "");
      button.dataset.view = tab;
      button.addEventListener("click", () => { view = tab; renderList(); });
    });
    await load();
  }
} catch (error) { message(error.message, true); }


