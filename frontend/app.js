import {
  api
} from "/api.js";
import {
  startLiveRefresh
} from "/liveRefresh.js";

// App state and constants
const app = document.querySelector("#app");
const modalRoot = document.querySelector("#modal-root");
const toastRoot = document.querySelector("#toast-root");
const THEME_KEY = "velora-theme";

let adminRefreshTimer = null;
let feedbackRefreshStop = null;
let carFilterTimer = null;
let carFilterRequest = 0;
let accountHistoryRequest = 0;

// Shared icons and navigation
const icons = {
  arrow: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h13m-5-5 5 5-5 5"/></svg>',
  calendar: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3v3m10-3v3M4.5 9.5h15M6 5h12a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z"/></svg>',
  chevron: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m7 9 5 5 5-5"/></svg>',
  close: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m7 7 10 10M17 7 7 17"/></svg>',
  moon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 15.2A8.4 8.4 0 0 1 8.8 4 8.5 8.5 0 1 0 20 15.2Z"/></svg>',
  sun: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
  shield: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 20 6v5c0 5-3.3 8.5-8 10-4.7-1.5-8-5-8-10V6l8-3Z"/><path d="m8.5 12 2.3 2.3 4.7-4.8"/></svg>',
  spark: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 2 1.8 6.2L20 10l-6.2 1.8L12 18l-1.8-6.2L4 10l6.2-1.8L12 2Zm7 15 .7 2.3L22 20l-2.3.7L19 23l-.7-2.3L16 20l2.3-.7L19 17Z"/></svg>',
  user: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="3.5"/><path d="M5 20c.8-3.4 3.1-5 7-5s6.2 1.6 7 5"/></svg>',
  logout: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 5H6a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h4m5-4 4-3-4-3m4 3H9"/></svg>',
  menu: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>',
  car: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 15 1.5-5h11L19 15v4H5v-4Zm2-5 1.5-3h7L17 10M7 19v2m10-2v2M4 15h16"/><circle cx="7.5" cy="15.5" r="1"/><circle cx="16.5" cy="15.5" r="1"/></svg>',
  check: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 4 4L19 6"/></svg>',
  search: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 4.5 4.5"/></svg>',
  plus: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
};

const navItems = [
  ["/homepage", "Overview"],
  ["/rentalform", "Rent a car"],
  ["/rentaldetails", "My reservation"],
];

// Shared formatting, routing, and theme helpers
function escapeHtml(value = "") {
  return String(value).replace(
      /[&<>'"]/g,
      (character) =>
          ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            "'": "&#39;",
            '"': "&quot;"
          })[
              character
              ],
  );
}

function formatMoney(value) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "VND",
    maximumFractionDigits: 0,
  })
      .format(value || 0)
      .replace("₫", "₫");
}

function formatDate(value, withTime = false) {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    ...(withTime ? {
      hour: "2-digit",
      minute: "2-digit"
    } : {}),
  }).format(date);
}

function formatReservationDate(value) {
  if (!value) return "-";
  const match = String(value).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (match) return `${match[3]}/${match[2]}/${match[1]}`;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? String(value) : new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "UTC" }).format(date);
}

function todayDateInput() {
  const date = new Date();
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 10);
}

function localTimeZone() {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || "local time";
}

function currentPath() {
  const path = window.location.pathname.replace(/\/$/, "");
  return path || "/homepage";
}

function theme() {
  return localStorage.getItem(THEME_KEY) || "light";
}

function setTheme(nextTheme) {
  document.documentElement.dataset.theme = nextTheme;
  localStorage.setItem(THEME_KEY, nextTheme);
}

function showToast(message, type = "info") {
  const toast = document.createElement("div");
  toast.className = `toast toast-${type}`;
  toast.setAttribute("role", type === "error" ? "alert" : "status");
  toast.setAttribute("aria-live", type === "error" ? "assertive" : "polite");
  toast.innerHTML = `<span class="toast-dot"></span><span>${escapeHtml(message)}</span>`;
  toastRoot.append(toast);
  window.setTimeout(() => toast.remove(), 3600);
}

function routeTo(path, {
  scrollToTop = true
} = {}) {
  modalRoot.hidden = true;
  modalRoot.innerHTML = "";
  window.history.pushState({}, "", path);
  render();
  if (scrollToTop) window.scrollTo({
    top: 0,
    behavior: "smooth"
  });
}

// Shared page layouts
function shell(content, activePath = "/homepage") {
  const user = api.getCurrentUser();
  const isAdmin = user?.role === "ADMIN";
  const isDark = theme() === "dark";
  return `
    <div class="app-shell">
      <header class="topbar">
        <a class="brand" href="/homepage" data-route="/homepage" aria-label="Velora home">
          <span class="brand-mark">V</span>
          <span>
            <strong>velora</strong>
            <small>CAR RENTAL</small>
          </span>
        </a>
        <button class="mobile-menu" data-action="toggle-menu" aria-label="Open navigation">${icons.menu}</button>
        <nav class="main-nav" id="main-nav">
          ${navItems
      .map(
          ([path, label]) =>
              `<a class="${activePath === path ? "is-active" : ""}" href="${path}" data-route="${path}">${label}</a>`,
      )
      .join("")}
          ${
      user?.role === "USER"
          ? `<a class="${activePath === "/feedback" ? "is-active" : ""}" href="/feedback" data-route="/feedback">Feedback &amp; reviews</a>`
          : ""
  }
          ${["STAFF", "MANAGER", "ADMIN"].includes(user?.role) ? '<a href="/staff">Staff desk</a>' : ""}
          ${["TECHNICIAN", "MANAGER", "ADMIN"].includes(user?.role) ? '<a href="/technician">Technician inbox</a>' : ""}
          ${["MANAGER", "ADMIN"].includes(user?.role) ? '<a href="/manager">Manager inbox</a>' : ""}
          ${
      isAdmin && window.__adminDashboardPath
          ? `<a class="${activePath === window.__adminDashboardPath ? "is-active" : ""}" href="${window.__adminDashboardPath}" data-route="${window.__adminDashboardPath}">Admin dashboard</a>`
          : ""
  }
        </nav>
        <div class="topbar-actions">
          <button class="icon-button theme-toggle" data-action="toggle-theme" aria-label="Switch theme">${isDark ? icons.sun : icons.moon}</button>
          ${
      user
          ? `<button class="avatar-button" data-action="profile-menu" aria-label="Open account menu">
                  <span>${escapeHtml((user.name || "V").slice(0, 1).toUpperCase())}</span>
                  <span class="avatar-name">${escapeHtml(user.name)}</span>
                  ${icons.chevron}
                </button>`
          : `<a class="button button-small button-outline" href="/login" data-route="/login">Log in</a>
                 <a class="button button-small" href="/registration" data-route="/registration">Get started ${icons.arrow}</a>`
  }
        </div>
      </header>
      <main>${content}</main>
      <footer class="site-footer">
        <div>
          <a class="brand footer-brand" href="/homepage" data-route="/homepage">
            <span class="brand-mark">V</span>
            <span>
              <strong>velora</strong>
              <small>CAR RENTAL</small>
            </span>
          </a>
          <p>Thoughtful rides for the moments that matter.</p>
        </div>
        <div class="footer-links">
          <a href="/rentalform" data-route="/rentalform">Book a car</a>
          <a href="/cardetails" data-route="/cardetails">Fleet availability</a>
          <a href="/rentaldetails" data-route="/rentaldetails">Your reservation</a>
        </div>
        <span class="footer-note">Frontend prototype · Backend-ready</span>
      </footer>
    </div>`;
}

function authShell(content) {
  const isDark = theme() === "dark";
  return `
    <div class="auth-layout">
      <div class="auth-visual">
        <a class="brand brand-light" href="/homepage" data-route="/homepage">
          <span class="brand-mark">V</span>
          <span>
            <strong>velora</strong>
            <small>CAR RENTAL</small>
          </span>
        </a>
        <div class="auth-visual-copy">
          <span class="eyebrow light-eyebrow">Move with intention</span>
          <h1>Every trip starts with a better kind of <em>freedom.</em></h1>
          <p>Clean cars, simple booking, and a human touch at every turn.</p>
          <div class="auth-quote">
            <span class="quote-mark">“</span>
            <p>Everything felt calm from pickup to drop-off.</p>
            <small>— Minh Anh, Velora member</small>
          </div>
        </div>
      </div>
      <div class="auth-panel">
        <div class="auth-panel-top">
          <button class="icon-button theme-toggle" data-action="toggle-theme" aria-label="Switch theme">${isDark ? icons.sun : icons.moon}</button>
          <a href="/homepage" data-route="/homepage">Back to home ${icons.arrow}</a>
        </div>
        ${content}
      </div>
    </div>`;
}

function carTypeOptions(types, selectedType = "ALL") {
  const options = new Set((types || []).filter(Boolean));
  if (selectedType !== "ALL") options.add(selectedType);
  return [...options]
      .sort((left, right) => left.localeCompare(right))
      .map((type) => `<option value="${escapeHtml(type)}" ${type === selectedType ? "selected" : ""}>${escapeHtml(type)}</option>`)
      .join("");
}

// Customer-facing page rendering
function renderHome() {
  return shell(
      `
      <section class="hero-section section-wrap">
        <div class="hero-copy">
          <span class="eyebrow">Car rental, considered</span>
          <h1>Go further.<br /><em>Feel at home.</em></h1>
          <p class="hero-lede">
            Reliable cars for spontaneous escapes, focused work trips, and every plan in between.
          </p>
          <div class="hero-actions">
            <a class="button" href="/rentalform" data-route="/rentalform">
              Find your ride ${icons.arrow}
            </a>
            <a class="text-link" href="/cardetails" data-route="/cardetails">
              Explore the fleet <span>↗</span>
            </a>
          </div>
        </div>
        <div class="hero-art">
          <div class="hero-orbit orbit-one"></div>
          <div class="hero-orbit orbit-two"></div>
          <div class="hero-car-card">
            <div class="hero-car-top">
              <span>FEATURED TODAY</span>
              <span>01 / 04</span>
            </div>
            <div class="car-illustration hero-illustration car-sage">
              <div class="car-surface"></div>
              <div class="car-body">
                <span class="car-window"></span>
                <span class="car-window car-window-right"></span>
                <i class="wheel wheel-left"></i>
                <i class="wheel wheel-right"></i>
              </div>
            </div>
            <div class="hero-car-footer">
              <div>
                <small>AVAILABLE NOW</small>
                <h3>Toyota Corolla Cross</h3>
              </div>
              <span class="arrow-round">${icons.arrow}</span>
            </div>
          </div>
          <span class="floating-note note-one">
            ${icons.shield}
            <span><strong>Inspected</strong><small>before every ride</small></span>
          </span>
          <span class="floating-note note-two">
            ${icons.spark}
            <span><strong>Flexible</strong><small>pickup locations</small></span>
          </span>
        </div>
      </section>
      <section class="quick-search section-wrap">
        <div class="quick-search-label">
          <span class="eyebrow">Start here</span>
          <strong>Find your next drive</strong>
        </div>
        <form id="quick-search-form" class="search-form">
          <label>
            <span>Pickup location</span>
            <select name="area">
              <option value="ALL">All parking areas</option>
              ${Array.from(
          { length: 20 },
          (_, index) => `<option value="A${index + 1}">Parking A${index + 1}</option>`,
      ).join("")}
            </select>
          </label>
          <label>
            <span>Pickup date</span>
            <input type="date" name="date" value="${todayDateInput()}" />
          </label>
          <label>
            <span>Car type</span>
            <select name="type">
              <option value="ALL">Any type</option>
              <option>SUV</option>
              <option>Sedan</option>
              <option>MPV</option>
              <option>Electric SUV</option>
              <option>Hatchback</option>
              <option>Pickup</option>
            </select>
          </label>
          <button class="button button-dark" type="submit">Search cars ${icons.arrow}</button>
        </form>
      </section>
      <section class="section-wrap intro-section">
        <div class="section-heading">
          <span class="eyebrow">Why Velora</span>
          <h2>Good journeys are made<br />of little details.</h2>
        </div>
        <div class="intro-grid">
          <article class="feature-card feature-card-dark">
            <div class="feature-number">01</div>
            <div class="feature-icon">${icons.shield}</div>
            <h3>Ready when you are</h3>
            <p>Every car is checked, cleaned, and prepared before your pickup window.</p>
            <button class="card-link" type="button" data-action="open-car-table">See availability ${icons.arrow}</button>
          </article>
          <article class="feature-card">
            <div class="feature-number">02</div>
            <div class="feature-icon feature-icon-soft">${icons.calendar}</div>
            <h3>Booking made easy</h3>
            <p>Choose a car, confirm your time, and keep your whole trip in one place.</p>
            <a class="card-link" href="/rentalform" data-route="/rentalform">Start a booking ${icons.arrow}</a>
          </article>
          <article class="feature-card feature-card-accent">
            <div class="feature-number">03</div>
            <div class="feature-icon">${icons.spark}</div>
            <h3>Support that feels human</h3>
            <p>Need a change? Our simple rental details view keeps the next step clear.</p>
            <a class="card-link" href="/rentaldetails" data-route="/rentaldetails">View your trip ${icons.arrow}</a>
          </article>
        </div>
      </section>
      <section class="section-wrap fleet-preview">
        <div class="section-heading heading-row">
          <div>
            <span class="eyebrow">A considered fleet</span>
            <h2>Pick the feeling<br />for your trip.</h2>
          </div>
          <a class="text-link" href="/cardetails" data-route="/cardetails">View all cars <span>↗</span></a>
        </div>
        <div class="fleet-grid">
          ${fleetCard("Toyota Corolla Cross", "SUV · Hybrid", "980k", "sage", "CAR-001")}
          ${fleetCard("Honda City RS", "Sedan · Automatic", "720k", "coral", "CAR-003")}
          ${fleetCard("VinFast VF 8", "Electric SUV", "1.45m", "violet", "CAR-005")}
        </div>
      </section>
      <section class="statement-section">
        <div class="statement-inner">
          <span class="eyebrow light-eyebrow">For the road ahead</span>
          <h2>A car should make the day<br /><em>feel lighter.</em></h2>
          <a class="button button-light" href="/rentalform" data-route="/rentalform">Make a plan ${icons.arrow}</a>
        </div>
      </section>
`,
      "/homepage",
  );
}

