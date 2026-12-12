const pool = require("../src/db");
const { hashPassword } = require("../src/auth/password");

const demoPassword = process.env.DEMO_PASSWORD || "demo1234";
const demoAccounts = [
  {
    id: "ADM-DEMO-001",
    name: "Velora Admin",
    email: "admin@velora.test",
    phone: "+84 901 000 001",
    role: "ADMIN",
    password: process.env.DEMO_ADMIN_PASSWORD || "admin1234",
  },
  {
    id: "MGR-DEMO-001",
    name: "Velora Manager",
    email: "manager@velora.test",
    phone: "+84 901 000 002",
    role: "MANAGER",
    password: demoPassword,
  },
  {
    id: "STF-DEMO-001",
    name: "Velora Staff",
    email: "staff@velora.test",
    phone: "+84 901 000 003",
    role: "STAFF",
    password: demoPassword,
  },
  {
    id: "TEC-DEMO-001",
    name: "Velora Technician",
    email: "technician@velora.test",
    phone: "+84 901 000 004",
    role: "TECHNICIAN",
    password: demoPassword,
  },
  {
    id: "USR-DEMO-001",
    name: "Demo Customer",
    email: "demo@velora.test",
    phone: "+84 901 234 567",
    role: "USER",
    password: process.env.DEMO_USER_PASSWORD || "user1234",
  },
];

async function seed() {
  for (const account of demoAccounts) {
    const [existing] = await pool.execute(
      "SELECT id FROM users WHERE email = ? OR id = ? LIMIT 1",
      [account.email, account.id],
    );

    if (existing.length) {
      console.log(`Skipped ${account.email}; that email or ID already exists.`);
      continue;
    }

    const passwordHash = await hashPassword(account.password);
    await pool.execute(
      `INSERT INTO users (id, full_name, email, phone, role, password_hash)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [account.id, account.name, account.email, account.phone, account.role, passwordHash],
    );
    console.log(`Created ${account.role} account ${account.email}.`);
  }

  console.log("Demo account seed complete. Existing accounts were not changed.");
}

seed()
  .catch((error) => {
    console.error("Could not seed demo accounts:", error.code || error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
