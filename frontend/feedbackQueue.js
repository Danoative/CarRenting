const escapeHtml = (value = "") => String(value).replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[character]));
const statuses = ["Open", "In progress", "Resolved"];

function displayDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Unknown date" : date.toLocaleString([], { dateStyle: "medium", timeStyle: "short" });
}

export function renderFeedbackQueue(reports) {
  return reports.map((report) => {
    const replies = (report.replies ?? []).map((reply) => {
      const role = { USER: "Customer", STAFF: "Staff", MANAGER: "Manager", ADMIN: "Admin" }[reply.author_role] || "Velora team";
      const direction = reply.author_role === "USER" ? "chat-bubble--incoming" : "chat-bubble--outgoing";
      return `<article class="feedback-reply chat-bubble ${direction}"><strong>${role} · ${escapeHtml(reply.author_name)}</strong><p>${escapeHtml(reply.message)}</p><small>${escapeHtml(displayDate(reply.created_at))}</small></article>`;
    }).join("");
    const resolved = report.status === "Resolved";
    const nextStatus = report.status === "Resolved" ? "Open" : "Resolved";
    const statusAction = report.status === "Resolved" ? "Reopen report" : "Mark resolved";
    const replyForm = resolved ? "" : `<form class="feedback-reply-form" data-feedback-reply="${escapeHtml(report.id)}"><label>Reply to customer<textarea name="message" rows="3" maxlength="2000" placeholder="Write a helpful response..." required></textarea></label><button class="button button-small button-outline" type="submit">Send reply</button></form>`;
    const closedNotice = resolved ? `<p class="feedback-pending-reply feedback-chat-closed" role="status">Conversation closed. Reopen the report to reply again.</p>` : "";
    const conversation = `<div class="feedback-replies chat-transcript" aria-label="Conversation"><strong>Conversation</strong><article class="feedback-reply chat-bubble chat-bubble--incoming"><strong>Customer · ${escapeHtml(report.user_name)}</strong><p>${escapeHtml(report.message)}</p><small>${escapeHtml(displayDate(report.created_at))}</small></article>${replies}</div>`;
    return `<article class="customer-feedback-card"><div class="customer-feedback-meta"><div><span class="feedback-category">${escapeHtml(report.category)}</span><strong>${escapeHtml(report.user_name)}</strong><small>${escapeHtml(report.user_email)} · ${escapeHtml(displayDate(report.created_at))}</small></div><span class="feedback-status feedback-status-${escapeHtml(report.status.toLowerCase().replace(/[^a-z]+/g, "-"))}">${escapeHtml(report.status)}</span></div>${conversation}${replyForm}${closedNotice}<div class="customer-feedback-actions"><label>Update status<select data-feedback-status>${statuses.map((status) => `<option ${status === report.status ? "selected" : ""}>${status}</option>`).join("")}</select></label><button class="button button-small button-outline" type="button" data-feedback-update="${escapeHtml(report.id)}">Save status</button><button class="button button-small button-outline" type="button" data-feedback-close="${escapeHtml(report.id)}" data-next-status="${nextStatus}">${statusAction}</button></div></article>`;
  }).join("") || "<p class='feedback-empty'>No customer reports yet.</p>";
}

export function bindFeedbackQueue(onUpdate, onReply) {
  document.addEventListener("click", async (event) => {
    const button = event.target.closest("[data-feedback-update], [data-feedback-close]");
    if (!button) return;
    const status = button.dataset.nextStatus || button.closest(".customer-feedback-card")?.querySelector("[data-feedback-status]")?.value;
    if (!status) return;
    const feedbackId = button.dataset.feedbackUpdate || button.dataset.feedbackClose;
    button.disabled = true;
    try {
      await onUpdate(feedbackId, status);
    } finally {
      if (button.isConnected) button.disabled = false;
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" || event.shiftKey || event.isComposing) return;
    const textarea = event.target.closest?.("form[data-feedback-reply] textarea");
    if (!textarea) return;
    event.preventDefault();
    const form = textarea.form;
    const button = form.querySelector("[type='submit']");
    if (!button || button.disabled) return;
    if (typeof form.requestSubmit === "function") form.requestSubmit(button);
    else button.click();
  });

  document.addEventListener("submit", async (event) => {
    const form = event.target.closest("[data-feedback-reply]");
    if (!form || !onReply) return;
    event.preventDefault();
    const button = form.querySelector("[type='submit']");
    button.disabled = true;
    try {
      await onReply(form.dataset.feedbackReply, new FormData(form).get("message"));
    } finally {
      if (button.isConnected) button.disabled = false;
    }
  });
}