// Feedback and account history
async function renderCustomerFeedback() {
  const user = api.getCurrentUser();
  if (!user) {
    return shell(
        `<section class="empty-state section-wrap">
          <span class="eyebrow">Customer support</span>
          <h1>Sign in to send a report.</h1>
          <p>Your feedback is tied securely to your account.</p>
          <a class="button" href="/login" data-route="/login">Log in ${icons.arrow}</a>
        </section>`,
        "/feedback",
    );
  }
  if (user.role !== "USER") {
    return shell(
        `
        <section class="empty-state section-wrap">
          <span class="eyebrow">Customer support</span>
          <h1>This page is for customer accounts.</h1>
          <a class="button" href="/homepage" data-route="/homepage">Back to overview ${icons.arrow}</a>
        </section>`,
        "/feedback",
    );
  }

  let reports;
  try {
    reports = await api.getMyFeedback();
  } catch (error) {
    return shell(
        `
        <section class="empty-state section-wrap">
          <span class="eyebrow">Customer support</span>
          <h1>Reports are unavailable.</h1>
          <p>${escapeHtml(error.message)}</p>
        </section>`,
        "/feedback",
    );
  }

  const reportHistory = renderCustomerFeedbackHistory(reports);

  return shell(
      `
      <section class="page-hero section-wrap compact-page-hero">
        <div>
          <span class="eyebrow">We’re listening</span>
          <h1>Share a review<br /><em>or report an issue.</em></h1>
          <p>Tell our team about your experience or a problem. Staff will respond here, and your report history stays in your account.</p>
        </div>
        <div class="page-hero-mark">${icons.user}</div>
      </section>
      <section class="section-wrap feedback-page-grid">
        <article class="feedback-form-panel">
          <span class="eyebrow">Customer feedback</span>
          <h2>How was your experience?</h2>
          <form id="customer-feedback-form" class="stack-form">
            <label>
              Topic
              <select name="category" required>
                <option value="" disabled selected>Select a topic</option>
                <option>Booking support</option>
                <option>Vehicle condition</option>
                <option>Pickup or return</option>
                <option>Payment</option>
                <option>Staff service</option>
                <option>Other</option>
              </select>
            </label>
            <label>
              Your review or message
              <textarea name="message" rows="6" maxlength="2000" placeholder="Share your feedback or describe an issue..." required></textarea>
              <small>Up to 2,000 characters. Please don’t include payment card details.</small>
            </label>
            <button class="button button-dark" type="submit">Send feedback ${icons.arrow}</button>
          </form>
        </article>
        <section class="feedback-history">
          <div class="section-heading">
            <span class="eyebrow">Your updates</span>
            <h2>Submitted feedback</h2>
          </div>
          <div class="feedback-history-list">${reportHistory}</div>
        </section>
      </section>`,
      "/feedback",
  );
}

function renderCustomerFeedbackHistory(reports) {
  return reports.map((report) => {
    const replies = (report.replies ?? []).map((reply) => {
      const author = reply.author_role === "USER" ? "You" : `Support · ${escapeHtml(reply.author_name)}`;
      const direction = reply.author_role === "USER" ? "chat-bubble--outgoing" : "chat-bubble--incoming";
      return `
        <article class="feedback-reply chat-bubble ${direction}">
          <strong>${author}</strong>
          <p>${escapeHtml(reply.message)}</p>
          <small>${escapeHtml(formatDate(reply.created_at, true))}</small>
        </article>`;
    }).join("");
    const resolved = report.status === "Resolved";
    const replyForm = resolved ?
        `<p class="feedback-pending-reply feedback-chat-closed" role="status">This conversation is closed because the report is resolved.</p>` :
        `
        <form
          class="feedback-reply-form customer-feedback-reply-form"
          data-customer-feedback-reply="${escapeHtml(report.id)}"
        >
          <label>
            Message support
            <textarea name="message" rows="3" maxlength="2000" placeholder="Write a message to our support team..." required></textarea>
          </label>
          <button class="button button-small button-outline" type="submit">Send message</button>
        </form>`;
    const conversation = `
      <div class="feedback-replies chat-transcript" aria-label="Conversation">
        <strong>Conversation</strong>
        <article class="feedback-reply chat-bubble chat-bubble--outgoing">
          <strong>You</strong>
          <p>${escapeHtml(report.message)}</p>
          <small>${escapeHtml(formatDate(report.created_at, true))}</small>
        </article>
        ${replies}
      </div>`;
    return `
      <article class="feedback-history-card">
        <div>
          <span class="feedback-category">${escapeHtml(report.category)}</span>
          <span class="feedback-status feedback-status-${escapeHtml(report.status.toLowerCase().replace(/[^a-z]+/g, "-"))}">${escapeHtml(report.status)}</span>
        </div>
        ${conversation}
        ${replyForm}
      </article>`;
  }).join("") || "<p class='feedback-empty'>Your submitted reports will appear here.</p>";
}

function renderAccountRentalHistory(rentals) {
  if (!rentals.length) return "<p class='account-history-empty'>No reservations have been made yet.</p>";
  return rentals.map((rental) => `
    <details class="account-history-card account-rental-history-card">
      <summary>
        <div class="account-history-card-head">
          <strong>${escapeHtml(rental.id)}</strong>
          <span class="status-pill status-${escapeHtml(rental.status.toLowerCase())}">${escapeHtml(rental.status)}</span>
          <span class="status-pill status-${escapeHtml((rental.paymentStatus || "Pending").toLowerCase())}">${escapeHtml(rental.paymentStatus || "Pending")}</span>
        </div>
        <p>${escapeHtml(rental.carModel || rental.carId)}</p>
        <small>${escapeHtml(formatReservationDate(rental.start))} – ${escapeHtml(formatReservationDate(rental.end))}</small>
        <span class="account-history-expand-label">View reservation details</span>
      </summary>
      <dl class="account-rental-details">
        <div>
          <dt>Vehicle</dt>
          <dd>${escapeHtml(rental.carModel || rental.carId)} · ${escapeHtml(rental.carId)}</dd>
        </div>
        <div>
          <dt>Pickup</dt>
          <dd>${escapeHtml(formatReservationDate(rental.start))}${rental.pickupArea ? ` · ${escapeHtml(rental.pickupArea)}` : ""}</dd>
        </div>
        <div>
          <dt>Return</dt>
          <dd>${escapeHtml(formatReservationDate(rental.end))}${rental.returnArea ? ` · ${escapeHtml(rental.returnArea)}` : ""}</dd>
        </div>
        <div>
          <dt>Transaction</dt>
          <dd>${escapeHtml(rental.transactionId || "Not available")}</dd>
        </div>
        <div>
          <dt>Payment</dt>
          <dd>${escapeHtml(rental.paymentMethod || "Not available")}${rental.paymentTiming ? ` · ${escapeHtml(rental.paymentTiming)}` : ""}</dd>
        </div>
        <div>
          <dt>Total</dt>
          <dd>${formatMoney(rental.total)}</dd>
        </div>
        <div>
          <dt>Driver</dt>
          <dd>${escapeHtml(rental.fullName || "Not available")}${rental.driverClass ? ` · ${escapeHtml(rental.driverClass)}` : ""}</dd>
        </div>
        <div>
          <dt>Driver license</dt>
          <dd>${escapeHtml(rental.driverLicenseId || "Not available")}</dd>
        </div>
      </dl>
    </details>`).join("");
}

function renderAccountFeedbackHistory(reports) {
  if (!reports.length) return "<p class='account-history-empty'>No customer feedback has been submitted yet.</p>";
  return reports.map((report) => {
    const latestReply = report.replies?.at(-1);
    return `
      <article class="account-history-card">
        <div class="account-history-card-head">
          <strong>${escapeHtml(report.category)}</strong>
          <span class="feedback-status feedback-status-${escapeHtml(report.status.toLowerCase().replace(/[^a-z]+/g, "-"))}">${escapeHtml(report.status)}</span>
        </div>
        <p>${escapeHtml(report.message)}</p>
        <small>Submitted ${escapeHtml(formatDate(report.created_at, true))}</small>
        ${latestReply ? `<small class="account-history-reply">Latest reply: ${escapeHtml(latestReply.message)}</small>` : ""}
      </article>`;
  }).join("");
}

function renderAccountHistory(rentalsResult, feedbackResult) {
  const reservations = rentalsResult.status === "fulfilled" ?
      renderAccountRentalHistory(rentalsResult.value) :
      `<p class="account-history-error">Reservation history is unavailable: ${escapeHtml(rentalsResult.reason.message)}</p>`;
  const feedback = feedbackResult.status === "fulfilled" ?
      renderAccountFeedbackHistory(feedbackResult.value) :
      `<p class="account-history-error">Feedback history is unavailable: ${escapeHtml(feedbackResult.reason.message)}</p>`;
  return `
    <section class="account-history-section">
      <div class="account-history-section-head">
        <h3>Reservation history</h3>
        <span>${rentalsResult.status === "fulfilled" ? rentalsResult.value.length : "—"}</span>
      </div>
      <div class="account-history-list">${reservations}</div>
    </section>
    <section class="account-history-section">
      <div class="account-history-section-head">
        <h3>Customer feedback</h3>
        <a href="/feedback" data-route="/feedback">View all</a>
      </div>
      <div class="account-history-list">${feedback}</div>
    </section>`;
}

async function openProfileMenu() {
  const user = api.getCurrentUser();
  const requestId = ++accountHistoryRequest;
  const customer = user?.role === "USER";
  const historyContent = customer ?
      `<div id="account-history-content" class="account-history-content"><p class="account-history-empty">Loading your history…</p></div><a class="button button-outline button-full" href="/rentaldetails" data-route="/rentaldetails">View active reservation ${icons.arrow}</a><a class="button button-outline button-full" href="/feedback" data-route="/feedback">Open feedback &amp; reviews ${icons.arrow}</a>` :
      `<a class="button button-full" href="/rentaldetails" data-route="/rentaldetails">View my reservation ${icons.arrow}</a>`;
  renderModal(
      "Your account",
      `<div class="profile-modal"><div class="profile-modal-avatar">${escapeHtml((user?.name || "V").slice(0, 1).toUpperCase())}</div><h3>${escapeHtml(user?.name || "Velora member")}</h3><p>${escapeHtml(user?.email || "")}</p>${historyContent}<button class="button button-outline button-full" data-action="logout">Log out ${icons.logout}</button></div>`,
      customer,
  );
  if (!customer) return;

  const [rentalsResult, feedbackResult] = await Promise.allSettled([
    api.getMyRentalHistory(),
    api.getMyFeedback(),
  ]);
  if (requestId !== accountHistoryRequest) return;
  const history = modalRoot.querySelector("#account-history-content");
  if (history) history.innerHTML = renderAccountHistory(rentalsResult, feedbackResult);
}

