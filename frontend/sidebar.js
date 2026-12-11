const icons = {
  reservations: '<svg viewBox="0 0 24 24"><rect x="4" y="5" width="16" height="15" rx="2"/><path d="M8 3v4m8-4v4M4 10h16m-11 4h3m-3 3h7"/></svg>',
  feedback: '<svg viewBox="0 0 24 24"><path d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5H7l-4 2 1.4-4.1A7.5 7.5 0 1 1 20 11.5Z"/><path d="M9 11h.01M13 11h.01M17 11h.01"/></svg>',
  report: '<svg viewBox="0 0 24 24"><path d="M5 3.5h14v17H5z"/><path d="M8 8h8m-8 4h8m-8 4h5"/></svg>',
  inbox: '<svg viewBox="0 0 24 24"><path d="M4 5h16l1 11h-6l-2 3h-2l-2-3H3L4 5Z"/><path d="M4 11h4l2 3h4l2-3h4"/></svg>',
  maintenance: '<svg viewBox="0 0 24 24"><path d="M14 6a5 5 0 0 0-6.7 6.7l-4.8 4.8a2 2 0 0 0 2.8 2.8l4.8-4.8A5 5 0 0 0 17 9l-3 3-3-3 3-3Z"/><path d="m15 4 5 5"/></svg>',
  operations: '<svg viewBox="0 0 24 24"><path d="M4 5h16v15H4z"/><path d="M8 9h8m-8 4h8m-8 4h5"/></svg>',
};

export function setSidebarIcon(element, iconName) {
  if (!element || !icons[iconName]) return;
  element.querySelector(":scope > .sidebar-icon")?.remove();
  for (const child of [...element.childNodes]) {
    if (child.nodeType === Node.TEXT_NODE) {
      const text = child.textContent.replace(/^\s*[^\p{L}\p{N}]+\s*/u, "");
      if (text.trim()) child.textContent = text;
      else child.remove();
    } else if (child.matches?.("span") && !child.childElementCount) {
      const text = child.textContent.replace(/^\s*[^\p{L}\p{N}]+\s*/u, "");
      if (text.trim()) child.textContent = text;
      else if (child.textContent.trim()) child.remove();
    }
  }
  const icon = document.createElement("span");
  icon.className = "sidebar-icon";
  icon.setAttribute("aria-hidden", "true");
  icon.innerHTML = icons[iconName];
  element.prepend(icon);
}

export function setSidebarNotification(element, count, description) {
  if (!element) return;
  let badge = element.querySelector(":scope > .sidebar-notification");
  if (!badge) {
    badge = document.createElement("span");
    badge.className = "sidebar-notification";
    badge.setAttribute("aria-hidden", "true");
    element.append(badge);
  }
  const total = Math.max(0, Number(count) || 0);
  badge.textContent = total > 99 ? "99+" : String(total);
  badge.hidden = total === 0;

  if (!("sidebarOriginalLabel" in element.dataset)) {
    element.dataset.sidebarOriginalLabel = element.getAttribute("aria-label") || "";
  }
  if (total) {
    const label = element.querySelector(":scope > span:not(.sidebar-icon):not(.sidebar-notification)")?.textContent.trim() || element.textContent.replace(badge.textContent, "").trim();
    element.setAttribute("aria-label", `${label}, ${total} ${description}`);
  } else if (element.dataset.sidebarOriginalLabel) {
    element.setAttribute("aria-label", element.dataset.sidebarOriginalLabel);
  } else {
    element.removeAttribute("aria-label");
  }
}