const STORAGE_KEY = "velora-mock-store-v1";
const SESSION_KEY = "velora-session";
const API_BASE_URL = window.__VELORA_API_BASE__ || "http://localhost:4000/api";

const seedStore = {
  users: [
    {
      id: "USR-1001",
      name: "Demo Customer",
      email: "demo@velora.test",
      role: "USER",
      phone: "+84 901 234 567",
      sessionExpiresAt: null,
      status: "Offline"
    },
    {
      id: "ADM-0001",
      name: "Velora Admin",
      email: "admin@velora.test",
      role: "ADMIN",
      phone: "+84 901 000 001",
      sessionExpiresAt: null,
      status: "Offline"
    },
    {
      id: "USR-1002",
      name: "Linh Tran",
      email: "linh.tran@example.com",
      role: "USER",
      phone: "+84 912 111 222",
      sessionExpiresAt: null,
      status: "Offline"
    }
  ],
  cars: [
    { id: "CAR-001", model: "Toyota Corolla Cross", type: "SUV", plate: "51K-902.18", area: "A1", rate: 980000, status: "AVAILABLE", seats: 5, fuel: "Hybrid", transmission: "Automatic", accent: "sage" },
    { id: "CAR-002", model: "Mazda CX-5 Premium", type: "SUV", plate: "51H-314.06", area: "A1", rate: 1200000, status: "RENTED", seats: 5, fuel: "Petrol", transmission: "Automatic", accent: "ocean" },
    { id: "CAR-003", model: "Honda City RS", type: "Sedan", plate: "30L-118.42", area: "B1", rate: 720000, status: "AVAILABLE", seats: 5, fuel: "Petrol", transmission: "Automatic", accent: "coral" },
    { id: "CAR-004", model: "Kia Carnival Signature", type: "MPV", plate: "51G-660.77", area: "B1", rate: 1650000, status: "MAINTENANCE", seats: 7, fuel: "Diesel", transmission: "Automatic", accent: "gold" },
    { id: "CAR-005", model: "VinFast VF 8", type: "Electric SUV", plate: "50LD-086.20", area: "A1", rate: 1450000, status: "AVAILABLE", seats: 5, fuel: "Electric", transmission: "Automatic", accent: "violet" }
  ],
  rentals: [
    {
      id: "REN-2048",
      transactionId: "TXN-847201",
      userId: "USR-1002",
      userName: "Linh Tran",
      carId: "CAR-002",
      carModel: "Mazda CX-5 Premium",
      driverLicenseId: "B2-884193",
      driverClass: "B2",
      phone: "+84 912 111 222",
      email: "linh.tran@example.com",
      nationality: "Vietnamese",
      address: "District 3, Ho Chi Minh City",
      birthYear: 1997,
      start: "2026-11-28T09:00",
      end: "2026-11-30T09:00",
      paymentMethod: "Mobile Banking",
      paymentTiming: "Pay in advance",
      total: 2400000,
      status: "Confirmed",
      createdAt: "2026-11-26T13:10:00"
    }
  ],
  transactions: [
    { id: "TXN-847201", rentalId: "REN-2048", userName: "Linh Tran", amount: 2400000, method: "Mobile Banking", status: "Paid", createdAt: "2026-11-26T13:12:00" }
  ]
};

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function loadStore() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved ? { ...clone(seedStore), ...JSON.parse(saved) } : clone(seedStore);
  } catch {
    return clone(seedStore);
  }
}

function saveStore(store) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch {
    // The mock layer still works in private browsing; persistence is best effort.
  }
}

function saveSession(user) {
  const expiresAt = Date.now() + 1000 * 60 * 60 * 8;
  const session = { user, expiresAt, sessionKey: `sess_${crypto.randomUUID?.() || Date.now()}` };
  try {
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    document.cookie = `velora_session=${session.sessionKey}; Max-Age=28800; Path=/; SameSite=Lax`;
  } catch {
    // Session state remains available for this page through the in-memory fallback below.
  }
  return session;
}

function readSession() {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const session = JSON.parse(raw);
    if (!session.expiresAt || session.expiresAt < Date.now()) {
      localStorage.removeItem(SESSION_KEY);
      return null;
    }
    return session;
  } catch {
    return null;
  }
}

function currentUser() {
  const session = readSession();
  if (!session) return null;
  return session.user;
}

function delay(value) {
  return new Promise((resolve) => window.setTimeout(() => resolve(clone(value)), 180));
}