async function refreshCustomerFeedbackHistory() {
  const history = document.querySelector(".feedback-history-list");
  if (!history) return;
  const reports = await api.getMyFeedback();
  if (history.isConnected) history.innerHTML = renderCustomerFeedbackHistory(reports);
}

function startCustomerFeedbackRefresh() {
  if (feedbackRefreshStop) feedbackRefreshStop();
  feedbackRefreshStop = startLiveRefresh(refreshCustomerFeedbackHistory, {
    pauseWhileEditing: false
  });
}

function fleetCard(name, details, price, accent, carId) {
  return `
    <article class="fleet-card">
      <div class="fleet-card-top">
        <span class="status-pill status-available">Available</span>
        <button class="icon-button mini" data-action="open-car" data-car-id="${carId}" aria-label="View ${escapeHtml(name)}">
          ${icons.arrow}
        </button>
      </div>
      <div class="car-illustration car-${accent}">
        <div class="car-surface"></div>
        <div class="car-body">
          <span class="car-window"></span>
          <span class="car-window car-window-right"></span>
          <i class="wheel wheel-left"></i>
          <i class="wheel wheel-right"></i>
        </div>
      </div>
      <div class="fleet-info">
        <div>
          <h3>${escapeHtml(name)}</h3>
          <p>${escapeHtml(details)}</p>
        </div>
        <strong>${price}<small>/ day</small></strong>
      </div>
    </article>`;
}

// Authentication and rental page rendering
function renderLogin() {
  return authShell(
      `
      <div class="auth-form-wrap">
        <span class="eyebrow">Welcome back</span>
        <h2>Log in to your<br /><em>next good trip.</em></h2>
        <p class="auth-intro">Access your reservations, payments, and saved details.</p>
        <form id="login-form" class="stack-form">
          <label>
            Email address
            <input type="email" name="email" placeholder="you@example.com" autocomplete="email" required />
          </label>
          <label>
            Password
            <div class="password-field">
              <input type="password" name="password" placeholder="Enter your password" autocomplete="current-password" required />
              <button type="button" data-action="toggle-password" aria-label="Show password">Show</button>
            </div>
          </label>
          <div class="form-meta">
            <label class="checkbox-label">
              <input type="checkbox" name="remember" checked />
              <span>Keep me signed in</span>
            </label>
            <a href="/registration" data-route="/registration">Create an account</a>
          </div>
          <button class="button button-dark button-full" type="submit">Log in ${icons.arrow}</button>
        </form>
        <div class="demo-hint">
          <strong>Demo access</strong>
          <span>Admin: admin@velora.test / demo_admin</span>
          <span>Customer: demo@velora.test / demo_customer</span>
          <span>Manager, staff, and technician: use demo_password.</span>
        </div>
      </div>`,
  );
}

function renderRegistration() {
  return authShell(
      `
      <div class="auth-form-wrap">
        <span class="eyebrow">Become a member</span>
        <h2>Make room for<br /><em>more good days.</em></h2>
        <p class="auth-intro">Create your Velora account and keep every reservation close.</p>
        <form id="registration-form" class="stack-form">
          <label>
            Full name
            <input type="text" name="name" placeholder="Your name" autocomplete="name" required />
          </label>
          <label>
            Email address
            <input type="email" name="email" placeholder="you@example.com" autocomplete="email" required />
          </label>
          <label>
            Phone number
            <input type="tel" name="phone" placeholder="+84 ..." autocomplete="tel" required />
          </label>
          <label>
            Password
            <div class="password-field">
              <input type="password" name="password" placeholder="At least 8 characters" autocomplete="new-password" minlength="8" required />
              <button type="button" data-action="toggle-password" aria-label="Show password">Show</button>
            </div>
          </label>
          <label class="checkbox-label">
            <input type="checkbox" required />
            <span>I agree to Velora's booking terms.</span>
          </label>
          <button class="button button-dark button-full" type="submit">Create account ${icons.arrow}</button>
        </form>
        <p class="auth-switch">
          Already a member? <a href="/login" data-route="/login">Log in</a>
        </p>
      </div>`,
  );
}

// Booking form and payment pages
function renderRentalForm() {
  const user = api.getCurrentUser();
  if (!user)
    return authRequired(
        "Reserve your next car",
        "Log in to save driver details and continue to payment.",
    );
  const availableCars = window.__bookingCars || [];
  const selectedId = availableCars.some((car) => car.id === window.__selectedCarId) ?
      window.__selectedCarId :
      availableCars[0]?.id || "";
  window.__selectedCarId = selectedId;
  return shell(
      `<section class="page-hero section-wrap compact-page-hero"><div><span class="eyebrow">Plan your drive</span><h1>Reserve a car<br /><em>that fits the day.</em></h1><p>Tell us who is driving, choose a car, and select pickup and return dates.</p></div><div class="page-hero-mark">${icons.car}</div></section><section class="section-wrap booking-layout"><form id="rental-form" class="booking-form"><div class="form-section"><div class="form-section-title"><span class="step-number">01</span><div><h2>Driver details</h2><p>All fields marked with * are required.</p></div></div><div class="form-grid"><label>Driver license ID *<input name="driverLicenseId" required placeholder="e.g. B2-884193" /></label><label>Driver class *<select name="driverClass" required><option value="">Select class</option><option>B1</option><option>B2</option></select></label><label>Full name *<input name="fullName" value="${escapeHtml(user.name)}" required /></label><label>Phone number *<input name="phone" value="${escapeHtml(user.phone || "")}" required placeholder="+84 ..." /></label><label>Email address *<input type="email" name="email" value="${escapeHtml(user.email)}" required /></label><label>Nationality *<input name="nationality" value="Vietnamese" required /></label><label class="span-2">Address *<input name="address" required placeholder="Street, district, city" /></label><label>Birth year *<input type="number" name="birthYear" min="1900" max="${new Date().getFullYear() - 18}" placeholder="1998" required /><small class="field-hint">Drivers must be at least 18.</small></label></div></div><div class="form-section"><div class="form-section-title"><span class="step-number">02</span><div><h2>Choose a car</h2><p>Only available cars can be reserved.</p></div><button type="button" class="button button-small button-outline section-action" data-action="open-car-table">View availability ${icons.arrow}</button></div><div class="car-select-grid">${bookingCarOptions(selectedId)}</div><input type="hidden" name="carId" id="selected-car" value="${selectedId}" required /><div class="selected-car-summary" id="selected-car-summary">${selectedCarSummary(selectedId)}</div></div><div class="form-section"><div class="form-section-title"><span class="step-number">03</span><div><h2>Rental dates</h2><p>Choose pickup and return dates.</p></div></div><div class="form-grid date-grid"><label>Pickup date *<input type="date" lang="en-GB" name="start" min="${todayDateInput()}" required /></label><label>Return date *<input type="date" lang="en-GB" name="end" required /></label></div><div class="validation-note">${icons.check}<span>Dates use DD/MM/YYYY. The return date must be after pickup.</span></div></div><div class="booking-submit-row"><span>You'll confirm payment on the next step.</span><button class="button" type="submit">Continue to payment ${icons.arrow}</button></div></form><aside class="booking-aside"><div class="aside-card"><span class="eyebrow">Your checklist</span><ul class="check-list"><li>${icons.check}<span>Valid B1 or B2 driving license</span></li><li>${icons.check}<span>Driver is 18 years or older</span></li><li>${icons.check}<span>Return date is after pickup</span></li><li>${icons.check}<span>One active reservation per account</span></li></ul></div><div class="aside-card aside-card-soft"><span class="eyebrow">Need a hand?</span><p>Our team is available every day from 08:00 to 22:00.</p><a class="card-link" href="mailto:hello@velora.test">hello@velora.test ${icons.arrow}</a></div></aside></section>`,
      "/rentalform",
  );
}

function bookingCarOptions(selectedId = "") {
  const accents = ["sage", "coral", "violet", "gold"];
  const cars = window.__bookingCars || [];
  if (!cars.length) {
    return `<p class="car-picker-empty">There are no cars available right now. Please check back soon.</p>`;
  }
  return cars
      .map((car, index) => {
        const selected = car.id === selectedId;
        return `
        <button
          type="button"
          class="car-option ${selected ? "is-selected" : ""}"
          data-action="select-car"
          data-car-id="${escapeHtml(car.id)}"
          aria-pressed="${selected}"
        >
          <span class="car-option-visual car-${accents[index % accents.length]}" aria-hidden="true">
            <span class="mini-car"></span>
          </span>
          <span class="car-option-info">
            <strong>${escapeHtml(car.model)}</strong>
            <small>${escapeHtml(car.type)} · ${escapeHtml(car.seats)} seats</small>
            <small>${escapeHtml(car.fuel)} · ${escapeHtml(car.transmission)}</small>
          </span>
          <span class="car-option-rate">
            <strong>${formatMoney(car.rate)}</strong>
            <small>per day</small>
          </span>
          <span class="car-option-choice">
            <span class="radio-dot" aria-hidden="true"></span>
            <small>${selected ? "Selected" : "Choose"}</small>
          </span>
        </button>`;
      })
      .join("");
}

function selectedCarSummary(carId) {
  const car = (window.__bookingCars || []).find((item) => item.id === carId);
  if (!car) {
    return `<span>${icons.car}</span><span><strong>No car selected</strong><small>Choose an available car to continue.</small></span>`;
  }
  return `
    <span>${icons.car}</span>
    <span>
      <strong>${escapeHtml(car.model)}</strong>
      <small>${escapeHtml(car.type)} · ${escapeHtml(car.seats)} seats · ${escapeHtml(car.transmission)}</small>
    </span>
    <b>${formatMoney(car.rate)} <small>/ day</small></b>`;
}

function renderPayment() {
  const draft = readDraft();
  if (!draft)
    return authRequired(
        "Payment comes after the rental form",
        "Complete your driver and rental details first.",
        "/rentalform",
    );
  return shell(
      `<section class="page-hero section-wrap compact-page-hero"><div><span class="eyebrow">Almost there</span><h1>Confirm your<br /><em>rental details.</em></h1><p>This is a dummy payment flow for the class project. No real charge will be made.</p></div><div class="page-hero-mark">${icons.spark}</div></section><section class="section-wrap payment-layout"><form id="payment-form" class="payment-form"><div class="form-section"><div class="form-section-title"><span class="step-number">04</span><div><h2>Payment method</h2><p>Choose how you would like to settle the rental.</p></div></div><div class="payment-methods"><label class="payment-method is-selected"><input type="radio" name="paymentMethod" value="Credit Card" checked /><span class="payment-icon">▣</span><span><strong>Credit / debit card</strong><small>Visa, Mastercard, JCB</small></span><span></span></label><label class="payment-method"><input type="radio" name="paymentMethod" value="Mobile Banking" /><span class="payment-icon">⌁</span><span><strong>Mobile banking</strong><small>VietQR and supported banks</small></span><span></span></label><label class="payment-method" data-cash-method hidden><input type="radio" name="paymentMethod" value="Cash" disabled /><span class="payment-icon">₫</span><span><strong>Cash</strong><small>Cash payment</small></span><span></span></label></div><div class="payment-timing"><span>When would you like to pay?</span><label><input type="radio" name="paymentTiming" value="Pay in advance" checked /> Pay in advance</label><label><input type="radio" name="paymentTiming" value="Pay in person" /> Pay in person</label><label><input type="radio" name="paymentTiming" value="Pay after rent" /> Pay after rent</label></div></div><div class="booking-submit-row"><span>${icons.shield} Secure dummy checkout</span><button class="button" type="submit">Confirm reservation ${icons.arrow}</button></div></form><aside class="payment-summary"><span class="eyebrow">Reservation summary</span><h3>${escapeHtml(draft.carModel || "Your selected car")}</h3><div class="summary-line"><span>Driver</span><strong>${escapeHtml(draft.fullName)}</strong></div><div class="summary-line"><span>Pickup</span><strong>${formatReservationDate(draft.start)}</strong></div><div class="summary-line"><span>Return</span><strong>${formatReservationDate(draft.end)}</strong></div><div class="summary-total"><span>Estimated total</span><strong>${formatMoney(draft.estimatedTotal)}</strong></div><p class="summary-note">Final pricing is calculated by the backend from the confirmed rental duration.</p></aside></section>`,
      "/payment",
  );
}

