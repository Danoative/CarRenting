const API_BASE_URL = (
  process.env.VELORA_API_BASE_URL || `http://127.0.0.1:${process.env.PORT || 5173}/api`
).replace(/\/+$/, "");

const PAGE_ROLES = Object.freeze({
  "staff.html": ["STAFF", "MANAGER", "ADMIN"],
  "technician.html": ["TECHNICIAN", "MANAGER", "ADMIN"],
  "manager.html": ["MANAGER", "ADMIN"],
});

function requiredRolesForPage(relativePath) {
  const normalizedPath = relativePath.replace(/\\/g, "/").toLowerCase();
  return PAGE_ROLES[normalizedPath] ?? null;
}

async function authorizePage(cookieHeader, allowedRoles, fetcher = fetch) {
  if (typeof cookieHeader !== "string" || !cookieHeader.trim()) {
    return "unauthenticated";
  }

  try {
    const response = await fetcher(`${API_BASE_URL}/me`, {
      headers: { cookie: cookieHeader },
      signal: AbortSignal.timeout(5000),
    });

    if (response.status === 401) return "unauthenticated";
    if (!response.ok) return "unavailable";

    const user = await response.json();
    return allowedRoles.includes(user?.role) ? "allowed" : "forbidden";
  } catch {
    return "unavailable";
  }
}

module.exports = { authorizePage, requiredRolesForPage };