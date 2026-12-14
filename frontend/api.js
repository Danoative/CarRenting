const API_BASE_URL = (window.__VELORA_API_BASE__ || `${window.location.origin}/api`).replace(/\/$/, "");
let currentUser = null;
let sessionLoaded = false;
let sessionRequest;
let adminDashboardPath = null;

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
  async login(credentials) { currentUser = await request("/auth/login", { method: "POST", body: credentials }); sessionLoaded = true; return currentUser; },
  async register(details) { currentUser = await request("/auth/register", { method: "POST", body: details }); sessionLoaded = true; return currentUser; },
  async logout() { try { await request("/auth/logout", { method: "POST" }); } finally { currentUser = null; sessionLoaded = true; } },
  async getCars({ status = "ALL", area = "ALL", type = "ALL", search = "", sort } = {}) {
    const query = new URLSearchParams();
    if (status !== "ALL") query.set("status", status);
    if (area !== "ALL") query.set("area", area);
    if (type !== "ALL") query.set("type", type);
    if (search.trim()) query.set("search", search.trim());
    if (sort) query.set("sort", sort);
    return request(`/cars${query.size ? `?${query}` : ""}`);
  },
  async createRental(payload) { return request("/rentals", { method: "POST", body: payload }); },
  async getMyRental() { return request("/rentals/me"); },
  async getMyRentalHistory() { return request("/rentals/history"); },
  async createFeedback(report) { return request("/feedback", { method: "POST", body: report }); },
  async getMyFeedback() { return request("/feedback/me"); },
  async replyToMyFeedback(id, message) { return request(`/feedback/me/${encodeURIComponent(id)}/replies`, { method: "POST", body: { message } }); },
  async getStaffFeedback() { return request("/staff/feedback"); },
  async updateStaffFeedback(id, status) { return request(`/staff/feedback/${encodeURIComponent(id)}`, { method: "PATCH", body: { status } }); },
  async replyToFeedback(id, message) { return request(`/staff/feedback/${encodeURIComponent(id)}/replies`, { method: "POST", body: { message } }); },
  async createStaffReport(report) { return request("/staff/reports", { method: "POST", body: report }); },
  async getStaffReports() { return request("/staff/reports"); },
  async replyToStaffReport(id, message) { return request(`/staff/reports/${encodeURIComponent(id)}/replies`, { method: "POST", body: { message } }); },
  async updateStaffReport(id, status) { return request(`/staff/reports/${encodeURIComponent(id)}`, { method: "PATCH", body: { status } }); },
  async cancelRental(id) { return request(`/rentals/${encodeURIComponent(id)}`, { method: "DELETE" }); },
  async confirmRentalReturn(id) { return request(`/rentals/${encodeURIComponent(id)}/return`, { method: "POST" }); },
  async confirmRentalPickup(id) { return request(`/rentals/${encodeURIComponent(id)}/pickup`, { method: "POST" }); },
  async getStaffRentals() { return request("/staff/rentals"); },
  async confirmStaffPayment(rentalId) { return request(`/staff/rentals/${encodeURIComponent(rentalId)}/payment`, { method:"POST" }); },
  async updateStaffPaymentMethod(rentalId, method) { return request(`/staff/rentals/${encodeURIComponent(rentalId)}/payment`, { method:"PATCH", body:{ method } }); },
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