// Reservation details and saved rental state
async function renderRentalDetails() {
  const user = api.getCurrentUser();
  if (!user)
    return authRequired(
        "Your trip, in one calm place",
        "Log in to see reservation details and manage your booking.",
    );
  const rental = await api.getMyRental();
  if (rental) {
    localStorage.setItem("velora-latest-rental", JSON.stringify(rental));
  } else {
    localStorage.removeItem("velora-latest-rental");
  }
  if (!rental)
    return shell(
        `<section class="empty-state section-wrap"><div class="empty-icon">${icons.calendar}</div><span class="eyebrow">Nothing booked yet</span><h1>Your next good day<br /><em>starts here.</em></h1><p>Choose a car and we will keep the details together for you.</p><a class="button" href="/rentalform" data-route="/rentalform">Start a reservation ${icons.arrow}</a></section>`,
        "/rentaldetails",
    );
  const now = Date.now();
  const tripPhase =
      rental.status === "Finished" || rental.returnedConfirmedAt ?
          2 :
          rental.pickupConfirmedAt ?
              1 :
              0;
  return shell(
      `<section class="page-hero section-wrap compact-page-hero"><div><span class="eyebrow">Your reservation</span><h1>One trip,<br /><em>beautifully organized.</em></h1><p>Everything you need for pickup is below. Keep this page handy on the day.</p></div><div class="reservation-status"><span class="status-pill status-${rental.status.toLowerCase()}">${escapeHtml(rental.status)}</span><span class="status-pill status-${escapeHtml((rental.paymentStatus || "Pending").toLowerCase())}">${escapeHtml(rental.paymentStatus || "Pending")}</span><strong>${escapeHtml(rental.id)}</strong></div></section><section class="section-wrap detail-layout"><div class="detail-main"><div class="reservation-card"><div class="reservation-card-head"><div><span class="eyebrow">Confirmed ride</span><h2>${escapeHtml(rental.carModel)}</h2><p>${escapeHtml(rental.carId)} · Transaction ${escapeHtml(rental.transactionId)}</p></div><div class="car-illustration small-illustration car-sage"><div class="car-surface"></div><div class="car-body"><span class="car-window"></span><span class="car-window car-window-right"></span><i class="wheel wheel-left"></i><i class="wheel wheel-right"></i></div></div></div><div class="reservation-roadmap"><div class="reservation-timeline"><div class="roadmap-stop ${tripPhase >= 0 ? "is-complete" : ""}"><span class="timeline-dot"></span><small>PICKUP</small><strong>${formatReservationDate(rental.start)}</strong><span>${escapeHtml(rental.address)}</span></div><div class="timeline-line ${tripPhase >= 1 ? "is-complete" : ""}"></div><div class="roadmap-stop ${tripPhase >= 1 ? "is-complete" : ""}"><span class="timeline-dot"></span><small>RETURN</small><strong>${formatReservationDate(rental.end)}</strong><span>Parking ${escapeHtml(rental.returnArea || rental.pickupArea || rental.parkingArea || "A1")}</span></div></div><p class="roadmap-caption">${rental.status === "Finished" ? "Car return confirmed. Thank you." : tripPhase === 0 ? `Pickup scheduled for ${formatReservationDate(rental.start)}. Confirm pickup when you have the car.` : tripPhase === 1 ? `Pickup confirmed. Confirm return when you bring the car to Parking ${escapeHtml(rental.returnArea || rental.pickupArea || rental.parkingArea || "A1")}.` : `Car return confirmed. Thank you.`}</p>${rental.status === "Waiting" ? `<button class="button button-small" data-action="confirm-car-pickup" data-rental-id="${escapeHtml(rental.id)}">Confirm car picked up</button>` : rental.status === "Picked up" ? `<button class="button button-small" data-action="confirm-car-return" data-rental-id="${escapeHtml(rental.id)}">Confirm car returned</button>` : ""}</div><div class="reservation-card-footer"><span>${icons.shield} Driver details verified at pickup</span><button class="button button-small button-danger-outline" data-action="cancel-rental" data-rental-id="${rental.id}">Cancel reservation</button></div></div><div class="detail-info-grid"><div class="detail-info-card"><span class="eyebrow">Driver details</span><dl><div><dt>Full name</dt><dd>${escapeHtml(rental.fullName)}</dd></div><div><dt>License</dt><dd>${escapeHtml(rental.driverLicenseId)} · ${escapeHtml(rental.driverClass)}</dd></div><div><dt>Phone</dt><dd>${escapeHtml(rental.phone)}</dd></div><div><dt>Nationality</dt><dd>${escapeHtml(rental.nationality)}</dd></div></dl></div><div class="detail-info-card"><span class="eyebrow">Payment details</span><dl><div><dt>Method</dt><dd>${escapeHtml(rental.paymentMethod)}</dd></div><div><dt>Timing</dt><dd>${escapeHtml(rental.paymentTiming)}</dd></div><div><dt>Status</dt><dd>${escapeHtml(rental.paymentStatus || "Pending")}</dd></div><div><dt>Transaction</dt><dd>${escapeHtml(rental.transactionId)}</dd></div><div><dt>Total</dt><dd>${formatMoney(rental.total || rental.estimatedTotal)}</dd></div></dl></div></div></div><aside class="detail-aside"><div class="aside-card"><span class="eyebrow">Pickup guide</span><ul class="check-list"><li>${icons.check}<span>Bring your original driving license.</span></li><li>${icons.check}<span>Arrive 15 minutes before pickup.</span></li><li>${icons.check}<span>Show transaction ${escapeHtml(rental.transactionId)}.</span></li></ul></div></aside></section>`,
      "/rentaldetails",
  );
}

