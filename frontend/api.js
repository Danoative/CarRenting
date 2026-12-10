const API_HOST = window.location.hostname || "localhost";
const API_BASE_URL = (window.__VELORA_API_BASE__ || `http://${API_HOST}:4000/api`).replace(/\/$/, "");
let currentUser = null;
let sessionLoaded = false;
let sessionRequest;
let adminDashboardPath = null;

function getDeviceId() {
  const key = "velora-device-id";
  let id;
  try { id = localStorage.getItem(key); } catch { /* use a page-session ID below */ }
  if (!id) {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
      id = crypto.randomUUID();
    } else {
      const bytes = new Uint8Array(16);
      if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
        crypto.getRandomValues(bytes);
      } else {
        for (let index = 0; index < bytes.length; index += 1) bytes[index] = Math.floor(Math.random() * 256);
      }
      bytes[6] = (bytes[6] & 0x0f) | 0x40;
      bytes[8] = (bytes[8] & 0x3f) | 0x80;
      const hex = [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
      id = `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
    }
    try { localStorage.setItem(key, id); } catch { /* storage can be disabled */ }
  }
  return id;
}

async function request(path, { method = "GET", body, ...options } = {}) {
  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      method,
      credentials: "include",
      headers: { ...(body === undefined ? {} : { "Content-Type": "application/json" }), ...options.headers },
      ...(body === undefined ? {} : { body: JSON.stringify(body) })
    });
  } catch {
    throw new Error("Could not reach the Velora API. Check that the backend is running.");
  }
  if (response.status === 204) return null;
  const contentType = response.headers.get("content-type") || "";
  const data = contentType.includes("application/json") ? await response.json() : null;
  if (!response.ok) {
    const error = new Error(data?.message || `Request failed (${response.status}).`);
    error.status = response.status;
    error.code = data?.error;
    if (response.status === 401 && path !== "/auth/login" && path !== "/auth/register") currentUser = null;
    throw error;
  }
  return data;
}

async function loadCurrentUser() {
  if (sessionLoaded) return currentUser;
  if (!sessionRequest) {
    sessionRequest = request("/me").then((user) => (currentUser = user)).catch((error) => {
      if (error.status === 401 || error.status === 403) return (currentUser = null);
      throw error;
    }).finally(() => { sessionLoaded = true; sessionRequest = null; });
  }
  return sessionRequest;
}

export const api = {
  mode: "http",
  baseUrl: API_BASE_URL,
  getCurrentUser() { return currentUser; },
  async loadCurrentUser() { return loadCurrentUser(); },
  async getAdminDashboardPath() {
    if (!adminDashboardPath) {
      const result = await request("/admin/dashboard-address");
      adminDashboardPath = result.path;
    }
    return adminDashboardPath;
  },
  async login(credentials) { currentUser = await request("/auth/login", { method: "POST", body: { ...credentials, deviceId: getDeviceId() } }); sessionLoaded = true; return currentUser; },
  async register(details) { currentUser = await request("/auth/register", { method: "POST", body: { ...details, deviceId: getDeviceId() } }); sessionLoaded = true; return currentUser; },
  async logout() { try { await request("/auth/logout", { method: "POST" }); } finally { currentUser = null; sessionLoaded = true; } },
  async getCars({ status = "ALL", search = "", sort } = {}) {
    const query = new URLSearchParams();
    if (status !== "ALL") query.set("status", status);
    if (search.trim()) query.set("search", search.trim());
    if (sort) query.set("sort", sort);
    return request(`/cars${query.size ? `?${query}` : ""}`);
  },
  async createRental(payload) { return request("/rentals", { method: "POST", body: payload }); },
  async getMyRental() { return request("/rentals/me"); },
  async cancelRental(id) { return request(`/rentals/${encodeURIComponent(id)}`, { method: "DELETE" }); },
  async confirmRentalReturn(id) { return request(`/rentals/${encodeURIComponent(id)}/return`, { method: "POST" }); },
  async confirmRentalPickup(id) { return request(`/rentals/${encodeURIComponent(id)}/pickup`, { method: "POST" }); },
  async getStaffRentals() { return request("/staff/rentals"); },
  async createMaintenanceReport(report) { return request("/staff/maintenance", { method: "POST", body: report }); },
  async createTechnicianRepairRequest(report) { return request("/technician/maintenance", { method: "POST", body: report }); },
  async getMaintenanceReports() { return request("/technician/maintenance"); },
  async getManagerReports() { return request("/staff/maintenance"); },
  async updateMaintenanceReport(id, status) { return request(`/technician/maintenance/${encodeURIComponent(id)}`, { method: "PATCH", body: { status } }); },
  async getAdminData() {
    const [summary, users, rentals, transactions, cars] = await Promise.all([
      request("/admin/summary"), request("/admin/users"), request("/admin/rentals"), request("/admin/transactions"), request("/cars")
    ]);
    return { summary, users, rentals, transactions, cars };
  },
  async updateAdminUser(id, changes) { return request(`/admin/users/${encodeURIComponent(id)}`, { method: "PATCH", body: changes }); },
  async createAdminUser(account) { return request("/admin/users", { method: "POST", body: account }); },
  async deleteAdminUser(id) { return request(`/admin/users/${encodeURIComponent(id)}`, { method: "DELETE" }); },
  async updateAdminRental(id, changes) { return request(`/admin/rentals/${encodeURIComponent(id)}`, { method: "PATCH", body: changes }); },
  async cancelAdminRental(id) { return request(`/admin/rentals/${encodeURIComponent(id)}`, { method: "DELETE" }); },
  async createAdminCar(car) { return request("/admin/cars", { method: "POST", body: car }); },
  async updateAdminCar(id, car) { return request(`/admin/cars/${encodeURIComponent(id)}`, { method: "PATCH", body: car }); },
  async deleteAdminCar(id) { return request(`/admin/cars/${encodeURIComponent(id)}`, { method: "DELETE" }); },
  async updateAdminTransaction(id, changes) { return request(`/admin/transactions/${encodeURIComponent(id)}`, { method: "PATCH", body: changes }); }
};