function newId(prefix) {
  return `${prefix}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
}

export const mockCatalog = seedStore.cars;

export const api = {
  mode: "mock",
  baseUrl: API_BASE_URL,

  getCurrentUser() {
    return currentUser();
  },

  async login({ email, password }) {
    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail || password.length < 6) throw new Error("Enter a valid email and a password with at least 6 characters.");

    const store = loadStore();
    let user = store.users.find((candidate) => candidate.email.toLowerCase() === normalizedEmail);
    if (!user) {
      user = { id: newId("USR"), name: normalizedEmail.split("@")[0].replace(/[._-]/g, " "), email: normalizedEmail, role: "USER", phone: "", sessionExpiresAt: null, status: "Offline" };
      store.users.push(user);
    }
    const session = saveSession(user);
    const storedUser = store.users.find((candidate) => candidate.id === user.id);
    storedUser.status = "Online";
    storedUser.sessionExpiresAt = new Date(session.expiresAt).toISOString();
    saveStore(store);
    return delay(user);
  },

  async register({ name, email, password, phone }) {
    if (!name.trim() || !email.trim() || password.length < 6 || !phone.trim()) throw new Error("Complete every required field. Passwords must be at least 6 characters.");
    const store = loadStore();
    if (store.users.some((candidate) => candidate.email.toLowerCase() === email.trim().toLowerCase())) throw new Error("An account with this email already exists.");
    const user = { id: newId("USR"), name: name.trim(), email: email.trim().toLowerCase(), role: "USER", phone: phone.trim(), sessionExpiresAt: null, status: "Offline" };
    store.users.push(user);
    saveStore(store);
    saveSession(user);
    return delay(user);
  },

  logout() {
    const user = currentUser();
    const store = loadStore();
    if (user) {
      const storedUser = store.users.find((candidate) => candidate.id === user.id);
      if (storedUser) {
        storedUser.status = "Offline";
        storedUser.sessionExpiresAt = null;
      }
    }
    saveStore(store);
    try {
      localStorage.removeItem(SESSION_KEY);
      document.cookie = "velora_session=; Max-Age=0; Path=/; SameSite=Lax";
    } catch {
      // no-op
    }
  },

  async getCars({ status = "ALL", search = "", area = "ALL" } = {}) {
    const query = search.trim().toLowerCase();
    const store = loadStore();
    const cars = store.cars.filter((car) => {
      const matchesStatus = status === "ALL" || car.status === status;
      const matchesArea = area === "ALL" || car.area === area;
      const matchesSearch = !query || `${car.id} ${car.model} ${car.plate}`.toLowerCase().includes(query);
      return matchesStatus && matchesArea && matchesSearch;
    });
    return delay(cars);
  },

  async createRental(payload) {
    const user = currentUser();
    if (!user) throw new Error("Please log in before creating a reservation.");
    const store = loadStore();
    const car = store.cars.find((candidate) => candidate.id === payload.carId);
    if (!car || car.status !== "AVAILABLE") throw new Error("That car is no longer available. Choose another car.");
    const rentalId = newId("REN");
    const transactionId = newId("TXN");
    const total = Math.ceil((new Date(payload.end) - new Date(payload.start)) / 3600000 / 24) * car.rate;
    const rental = { ...payload, id: rentalId, transactionId, userId: user.id, userName: user.name, carModel: car.model, total, status: "Confirmed", createdAt: new Date().toISOString() };
    store.rentals.unshift(rental);
    store.transactions.unshift({ id: transactionId, rentalId, userName: user.name, amount: total, method: payload.paymentMethod, status: "Paid", createdAt: new Date().toISOString() });
    car.status = "RENTED";
    saveStore(store);
    return delay(rental);
  },

  async getMyRental() {
    const user = currentUser();
    if (!user) return delay(null);
    const store = loadStore();
    return delay(store.rentals.find((rental) => rental.userId === user.id && rental.status !== "Cancelled") || null);
  },

  async cancelRental(rentalId) {
    const user = currentUser();
    const store = loadStore();
    const rental = store.rentals.find((candidate) => candidate.id === rentalId && candidate.userId === user?.id);
    if (!rental) throw new Error("Reservation not found.");
    rental.status = "Cancelled";
    const car = store.cars.find((candidate) => candidate.id === rental.carId);
    if (car) car.status = "AVAILABLE";
    saveStore(store);
    return delay(rental);
  },

  async getAdminData() {
    const user = currentUser();
    if (!user || user.role !== "ADMIN") throw new Error("Administrator access is required.");
    const store = loadStore();
    const summary = {
      totalUsers: store.users.filter((candidate) => candidate.role === "USER").length,
      onlineUsers: store.users.filter((candidate) => candidate.role === "USER" && candidate.status === "Online").length,
      totalCars: store.cars.length,
      rentedCars: store.cars.filter((car) => car.status === "RENTED").length,
      maintenanceCars: store.cars.filter((car) => car.status === "MAINTENANCE").length,
      totalAdmins: store.users.filter((candidate) => candidate.role === "ADMIN").length
    };
    return delay({ summary, users: store.users, rentals: store.rentals, transactions: store.transactions, cars: store.cars });
  }
};