// Rental draft persistence and validation
function getCachedRental() {
  try {
    const raw = localStorage.getItem("velora-latest-rental");
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function saveDraft(draft) {
  localStorage.setItem("velora-rental-draft", JSON.stringify(draft));
}

function readDraft() {
  try {
    const raw = localStorage.getItem("velora-rental-draft");
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function restoreRentalDraft(form) {
  const draft = readDraft();
  if (!draft) return;

  for (const [name, value] of Object.entries(draft)) {
    const field = form.elements.namedItem(name);
    if (!field || typeof field.value === "undefined") continue;
    if (name === "start" || name === "end") {
      const date = new Date(value);
      if (!Number.isNaN(date.getTime())) {
        field.value = new Date(date.getTime() - date.getTimezoneOffset() * 60000)
            .toISOString()
            .slice(0, 16);
      }
    } else {
      field.value = value;
    }
  }

  const carInput = form.elements.namedItem("carId");
  const requestedCarId = carInput?.value;
  const availableCars = window.__bookingCars || [];
  const carId = availableCars.some((car) => car.id === requestedCarId) ?
      requestedCarId :
      availableCars[0]?.id || "";
  if (carInput) carInput.value = carId;
  window.__selectedCarId = carId;
  form.querySelectorAll(".car-option").forEach((option) => {
    const selected = option.dataset.carId === carId;
    option.classList.toggle("is-selected", selected);
    option.setAttribute("aria-pressed", String(selected));
    const choiceLabel = option.querySelector(".car-option-choice small");
    if (choiceLabel) choiceLabel.textContent = selected ? "Selected" : "Choose";
  });
  if (carId) {
    const summary = form.querySelector("#selected-car-summary");
    if (summary) summary.innerHTML = selectedCarSummary(carId);
  }
}

const rentalValidationStates = new WeakMap();

function rentalFieldError(form, field) {
  const name = field.name;
  const value = String(field.value ?? "").trim();
  if (!value) return "This field is required.";

  const textLimits = {
    driverLicenseId: 40,
    fullName: 120,
    phone: 30,
    email: 190,
    nationality: 80,
    address: 255,
  };
  if (textLimits[name] && value.length > textLimits[name]) {
    return `Use no more than ${textLimits[name]} characters.`;
  }

  if (field.validity?.typeMismatch) return "Enter a valid email address.";
  if (field.validity?.badInput) return "Enter a valid value.";

  if (name === "email") {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
      return "Enter a valid email address.";
    }
    if (value.toLowerCase() !== (api.getCurrentUser()?.email || "").trim().toLowerCase()) {
      return "Use the email address of your signed-in account.";
    }
  }
  if (name === "phone") {
    const phone = value.replace(/[\s().-]/g, "");
    if (!/^\+?\d{8,15}$/.test(phone)) {
      return "Enter a phone number with 8 to 15 digits.";
    }
  }
  if (name === "birthYear") {
    if (!/^\d{4}$/.test(value)) return "Enter a four-digit birth year.";
    const birthYear = Number(value);
    if (birthYear < 1900 || birthYear > new Date().getFullYear() - 18) {
      return "Drivers must be at least 18 years old.";
    }
  }
  if (name === "driverClass" && !["B1", "B2"].includes(value)) {
    return "Choose a valid driver class.";
  }
  if (name === "carId" && !(window.__bookingCars || []).some((car) => car.id === value)) {
    return "Choose a car that is currently available.";
  }
  if (name === "start" || name === "end") {
    const startValue = form.elements.namedItem("start")?.value || "";
    const endValue = form.elements.namedItem("end")?.value || "";
    const start = new Date(startValue);
    const end = new Date(endValue);
    if (name === "start" && !Number.isFinite(start.getTime())) {
      return "Enter a valid pickup date.";
    }
    if (name === "end" && !Number.isFinite(end.getTime())) {
      return "Enter a valid return date.";
    }
    if (!startValue || !endValue) return "";
    if (start >= end) {
      return name === "start" ?
          "Pickup must be before the return time." :
          "Return must be after the pickup time.";
    }
  }

  if (field.validity && !field.validity.valid) {
    return field.validationMessage || "Check this field and try again.";
  }
  return "";
}

function setRentalFieldError(form, field, error) {
  const isCar = field.name === "carId";
  const target = isCar ?
      form.querySelector("#selected-car-summary") || form.querySelector(".car-select-grid") :
      field;
  if (!target) return;

  const id = `rental-${field.name.replace(/[^a-z0-9_-]/gi, "-")}-error`;
  let message = form.querySelector(`#${id}`);
  if (!message) {
    message = document.createElement("small");
    message.id = id;
    message.className = "field-validation-message";
    message.setAttribute("aria-live", "polite");
    target.insertAdjacentElement("afterend", message);
  }
  message.textContent = error;
  message.hidden = !error;

  if (!isCar) {
    const describedBy = new Set(
        (field.getAttribute("aria-describedby") || "").split(/\s+/).filter(Boolean),
    );
    if (error) {
      field.setAttribute("aria-invalid", "true");
      describedBy.add(id);
    } else {
      field.removeAttribute("aria-invalid");
      describedBy.delete(id);
    }
    if (describedBy.size) field.setAttribute("aria-describedby", [...describedBy].join(" "));
    else field.removeAttribute("aria-describedby");
  }
}

function validateRentalField(form, field, reveal = false) {
  const state = rentalValidationStates.get(form);
  if (!state || !field) return "";
  if (reveal) state.touched.add(field);
  if (!state.touched.has(field) && !state.submitted) return "";
  const error = rentalFieldError(form, field);
  setRentalFieldError(form, field, error);
  return error;
}

function validateRentalForm(form) {
  const state = rentalValidationStates.get(form);
  if (!state) return true;
  state.submitted = true;
  const fields = [...form.elements].filter((field) => field.name && !field.disabled);
  let firstInvalid = null;
  fields.forEach((field) => {
    state.touched.add(field);
    if (validateRentalField(form, field)) firstInvalid ||= field;
  });
  if (firstInvalid) {
    const focusTarget = firstInvalid.name === "carId" ?
        form.querySelector(".car-option") :
        firstInvalid;
    focusTarget?.focus();
    return false;
  }
  return true;
}

function setupRentalFormValidation(form) {
  form.noValidate = true;
  const state = {
    submitted: false,
    touched: new WeakSet()
  };
  rentalValidationStates.set(form, state);

  [...form.elements]
      .filter((field) => field.name && !field.disabled && field.type !== "hidden")
      .forEach((field) => {
        const update = (event) => {
          if (event.type === "blur" || String(field.value ?? "").trim()) {
            state.touched.add(field);
          }
          validateRentalField(form, field);
          if (field.name === "start" || field.name === "end") {
            const otherName = field.name === "start" ? "end" : "start";
            const otherField = form.elements.namedItem(otherName);
            if (state.touched.has(otherField) || state.submitted) {
              validateRentalField(form, otherField);
            }
          }
        };
        field.addEventListener("input", update);
        field.addEventListener("change", update);
        field.addEventListener("blur", update);
      });
}

// Fleet and administration views
function renderCars() {
  const data = window.__carData || {
    cars: [],
    status: "ALL",
    search: "",
    area: "ALL",
    type: "ALL",
    types: [],
  };
  const cars = data.cars;
  return shell(
      `
      <section class="page-hero section-wrap compact-page-hero">
        <div>
          <span class="eyebrow">The Velora fleet</span>
          <h1>Find your<br /><em>right kind of ride.</em></h1>
          <p>Every car is staged, inspected, and ready for its next chapter.</p>
        </div>
        <div class="page-hero-mark">${icons.car}</div>
      </section>
      <section class="section-wrap fleet-page">
        <a class="button button-outline" href="/homepage" data-route="/homepage">← Back to homepage</a>
        <div class="fleet-toolbar">
          <div class="availability-legend">
            <span>Availability</span>
            <span><i class="legend-dot dot-available"></i>Available</span>
            <span><i class="legend-dot dot-rented"></i>Rented</span>
            <span><i class="legend-dot dot-maintenance"></i>Maintenance</span>
          </div>
          <div class="fleet-filters">
            <label class="search-control">
              ${icons.search}
              <input id="car-search" class="car-filter" value="${escapeHtml(data.search)}" placeholder="Search model or plate" />
            </label>
            <select class="car-filter" id="car-type" aria-label="Filter by car type">
              <option value="ALL">All car types</option>
              ${carTypeOptions(data.types || cars.map((car) => car.type), data.type)}
            </select>
            <select class="car-filter" id="car-status" aria-label="Filter by availability">
              <option value="ALL" ${data.status === "ALL" ? "selected" : ""}>All statuses</option>
              <option value="AVAILABLE" ${data.status === "AVAILABLE" ? "selected" : ""}>Available</option>
              <option value="RENTED" ${data.status === "RENTED" ? "selected" : ""}>Rented</option>
              <option value="MAINTENANCE" ${data.status === "MAINTENANCE" ? "selected" : ""}>Maintenance</option>
            </select>
          </div>
        </div>
        <div class="car-table-wrap">
          <table class="data-table car-table">
            <thead>
              <tr>
                <th>Car</th>
                <th>Details</th>
                <th>Parking area</th>
                <th>Daily rate</th>
                <th>Availability</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              ${cars.length
          ? cars.map(carRow).join("")
          : `<tr class="table-empty-row"><td colspan="6" class="table-empty">No cars match this search.</td></tr>`}
            </tbody>
          </table>
        </div>
      </section>`,
      "/cardetails",
  );
}

function carRow(car) {
  const available = car.status === "AVAILABLE";
  const statusClass = {
    AVAILABLE: "available",
    RENTED: "rented",
    MAINTENANCE: "maintenance"
  } [car.status] || "offline";
  const statusLabel = {
    AVAILABLE: "Available",
    RENTED: "Rented",
    MAINTENANCE: "Maintenance"
  } [car.status] || "Unavailable";
  return `
    <tr>
      <td data-label="Car">
        <div class="table-car">
          <span class="table-car-icon car-${car.accent}">${icons.car}</span>
          <span>
            <strong>${escapeHtml(car.model)}</strong>
            <small>${escapeHtml(car.id)} · ${escapeHtml(car.plate)}</small>
          </span>
        </div>
      </td>
      <td data-label="Details">
        ${escapeHtml(car.type)}
        <small class="table-subtext">${escapeHtml(car.seats)} seats · ${escapeHtml(car.transmission)}</small>
      </td>
      <td data-label="Parking area">Parking ${escapeHtml(car.area)}</td>
      <td data-label="Daily rate">
        ${formatMoney(car.rate)}
        <small class="table-subtext">per day</small>
      </td>
      <td data-label="Availability"><span class="status-pill status-${statusClass}">${statusLabel}</span></td>
      <td data-label="Action">
        <button
          class="button button-small button-outline"
          ${!available ? "disabled" : ""}
          data-action="choose-car"
          data-car-id="${car.id}"
        >${available ? "Reserve" : statusLabel}</button>
      </td>
    </tr>`;
}

// Admin dashboard
async function renderAdmin() {
  const user = api.getCurrentUser();
  if (!user)
    return authRequired(
        "Admin dashboard",
        "Log in with an administrator account to continue.",
        "/admindashboard",
    );
  if (user.role !== "ADMIN")
    return shell(
        `
        <section class="empty-state section-wrap">
          <div class="empty-icon">${icons.shield}</div>
          <span class="eyebrow">403 · Restricted</span>
          <h1>This space is<br /><em>for admins only.</em></h1>
          <p>Your customer account cannot access the dashboard.</p>
          <a class="button" href="/homepage" data-route="/homepage">Back to overview ${icons.arrow}</a>
        </section>`,
        "/admindashboard",
    );
  try {
    const data = await api.getAdminData();
    return shell(
        `
        <section class="page-hero section-wrap compact-page-hero admin-hero">
          <div>
            <span class="eyebrow">Operations centre</span>
            <h1>Good morning,<br /><em>${escapeHtml(user.name)}.</em></h1>
            <p>A quick read on users, cars, reservations, and payments.</p>
          </div>
          <div class="admin-date">
            <span>Today</span>
            <strong>${formatDate(new Date())}</strong>
          </div>
        </section>
        <section class="section-wrap admin-page">
          <div class="stats-grid">${renderAdminStats(data.summary)}</div>
          <div class="admin-tabs">
            <button class="admin-tab is-active" data-admin-tab="rentals">Rental management</button>
            <button class="admin-tab" data-admin-tab="accounts">Account management</button>
            <button class="admin-tab" data-admin-tab="fleet">Fleet</button>
            <button class="admin-tab" data-admin-tab="transactions">Transactions</button>
          </div>
          <div id="admin-panel">${adminPanel(data, "rentals")}</div>
        </section>`,
        "/admindashboard",
    );
  } catch (error) {
    return shell(
        `
        <section class="empty-state section-wrap">
          <span class="eyebrow">Dashboard error</span>
          <h1>${escapeHtml(error.message)}</h1>
          <a class="button" href="/homepage" data-route="/homepage">Back to overview ${icons.arrow}</a>
        </section>`,
        "/admindashboard",
    );
  }
}

function adminPanel(data, tab) {
  if (tab === "fleet") {
    return `
      <div class="admin-panel-head">
        <div>
          <span class="eyebrow">Fleet</span>
          <h2>Manage cars</h2>
        </div>
        <button class="button button-small" data-action="add-admin-car">Add car</button>
      </div>
      <div class="car-table-wrap">
        <table class="data-table">
          <thead>
            <tr><th>Car</th><th>Area</th><th>Daily rate</th><th>State</th><th>Actions</th></tr>
          </thead>
          <tbody>
            ${data.cars.map((car) => `
              <tr>
                <td>
                  <strong>${escapeHtml(car.model)}</strong>
                  <small class="table-subtext">${escapeHtml(car.id)} · ${escapeHtml(car.plate)}</small>
                </td>
                <td>${escapeHtml(car.area)}</td>
                <td>${formatMoney(car.rate)}</td>
                <td>${escapeHtml(car.status)}</td>
                <td>
                  <button class="button button-small button-outline" data-action="edit-admin-car" data-car-id="${escapeHtml(car.id)}">Edit</button>
                  <button class="button button-small button-danger-outline" data-action="delete-admin-car" data-car-id="${escapeHtml(car.id)}">Delete</button>
                </td>
              </tr>`).join("")}
          </tbody>
        </table>
      </div>`;
  }
  if (tab === "accounts") {
    return `
      <div class="admin-panel-head">
        <div>
          <span class="eyebrow">Accounts</span>
          <h2>People with access</h2>
        </div>
        <button class="button button-small" data-action="add-admin-user">Add account</button>
      </div>
      <span class="table-count">${data.users.length} accounts</span>
      <div class="car-table-wrap">
        <table class="data-table">
          <thead>
            <tr><th>Account details</th><th>Role</th><th>Status</th><th>Actions</th></tr>
          </thead>
          <tbody>
            ${data.users.map((user) => `
              <tr>
                <td>
                  <div class="table-car">
                    <span class="user-initial">${escapeHtml(user.name.slice(0, 1))}</span>
                    <span>
                      <strong>${escapeHtml(user.name)}</strong>
                      <small>${escapeHtml(user.id)} · ${escapeHtml(user.email)} · ${escapeHtml(user.phone)}</small>
                    </span>
                  </div>
                </td>
                <td><span class="role-pill role-${user.role.toLowerCase()}">${escapeHtml(user.role)}</span></td>
                <td>${user.disabled ? "Disabled" : escapeHtml(user.status)}</td>
                <td>
                  <button class="button button-small button-outline" data-action="edit-admin-user" data-user-id="${escapeHtml(user.id)}">Edit details</button>
                  ${user.disabled
        ? `<button class="button button-small button-outline" data-action="toggle-admin-user" data-user-id="${escapeHtml(user.id)}" data-disabled="true">Enable</button>`
        : `<button class="button button-small button-danger-outline" data-action="delete-admin-user" data-user-id="${escapeHtml(user.id)}">Delete</button>`}
                </td>
              </tr>`).join("")}
          </tbody>
        </table>
      </div>
      <p class="table-subtext">Deleting an account disables access and preserves its reservations and transactions.</p>`;
  }
  if (tab === "transactions") {
    return `
      <div class="admin-panel-head">
        <div>
          <span class="eyebrow">Payments</span>
          <h2>Recent transactions</h2>
        </div>
        <span class="table-count">${data.transactions.length} records</span>
      </div>
      <div class="car-table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Transaction</th><th>Customer</th><th>Method</th><th>When paid</th>
              <th>Amount</th><th>Status</th><th>Created</th><th></th>
            </tr>
          </thead>
          <tbody>
            ${data.transactions.map((transaction) => `
              <tr id="transaction-${escapeHtml(transaction.id)}">
                <td>
                  <strong>${escapeHtml(transaction.id)}</strong>
                  <small class="table-subtext">${escapeHtml(transaction.rentalId)}</small>
                </td>
                <td>${escapeHtml(transaction.userName)}</td>
                <td>${escapeHtml(transaction.method)}</td>
                <td>${escapeHtml(transaction.paymentTiming)}</td>
                <td><strong>${formatMoney(transaction.amount)}</strong></td>
                <td>
                  <span class="status-pill ${transaction.status === "Paid" ? "status-paid" : "status-offline"}">
                    ${escapeHtml(transaction.status)}
                  </span>
                </td>
                <td>${formatDate(transaction.createdAt, true)}</td>
                <td>
                  ${["Pending", "Unpaid"].includes(transaction.status) && ["Pay in person", "Pay after rent"].includes(transaction.paymentTiming)
        ? `<button class="button button-small" data-action="confirm-in-person-payment" data-transaction-id="${escapeHtml(transaction.id)}">Confirm paid</button>`
        : ""}
                  <button class="button button-small button-outline" data-action="edit-admin-transaction" data-transaction-id="${escapeHtml(transaction.id)}">Edit</button>
                </td>
              </tr>`).join("")}
          </tbody>
        </table>
      </div>`;
  }
  return `
    <div class="admin-panel-head">
      <div>
        <span class="eyebrow">Reservations</span>
        <h2>Rental management</h2>
      </div>
      <span class="table-count">${data.rentals.length} bookings</span>
    </div>
    <div class="car-table-wrap">
      <table class="data-table">
        <thead>
          <tr>
            <th>Rental</th><th>Customer</th><th>Vehicle</th><th>Rental window</th>
            <th>Payment</th><th>Status</th><th>Actions</th>
          </tr>
        </thead>
        <tbody>
          ${data.rentals.map((rental) => `
            <tr>
              <td>
                <strong>${escapeHtml(rental.id)}</strong>
                <button type="button" class="button button-small button-outline transaction-link" data-action="view-transaction" data-transaction-id="${escapeHtml(rental.transactionId)}">
                  Transaction ${escapeHtml(rental.transactionId)}
                </button>
              </td>
              <td>${escapeHtml(rental.userName)}</td>
              <td>
                ${escapeHtml(rental.carModel)}
                <small class="table-subtext">${escapeHtml(rental.carId)}</small>
              </td>
            <td>${formatReservationDate(rental.start)} – ${formatReservationDate(rental.end)}</td>
              <td>
                ${formatMoney(rental.total)}
                <small class="table-subtext">${escapeHtml(rental.paymentMethod)}</small>
                <span class="status-pill status-${escapeHtml((rental.paymentStatus || "Pending").toLowerCase())}">${escapeHtml(rental.paymentStatus || "Pending")}</span>
              </td>
              <td><span class="status-pill status-${rental.status.toLowerCase()}">${escapeHtml(rental.status)}</span></td>
              <td>
                ${rental.status === "Waiting" || rental.status === "Picked up"
      ? `<button class="button button-small button-outline" data-action="edit-admin-rental" data-rental-id="${escapeHtml(rental.id)}" data-car-id="${escapeHtml(rental.carId)}" data-start="${escapeHtml(rental.start)}" data-end="${escapeHtml(rental.end)}">Edit</button>
                     <button class="button button-small button-danger-outline" data-action="cancel-admin-rental" data-rental-id="${escapeHtml(rental.id)}">Cancel</button>`
      : "—"}
              </td>
            </tr>`).join("")}
        </tbody>
      </table>
    </div>`;
}

function renderAdminStats(summary) {
  return `
    <div class="stat-card">
      <span class="eyebrow">Active customers</span>
      <strong>${summary.onlineUsers}<small> / ${summary.totalUsers}</small></strong>
      <span class="stat-caption">online right now</span>
    </div>
    <div class="stat-card">
      <span class="eyebrow">Fleet in service</span>
      <strong>${summary.totalCars - summary.maintenanceCars}<small> / ${summary.totalCars}</small></strong>
      <span class="stat-caption">${summary.rentedCars} currently rented</span>
    </div>
    <div class="stat-card">
      <span class="eyebrow">Cars in maintenance</span>
      <strong>${summary.maintenanceCars}</strong>
      <span class="stat-caption">keep an eye on these</span>
    </div>
    <div class="stat-card stat-card-accent">
      <span class="eyebrow">Administrators</span>
      <strong>${summary.totalAdmins}</strong>
      <span class="stat-caption">with dashboard access</span>
    </div>`;
}

async function refreshAdminDashboard() {
  if (document.hidden || !document.querySelector("#admin-panel") || !modalRoot.hidden) return;
  const currentTab = document.querySelector("[data-admin-tab].is-active")?.dataset.adminTab || "rentals";
  try {
    const data = await api.getAdminData();
    if (!document.querySelector("#admin-panel") || !modalRoot.hidden) return;
    document.querySelector(".stats-grid").innerHTML = renderAdminStats(data.summary);
    document.querySelector("#admin-panel").innerHTML = adminPanel(data, currentTab);
  } catch {
    /* Keep the last successful dashboard view during temporary network errors. */ }
}

// Modal and feature actions
function authRequired(title, message, backRoute = "/login") {
  return authShell(
      `
      <div class="auth-form-wrap auth-required">
        <div class="empty-icon">${icons.user}</div>
        <span class="eyebrow">Sign in required</span>
        <h2>${escapeHtml(title)}</h2>
        <p class="auth-intro">${escapeHtml(message)}</p>
        <a
          class="button button-dark button-full"
          href="${backRoute === "/login" ? "/login" : backRoute}"
          data-route="${backRoute}"
        >Continue to log in ${icons.arrow}</a>
      </div>`,
  );
}

function renderModal(title, body, wide = false) {
  modalRoot.innerHTML = `
    <div class="modal-backdrop" data-action="close-modal">
      <div
        class="modal ${wide ? "modal-wide" : ""}"
        role="dialog"
        aria-modal="true"
        aria-label="${escapeHtml(title)}"
      >
        <div class="modal-head">
          <div>
            <span class="eyebrow">Velora fleet</span>
            <h2>${escapeHtml(title)}</h2>
          </div>
          <button class="icon-button" data-action="close-modal" aria-label="Close">${icons.close}</button>
        </div>
        ${body}
      </div>
    </div>`;
  modalRoot.hidden = false;
  modalRoot.querySelector("[aria-label='Close']")?.focus();
}

function closeModal() {
  modalRoot.hidden = true;
  modalRoot.innerHTML = "";
}

async function saveAdminCarForm(form) {
  const errorBox = form.querySelector("#admin-car-error");
  const submit = form.querySelector("[type='submit']");
  const setError = (message) => {
    if (errorBox) {
      errorBox.textContent = message;
      errorBox.hidden = false;
    }
    showToast(message, "error");
  };
  if (!form.reportValidity()) return setError("Check the required car fields and values.");
  const values = Object.fromEntries(new FormData(form));
  const carId = values.id;
  delete values.id;
  values.rate = Number(values.rate);
  values.seats = Number(values.seats);
  if (submit) {
    submit.disabled = true;
    submit.textContent = "Saving...";
  }
  try {
    if (form.dataset.editing === "true") await api.updateAdminCar(carId, values);
    else await api.createAdminCar({
      id: carId,
      ...values
    });
    closeModal();
    showToast("Car saved.", "success");
    const data = await api.getAdminData();
    const panel = document.querySelector("#admin-panel");
    if (panel) panel.innerHTML = adminPanel(data, "fleet");
  } catch (error) {
    if (submit) {
      submit.disabled = false;
      submit.textContent = form.dataset.editing === "true" ? "Save car" : "Add car";
    }
    setError(error.message || "The car could not be saved.");
  }
}

async function openCarTable() {
  const cars = await api.getCars();
  renderModal(
      "View availability",
      `<div class="modal-table-wrap car-table-wrap">
        <table class="data-table car-table">
          <thead>
            <tr>
              <th>Car</th>
              <th>Details</th>
              <th>Parking area</th>
              <th>Daily rate</th>
              <th>Availability</th>
              <th></th>
            </tr>
          </thead>
          <tbody>${cars.length ? cars.map(carRow).join("") : `<tr class="table-empty-row"><td colspan="6" class="table-empty">No cars are currently listed.</td></tr>`}</tbody>
        </table>
      </div>`,
      true,
  );
}

async function openCar(carId) {
  const cars = await api.getCars();
  const car = cars.find((candidate) => candidate.id === carId);
  if (!car) return;
  renderModal(
      car.model,
      `<div class="car-modal-layout"><div class="car-illustration modal-illustration car-${car.accent}"><div class="car-surface"></div><div class="car-body"><span class="car-window"></span><span class="car-window car-window-right"></span><i class="wheel wheel-left"></i><i class="wheel wheel-right"></i></div></div><div><span class="status-pill status-${car.status.toLowerCase()}">${escapeHtml(car.status)}</span><p class="modal-car-description">A considered ${escapeHtml(car.type.toLowerCase())} for easy city days and longer roads.</p><div class="car-spec-grid"><span><small>Daily rate</small><strong>${formatMoney(car.rate)}</strong></span><span><small>Seats</small><strong>${car.seats} people</strong></span><span><small>Power</small><strong>${escapeHtml(car.fuel)}</strong></span><span><small>Pickup</small><strong>Parking ${escapeHtml(car.area)}</strong></span></div><button class="button button-full" ${car.status !== "AVAILABLE" ? "disabled" : ""} data-action="choose-car" data-car-id="${car.id}">${car.status === "AVAILABLE" ? `Reserve this car ${icons.arrow}` : "Currently unavailable"}</button></div></div>`,
  );
}

// Form submissions
function handleForm(form) {
  if (form.id === "quick-search-form") {
    const area = form.area.value;
    const type = form.type.value;
    window.__carData = {
      status: "AVAILABLE",
      search: "",
      area,
      type,
    };
    routeTo("/cardetails");
    return;
  }
  if (form.id === "login-form") {
    api
        .login({
          email: form.email.value,
          password: form.password.value
        })
        .then(async (user) => {
          showToast(`Welcome back, ${user.name.split(" ")[0]}.`, "success");
          if (user.role === "ADMIN") {
            window.__adminDashboardPath = await api.getAdminDashboardPath();
            routeTo(window.__adminDashboardPath);
          } else routeTo("/homepage");
        })
        .catch((error) => showToast(error.message, "error"));
  }
  if (form.id === "registration-form") {
    api
        .register({
          name: form.name.value,
          email: form.email.value,
          password: form.password.value,
          phone: form.phone.value,
        })
        .then((user) => {
          showToast("Your Velora account is ready.", "success");
          routeTo("/rentalform");
        })
        .catch((error) => showToast(error.message, "error"));
  }
  if (form.id === "rental-form") {
    if (!validateRentalForm(form)) return;
    const start = new Date(form.start.value);
    const end = new Date(form.end.value);
    const duration = (end - start) / 86400000;
    const car = (window.__bookingCars || []).find(
        (item) => item.id === form.carId.value,
    );
    if (!car) {
      return showToast("Choose a car that is currently available.", "error");
    }
    const draft = Object.fromEntries(new FormData(form).entries());
    draft.start = form.start.value;
    draft.end = form.end.value;
    draft.carModel = car.model;
    draft.estimatedTotal = Math.ceil(duration / 24) * car.rate;
    saveDraft(draft);
    routeTo("/payment");
  }
  if (form.id === "payment-form") {
    const draft = readDraft();
    const payload = {
      ...draft,
      paymentMethod: form.paymentMethod.value,
      paymentTiming: form.paymentTiming.value,
    };
    api
        .createRental(payload)
        .then((rental) => {
          localStorage.setItem("velora-latest-rental", JSON.stringify(rental));
          localStorage.removeItem("velora-rental-draft");
          showToast("Reservation confirmed. Have a beautiful drive.", "success");
          routeTo("/rentaldetails");
        })
        .catch((error) => showToast(error.message, "error"));
  }
}

// Delegated browser events
function syncPaymentChoices(form) {
  const timing = form.querySelector('[name="paymentTiming"]:checked')?.value;
  const cashOnly = timing === "Pay in person" || timing === "Pay after rent";
  const cashLabel = form.querySelector("[data-cash-method]");
  const cashInput = cashLabel?.querySelector('input[name="paymentMethod"]');
  form.querySelectorAll(".payment-method:not([data-cash-method])").forEach((label) => {
    label.hidden = cashOnly;
    const input = label.querySelector('input[name="paymentMethod"]');
    input.disabled = cashOnly;
    if (cashOnly) input.checked = false;
  });
  if (cashLabel && cashInput) {
    cashLabel.hidden = false;
    cashInput.disabled = false;
    if (cashOnly) cashInput.checked = true;
  }
  form.querySelectorAll(".payment-method").forEach((label) => {
    label.classList.toggle("is-selected", Boolean(label.querySelector("input")?.checked));
  });
}

function bindGlobalEvents() {
  document.addEventListener("click", async (event) => {
    const routeLink = event.target.closest("[data-route]");
    if (routeLink) {
      event.preventDefault();
      if (routeLink.dataset.saveRentalDraft === "true") {
        const form = app.querySelector("#rental-form");
        if (form) saveDraft(Object.fromEntries(new FormData(form).entries()));
      }
      routeTo(routeLink.dataset.route);
      return;
    }
    const action = event.target.closest("[data-action]");
    if (!action) return;
    const name = action.dataset.action;
    if (name === "save-admin-car") {
      const form = action.closest("form");
      if (!form) {
        showToast("Could not find the car edit form.", "error");
        return;
      }
      if (typeof form.requestSubmit === "function") {
        form.requestSubmit();
      } else {
        form.dispatchEvent(new Event("submit", {
          bubbles: true,
          cancelable: true
        }));
      }
      return;
    }
    if (name === "toggle-theme") {
      const nextTheme = theme() === "dark" ? "light" : "dark";
      setTheme(nextTheme);
      action.innerHTML = nextTheme === "dark" ? icons.sun : icons.moon;
      action.setAttribute(
          "aria-label",
          `Switch to ${nextTheme === "dark" ? "light" : "dark"} theme`,
      );
    }
    if (name === "toggle-menu")
      document.querySelector("#main-nav")?.classList.toggle("is-open");
    if (
        name === "close-modal" &&
        ((action.classList.contains("modal-backdrop") &&
                event.target === action) ||
            action.closest(".modal-head"))
    ) {
      event.preventDefault();
      closeModal();
    }
    if (name === "open-car-table") await openCarTable();
    if (name === "open-car") await openCar(action.dataset.carId);
    if (name === "add-admin-car" || name === "edit-admin-car") {
      const editing = name === "edit-admin-car";
      const data = await api.getAdminData();
      const car = editing ?
          data.cars.find((item) => item.id === action.dataset.carId) :
          {
            id: "",
            model: "",
            type: "",
            plate: "",
            area: "A1",
            rate: "",
            status: "AVAILABLE",
            seats: 5,
            fuel: "Petrol",
            transmission: "Automatic",
          };
      if (!car) return;
      const parkingOptions = Array.from({ length: 20 }, (_, index) => `A${index + 1}`)
        .map((area) => `<option value="${area}" ${car.area === area ? "selected" : ""}>${area}</option>`)
        .join("");
      renderModal(
          editing ? "Edit car" : "Add a car",
          `<form id="admin-car-form" data-car-id="${escapeHtml(car.id)}" data-editing="${editing}" class="stack-form">
            <label>Car ID
              <input name="id" value="${escapeHtml(car.id)}" ${editing ? "readonly" : "required"} maxlength="12" />
            </label>
            <label>Model
              <input name="model" required maxlength="120" value="${escapeHtml(car.model)}" />
            </label>
            <label>Type
              <input name="type" required maxlength="50" value="${escapeHtml(car.type)}" />
            </label>
            <label>License plate
              <input name="plate" required maxlength="20" value="${escapeHtml(car.plate)}" />
            </label>
            <label>Parking area
              <select name="area" required>${parkingOptions}</select>
            </label>
            <label>Availability
              <select name="status" required>
                <option value="AVAILABLE" ${car.status === "AVAILABLE" ? "selected" : ""}>Available</option>
                <option value="RENTED" ${car.status === "RENTED" ? "selected" : ""}>Rented</option>
                <option value="MAINTENANCE" ${car.status === "MAINTENANCE" ? "selected" : ""}>Maintenance</option>
              </select>
            </label>
            <label>Daily rate
              <input name="rate" type="number" min="1" step="1" required value="${escapeHtml(car.rate)}" />
            </label>
            <label>Seats
              <input name="seats" type="number" min="1" max="255" step="1" required value="${escapeHtml(car.seats)}" />
            </label>
            <label>Fuel
              <input name="fuel" required maxlength="30" value="${escapeHtml(car.fuel)}" />
            </label>
            <label>Transmission
              <input name="transmission" required maxlength="30" value="${escapeHtml(car.transmission)}" />
            </label>
            <p class="form-error" id="admin-car-error" role="alert" hidden></p>
            <button class="button" type="submit">${editing ? "Save car" : "Add car"}</button>
          </form>`,
      );
      const carForm = modalRoot.querySelector("#admin-car-form");
      carForm?.addEventListener("submit", (submitEvent) => {
        submitEvent.preventDefault();
        submitEvent.stopPropagation();
        saveAdminCarForm(carForm);
      });
    }
    if (
        name === "delete-admin-car" &&
        window.confirm(
            "Delete this car? Cars with reservation history must be kept and set to maintenance.",
        )
    ) {
      try {
        await api.deleteAdminCar(action.dataset.carId);
        const data = await api.getAdminData();
        document.querySelector("#admin-panel").innerHTML = adminPanel(
            data,
            "fleet",
        );
        showToast("Car deleted.", "success");
      } catch (error) {
        showToast(error.message, "error");
      }
    }
    if (name === "edit-admin-transaction") {
      const item = (await api.getAdminData()).transactions.find(
          (row) => row.id === action.dataset.transactionId,
      );
      if (item)
        renderModal(
            "Edit transaction",
            `<form id="admin-transaction-form" data-id="${escapeHtml(item.id)}" class="stack-form">
              <label>Payment method
                <select name="method" required>
                  <option value="Mobile Banking" ${item.method === "Mobile Banking" ? "selected" : ""}>Mobile Banking</option>
                  <option value="Credit Card" ${item.method === "Credit Card" ? "selected" : ""}>Credit Card</option>
                  <option value="Cash" ${item.method === "Cash" ? "selected" : ""}>Cash</option>
                </select>
              </label>
              <label>Amount
                <input type="number" name="amount" min="1" step="1" required value="${Number(item.amount)}" />
              </label>
              <button class="button" type="submit">Save transaction</button>
            </form>`,
        );
    }
    if (
        name === "confirm-in-person-payment" &&
        window.confirm("Confirm that the customer paid in person?")
    ) {
      try {
        await api.updateAdminTransaction(action.dataset.transactionId, {
          status: "Paid",
        });
        const data = await api.getAdminData();
        document.querySelector("#admin-panel").innerHTML = adminPanel(
            data,
            "transactions",
        );
        showToast("Payment confirmed.", "success");
      } catch (error) {
        showToast(error.message, "error");
      }
    }
    if (name === "view-transaction") {
      document.querySelector("[data-admin-tab='transactions']")?.click();
      window.setTimeout(
          () => {
            const row = document.querySelector(
              `#transaction-${CSS.escape(action.dataset.transactionId)}`,
            );
            row?.scrollIntoView({ behavior: "smooth", block: "center" });
            if (!row) return;
            row.classList.remove("transaction-row-highlight");
            void row.offsetWidth;
            row.classList.add("transaction-row-highlight");
            window.setTimeout(() => row.classList.remove("transaction-row-highlight"), 2600);
          },
          250,
      );
    }
    if (name === "edit-admin-user") {
      const users = (await api.getAdminData()).users;
      const user = users.find((item) => item.id === action.dataset.userId);
      if (user)
        renderModal(
            "Edit account",
            `<form id="admin-user-form" data-user-id="${escapeHtml(user.id)}" class="stack-form"><label>Full name<input name="name" required maxlength="120" value="${escapeHtml(user.name)}" /></label><label>Email<input name="email" type="email" required maxlength="190" value="${escapeHtml(user.email)}" /></label><label>Phone<input name="phone" required maxlength="30" value="${escapeHtml(user.phone)}" /></label><label>Role<select name="role"><option value="USER" ${user.role === "USER" ? "selected" : ""}>User</option><option value="STAFF" ${user.role === "STAFF" ? "selected" : ""}>Staff</option><option value="TECHNICIAN" ${user.role === "TECHNICIAN" ? "selected" : ""}>Technician</option><option value="MANAGER" ${user.role === "MANAGER" ? "selected" : ""}>Manager</option>${user.role === "ADMIN" ? `<option value="ADMIN" selected>Admin (existing)</option>` : ""}</select></label><label>New password (optional)<input name="password" type="password" minlength="8" maxlength="72" autocomplete="new-password" placeholder="Leave blank to keep current password" /></label><p class="table-subtext">Setting a new password signs this account out on all devices.</p><button class="button" type="submit">Save account</button></form>`,
        );
    }
    if (name === "add-admin-user") {
      renderModal("Add account", `<form id="admin-create-user-form" class="stack-form"><label>Full name<input name="name" required maxlength="120" /></label><label>Email<input name="email" type="email" required maxlength="190" /></label><label>Phone<input name="phone" required maxlength="30" /></label><label>Temporary password<input name="password" type="password" required minlength="8" maxlength="72" autocomplete="new-password" /></label><label>Role<select name="role" required><option value="USER">User</option><option value="STAFF">Staff</option><option value="TECHNICIAN">Technician</option><option value="MANAGER">Manager</option></select></label><button class="button" type="submit">Create account</button></form><p class="table-subtext">Admin accounts can’t be created here.</p>`);
    }
    if (name === "delete-admin-user" && window.confirm("Disable this account? Its reservation and transaction history will be retained.")) {
      try {
        await api.deleteAdminUser(action.dataset.userId);
        const data = await api.getAdminData();
        document.querySelector("#admin-panel").innerHTML = adminPanel(data, "accounts");
        showToast("Account disabled; history retained.", "success");
      } catch (error) {
        showToast(error.message, "error");
      }
    }
    if (name === "toggle-admin-user") {
      const disabled = action.dataset.disabled !== "true";
      try {
        await api.updateAdminUser(action.dataset.userId, {
          disabled
        });
        const data = await api.getAdminData();
        document.querySelector("#admin-panel").innerHTML = adminPanel(
            data,
            "accounts",
        );
        showToast(
            disabled ? "Account disabled." : "Account enabled.",
            "success",
        );
      } catch (error) {
        showToast(error.message, "error");
      }
    }
    if (name === "edit-admin-rental") {
      const start = new Date(action.dataset.start);
      const end = new Date(action.dataset.end);
      const local = (date) =>
          new Date(date.getTime() - date.getTimezoneOffset() * 60000)
              .toISOString()
              .slice(0, 16);
      const cars = await api.getCars();
      renderModal(
          "Edit reservation",
          `<form id="admin-rental-form" data-rental-id="${escapeHtml(action.dataset.rentalId)}" class="stack-form"><label>Car<select name="carId" required>${cars
              .filter((car) => car.status !== "MAINTENANCE")
              .map(
                  (car) =>
                      `<option value="${escapeHtml(car.id)}" ${car.id === action.dataset.carId ? "selected" : ""}>${escapeHtml(car.model)} (${escapeHtml(car.id)})</option>`,
              )
              .join(
                  "",
              )}</select></label><label>Pickup date<input type="date" lang="en-GB" name="start" value="${start.toISOString().slice(0,10)}" required /></label><label>Return date<input type="date" lang="en-GB" name="end" value="${end.toISOString().slice(0,10)}" required /></label><button class="button" type="submit">Save reservation</button></form>`,
      );
    }
    if (
        name === "cancel-admin-rental" &&
        window.confirm("Cancel this reservation?")
    ) {
      try {
        await api.cancelAdminRental(action.dataset.rentalId);
        const data = await api.getAdminData();
        document.querySelector("#admin-panel").innerHTML = adminPanel(
            data,
            "rentals",
        );
        showToast("Reservation cancelled.", "success");
      } catch (error) {
        showToast(error.message, "error");
      }
    }
    if (name === "choose-car") {
      window.__selectedCarId = action.dataset.carId;
      const draft = readDraft();
      if (draft) {
        draft.carId = action.dataset.carId;
        saveDraft(draft);
      }
      modalRoot.hidden = true;
      const input = document.querySelector("#selected-car");
      if (input) input.value = action.dataset.carId;
      document
          .querySelectorAll(".car-option")
          .forEach((item) =>
              item.classList.toggle(
                  "is-selected",
                  item.dataset.carId === action.dataset.carId,
              ),
          );
      const summary = document.querySelector("#selected-car-summary");
      if (summary) summary.innerHTML = selectedCarSummary(action.dataset.carId);
      routeTo("/rentalform", {
        scrollToTop: false
      });
    }
    if (name === "select-car") {
      window.__selectedCarId = action.dataset.carId;
      const input = document.querySelector("#selected-car");
      if (input) {
        input.value = action.dataset.carId;
        validateRentalField(document.querySelector("#rental-form"), input, true);
      }
      document
          .querySelectorAll(".car-option")
          .forEach((item) => {
            const selected = item.dataset.carId === action.dataset.carId;
            item.classList.toggle("is-selected", selected);
            item.setAttribute("aria-pressed", String(selected));
            const choiceLabel = item.querySelector(".car-option-choice small");
            if (choiceLabel) choiceLabel.textContent = selected ? "Selected" : "Choose";
          });
      const summary = document.querySelector("#selected-car-summary");
      if (summary) summary.innerHTML = selectedCarSummary(action.dataset.carId);
    }
    if (name === "toggle-password") {
      const input = action.parentElement.querySelector("input");
      input.type = input.type === "password" ? "text" : "password";
      action.textContent = input.type === "password" ? "Show" : "Hide";
    }
    if (name === "profile-menu") {
      await openProfileMenu();
    }
    if (name === "logout") {
      try {
        await api.logout();
        closeModal();
        showToast("You have been logged out.", "success");
        routeTo("/homepage");
      } catch (error) {
        showToast(error.message, "error");
      }
    }
    if (name === "cancel-rental") {
      if (window.confirm("Cancel this reservation?")) {
        await api.cancelRental(action.dataset.rentalId);
        localStorage.removeItem("velora-latest-rental");
        showToast("Reservation cancelled.", "success");
        render();
      }
    }
    if (
        name === "confirm-car-pickup" &&
        window.confirm("Confirm that you have picked up the car?")
    ) {
      try {
        const result = await api.confirmRentalPickup(action.dataset.rentalId);
        const cached = getCachedRental();
        if (cached?.id === result.id)
          localStorage.setItem(
              "velora-latest-rental",
              JSON.stringify({
                ...cached,
                pickupConfirmedAt: result.pickupConfirmedAt,
              }),
          );
        showToast("Pickup confirmed.", "success");
        render();
      } catch (error) {
        showToast(error.message, "error");
      }
    }
    if (
        name === "confirm-car-return" &&
        window.confirm(
            "Confirm that you have returned the car to its parking area?",
        )
    ) {
      try {
        const completed = await api.confirmRentalReturn(
            action.dataset.rentalId,
        );
        const cached = getCachedRental();
        if (cached?.id === completed.id)
          localStorage.removeItem("velora-latest-rental");
        showToast(
            "Car return confirmed. Your reservation is now archived.",
            "success",
        );
        render();
      } catch (error) {
        showToast(error.message, "error");
      }
    }
  });
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" || event.shiftKey || event.isComposing) return;
    const textarea = event.target.closest?.("form[data-customer-feedback-reply] textarea");
    if (!textarea) return;
    event.preventDefault();
    const form = textarea.form;
    const submit = form.querySelector("[type='submit']");
    if (!submit || submit.disabled) return;
    if (typeof form.requestSubmit === "function") form.requestSubmit(submit);
    else submit.click();
  });
  document.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (event.target.id === "customer-feedback-form") {
      const form = event.target;
      const submit = form.querySelector("[type='submit']");
      submit.disabled = true;
      try {
        await api.createFeedback(Object.fromEntries(new FormData(form)));
        app.innerHTML = await renderCustomerFeedback();
        startCustomerFeedbackRefresh();
        showToast("Your report was sent to our team.", "success");
      } catch (error) {
        showToast(error.message, "error");
      } finally {
        if (submit.isConnected) submit.disabled = false;
      }
      return;
    }
    if (event.target.matches("[data-customer-feedback-reply]")) {
      const form = event.target;
      const submit = form.querySelector("[type='submit']");
      if (submit) submit.disabled = true;
      try {
        await api.replyToMyFeedback(form.dataset.customerFeedbackReply, new FormData(form).get("message"));
        await refreshCustomerFeedbackHistory();
        showToast("Your message was sent to support.", "success");
      } catch (error) {
        if (error.code === "FEEDBACK_RESOLVED") {
          await refreshCustomerFeedbackHistory().catch(() => {});
        }
        showToast(error.message, "error");
      } finally {
        if (submit?.isConnected) submit.disabled = false;
      }
      return;
    }
    if (event.target.id === "admin-user-form") {
      const form = event.target;
      const values = Object.fromEntries(new FormData(form));
      const passwordChanged = Boolean(values.password);
      if (!passwordChanged) delete values.password;
      try {
        await api.updateAdminUser(
            form.dataset.userId,
            values,
        );
        closeModal();
        if (passwordChanged && api.getCurrentUser()?.id === form.dataset.userId) {
          await api.logout().catch(() => {});
          showToast("Password updated. Please sign in again.", "success");
          routeTo("/login");
          return;
        }
        const data = await api.getAdminData();
        document.querySelector("#admin-panel").innerHTML = adminPanel(
            data,
            "accounts",
        );
        showToast("Account updated.", "success");
      } catch (error) {
        showToast(error.message, "error");
      }
      return;
    }
    if (event.target.id === "admin-create-user-form") {
      try {
        await api.createAdminUser(Object.fromEntries(new FormData(event.target)));
        closeModal();
        const data = await api.getAdminData();
        document.querySelector("#admin-panel").innerHTML = adminPanel(data, "accounts");
        showToast("Account created.", "success");
      } catch (error) {
        showToast(error.message, "error");
      }
      return;
    }
    if (event.target.id === "admin-rental-form") {
      try {
        const values = Object.fromEntries(new FormData(event.target));
        values.start = values.start;
        values.end = values.end;
        await api.updateAdminRental(
            event.target.dataset.rentalId,
            values,
        );
        closeModal();
        const data = await api.getAdminData();
        document.querySelector("#admin-panel").innerHTML = adminPanel(
            data,
            "rentals",
        );
        showToast("Reservation updated.", "success");
      } catch (error) {
        showToast(error.message, "error");
      }
      return;
    }
    if (event.target.id === "admin-car-form") {
      const form = event.target;
      const errorBox = form.querySelector("#admin-car-error");
      if (!form.reportValidity()) {
        if (errorBox) {
          errorBox.textContent =
              "Complete the required car fields with valid values.";
          errorBox.hidden = false;
        }
        showToast("Check the highlighted car fields before saving.", "error");
        return;
      }
      const values = Object.fromEntries(new FormData(form));
      delete values.id;
      values.rate = Number(values.rate);
      values.seats = Number(values.seats);
      const submit = form.querySelector("[type='submit']");
      if (submit) {
        submit.disabled = true;
        submit.textContent = "Saving…";
      }
      try {
        if (form.dataset.editing === "true")
          await api.updateAdminCar(form.dataset.carId, values);
        else await api.createAdminCar(Object.fromEntries(new FormData(form)));
        closeModal();
        const data = await api.getAdminData();
        document.querySelector("#admin-panel").innerHTML = adminPanel(
            data,
            "fleet",
        );
        showToast("Car saved.", "success");
      } catch (error) {
        if (submit) {
          submit.disabled = false;
          submit.textContent =
              form.dataset.editing === "true" ? "Save car" : "Add car";
        }
        if (errorBox) {
          errorBox.textContent = error.message;
          errorBox.hidden = false;
        }
        showToast(error.message, "error");
      }
      return;
    }
    if (event.target.id === "admin-transaction-form") {
      const payload = Object.fromEntries(new FormData(event.target));
      payload.amount = Number(payload.amount);
      try {
        await api.updateAdminTransaction(event.target.dataset.id, payload);
        closeModal();
        const data = await api.getAdminData();
        document.querySelector("#admin-panel").innerHTML = adminPanel(
            data,
            "transactions",
        );
        showToast("Transaction updated.", "success");
      } catch (error) {
        showToast(error.message, "error");
      }
      return;
    }
    handleForm(event.target);
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !modalRoot.hidden) closeModal();
  });
  document.addEventListener("change", async (event) => {
    if (event.target.matches(".car-filter")) {
      refreshCarFilters();
    }
    if (event.target.matches("[name='paymentTiming']")) {
      syncPaymentChoices(event.target.form);
    }
    if (event.target.matches("[name='paymentMethod']")) {
      document
          .querySelectorAll(".payment-method")
          .forEach((label) =>
              label.classList.toggle(
                  "is-selected",
                  label.contains(event.target) && event.target.checked,
              ),
          );
    }
  });
  document.addEventListener("click", async (event) => {
    const action = event.target.closest("[data-action]");
    if (
        action && [
          "edit-admin-user",
          "add-admin-user",
          "delete-admin-user",
          "toggle-admin-user",
          "edit-admin-rental",
          "cancel-admin-rental",
          "add-admin-car",
          "edit-admin-car",
          "delete-admin-car",
          "edit-admin-transaction",
          "view-transaction",
          "confirm-in-person-payment",
          "save-admin-car",
        ].includes(action.dataset.action)
    )
      return;
    const tab = event.target.closest("[data-admin-tab]");
    if (!tab) return;
    const panel = document.querySelector("#admin-panel");
    try {
      const data = await api.getAdminData();
      document
          .querySelectorAll("[data-admin-tab]")
          .forEach((item) => item.classList.toggle("is-active", item === tab));
      if (panel) panel.innerHTML = adminPanel(data, tab.dataset.adminTab);
    } catch (error) {
      showToast(error.message, "error");
    }
  });
  document.addEventListener("input", (event) => {
    if (event.target.id === "car-search") refreshCarFilters(true);
  });
  window.addEventListener("popstate", render);
}

