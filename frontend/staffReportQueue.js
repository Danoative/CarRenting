const escapeHtml = (value = "") => String(value).replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[character]));

function displayDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Unknown date" : date.toLocaleString([], { dateStyle: "medium", timeStyle: "short" });
}

export function renderStaffReportQueue(reports, { canReply = false } = {}) {
  return reports.map((report) => {
    const replies = (report.replies ?? []).map((reply) => `<article class="staff-report-reply"><strong>${escapeHtml(reply.author_role === "MANAGER" || reply.author_role === "ADMIN" ? "Manager" : "Staff")} · ${escapeHtml(reply.author_name)}</strong><p>${escapeHtml(reply.message)}</p><small>${escapeHtml(displayDate(reply.created_at))}</small></article>`).join("");
    const staffLabel = report.staff_name ? `<small>From ${escapeHtml(report.staff_name)} · ${escapeHtml(report.staff_role)}</small>` : "";
    const replyForm = canReply && report.status !== "Resolved" ? `<form class="staff-report-reply-form" data-staff-report-reply="${escapeHtml(report.id)}"><label>Reply to staff<textarea name="message" rows="3" maxlength="2000" placeholder="Write a private response..." required></textarea></label><button class="button button-small button-outline" type="submit">Send reply</button></form>` : "";
    const statusAction = canReply ? `<div class="staff-report-actions"><button class="button button-small button-outline" type="button" data-staff-report-status="${escapeHtml(report.id)}" data-next-status="${report.status === "Resolved" ? "Open" : "Resolved"}">${report.status === "Resolved" ? "Reopen report" : "Mark resolved"}</button></div>` : "";
    return `<article class="staff-report-card"><div class="staff-report-meta"><div><span class="feedback-category">${escapeHtml(report.category)}</span>${staffLabel}</div><span class="feedback-status feedback-status-${escapeHtml(report.status.toLowerCase().replace(/[^a-z]+/g, "-"))}">${escapeHtml(report.status)}</span></div><p>${escapeHtml(report.message)}</p><small>Sent ${escapeHtml(displayDate(report.created_at))}</small>${replies ? `<div class="staff-report-replies"><strong>Manager replies</strong>${replies}</div>` : "<p class='feedback-empty'>No Manager reply yet.</p>"}${statusAction}${replyForm}</article>`;
  }).join("") || "<p class='feedback-empty'>No internal reports yet.</p>";
}

export function bindStaffReportQueue(onReply, onStatusUpdate) {
  document.addEventListener("click", async (event) => {
    const button = event.target.closest("[data-staff-report-status]");
    if (!button || !onStatusUpdate) return;
    button.disabled = true;
    try {
      await onStatusUpdate(button.dataset.staffReportStatus, button.dataset.nextStatus);
    } finally {
      if (button.isConnected) button.disabled = false;
    }
  });

  document.addEventListener("submit", async (event) => {
    const form = event.target.closest("[data-staff-report-reply]");
    if (!form) return;
    event.preventDefault();
    const button = form.querySelector("[type='submit']");
    button.disabled = true;
    try {
      await onReply(form.dataset.staffReportReply, new FormData(form).get("message"));
    } finally {
      if (button.isConnected) button.disabled = false;
    }
  });
}