function refreshCarFilters(debounce = false) {
  window.clearTimeout(carFilterTimer);
  const requestId = ++carFilterRequest;
  const update = async () => {
    const tableBody = document.querySelector(".car-table tbody");
    if (!tableBody) return;
    const filters = {
      status: document.querySelector("#car-status")?.value || "ALL",
      search: document.querySelector("#car-search")?.value || "",
      area: window.__carData?.area || "ALL",
      type: document.querySelector("#car-type")?.value || window.__carData?.type || "ALL",
    };
    try {
      const cars = await api.getCars(filters);
      if (requestId !== carFilterRequest || !tableBody.isConnected) return;
      window.__carData = {
        ...window.__carData,
        ...filters,
        cars
      };
      tableBody.innerHTML = cars.length ?
          cars.map(carRow).join("") :
          '<tr><td colspan="6" class="table-empty">No cars match this search.</td></tr>';
    } catch (error) {
      if (requestId === carFilterRequest) showToast(error.message, "error");
    }
  };
  if (debounce) carFilterTimer = window.setTimeout(update, 180);
  else update();
}

function renderReservationRoadmapLocations(rental) {
  if (!rental) return;
  const areas = [rental.pickupArea, rental.returnArea];
  document
      .querySelectorAll(".reservation-roadmap .roadmap-stop")
      .forEach((stop, index) => {
        const area = areas[index];
        if (!area) return;
        let location = stop.querySelector(":scope > span:last-child");
        if (!location) {
          location = document.createElement("span");
          stop.append(location);
        }
        location.textContent = `Parking ${area}`;
      });
}

// App rendering and route lifecycle
async function render() {
  if (adminRefreshTimer) {
    window.clearInterval(adminRefreshTimer);
    adminRefreshTimer = null;
  }
  if (feedbackRefreshStop) {
    feedbackRefreshStop();
    feedbackRefreshStop = null;
  }
  setTheme(theme());
  const path = currentPath();
  try {
    await api.loadCurrentUser();
  } catch (error) {
    app.innerHTML = shell(
        `<section class="empty-state section-wrap"><span class="eyebrow">Connection error</span><h1>${escapeHtml(error.message)}</h1><button class="button" data-action="retry">Try again ${icons.arrow}</button></section>`,
    );
    return;
  }
  if (api.getCurrentUser()?.role === "ADMIN") {
    try {
      window.__adminDashboardPath = await api.getAdminDashboardPath();
    } catch {
      window.__adminDashboardPath = null;
    }
  }
  if (path === "/login") {
    app.innerHTML = renderLogin();
    return;
  }
  if (path === "/registration") {
    app.innerHTML = renderRegistration();
    return;
  }
  if (path === "/cardetails") {
    const filters = {
      status: "ALL",
      search: "",
      area: "ALL",
      type: "ALL",
      ...(window.__carData || {}),
    };
    const [cars, allCars] = await Promise.all([
      api.getCars(filters),
      api.getCars(),
    ]);
    const types = [...new Set(allCars.map((car) => car.type))];
    window.__carData = {
      ...filters,
      cars,
      types
    };
    app.innerHTML = renderCars();
    return;
  }
  if (path === window.__adminDashboardPath && window.__adminDashboardPath) {
    app.innerHTML = await renderAdmin();
    adminRefreshTimer = window.setInterval(refreshAdminDashboard, 10000);
    return;
  }
  if (path === "/rentalform") {
    if (api.getCurrentUser()) {
      try {
        window.__bookingCars = await api.getCars({
          status: "AVAILABLE"
        });
      } catch (error) {
        app.innerHTML = shell(
            `<section class="empty-state section-wrap"><span class="eyebrow">Fleet unavailable</span><h1>We couldn't load the cars.</h1><p>${escapeHtml(error.message)}</p><a class="button" href="/rentalform" data-route="/rentalform">Try again ${icons.arrow}</a></section>`,
            "/rentalform",
        );
        return;
      }
    } else {
      window.__bookingCars = [];
    }
    app.innerHTML = renderRentalForm();
    const rentalForm = app.querySelector("#rental-form");
    if (rentalForm) {
      const backLink = document.createElement("a");
      backLink.className = "button button-small payment-back-link";
      backLink.href = "/cardetails";
      backLink.dataset.route = "/cardetails";
      backLink.dataset.saveRentalDraft = "true";
      backLink.textContent = "← Back to car selection";
      rentalForm.prepend(backLink);
      restoreRentalDraft(rentalForm);
      setupRentalFormValidation(rentalForm);
      const submitButton = rentalForm.querySelector(
          'button[type="submit"], button:not([type])',
      );
      if (submitButton) submitButton.disabled = !window.__bookingCars.length;
    }
    return;
  }
  if (path === "/payment") {
    app.innerHTML = renderPayment();
    const paymentForm = app.querySelector("#payment-form");
    if (paymentForm) {
      syncPaymentChoices(paymentForm);
      const backLink = document.createElement("a");
      backLink.className = "button button-small payment-back-link";
      backLink.href = "/rentalform";
      backLink.dataset.route = "/rentalform";
      backLink.textContent = "← Back to reservation information";
      paymentForm.prepend(backLink);
    }
    return;
  }
  if (path === "/rentaldetails") {
    app.innerHTML = await renderRentalDetails();
    renderReservationRoadmapLocations(getCachedRental());
    if (!["STAFF", "MANAGER", "ADMIN"].includes(api.getCurrentUser()?.role)) {
      app
          .querySelectorAll('[data-action="confirm-car-pickup"], [data-action="confirm-car-return"]')
          .forEach((button) => button.remove());
    }
    return;
  }
  if (path === "/feedback") {
    app.innerHTML = await renderCustomerFeedback();
    startCustomerFeedbackRefresh();
    return;
  }
  app.innerHTML = renderHome();
}

bindGlobalEvents();
render();
