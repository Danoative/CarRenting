const pool = require("../src/db");
const { hashPassword } = require("../src/auth/password");

const DEFAULT_DEMO_PASSWORD = "demo1234";

function getDemoAccounts(demoPassword = process.env.DEMO_PASSWORD || DEFAULT_DEMO_PASSWORD) {
  return [
    {
      id: "ADM-DEMO-001",
      name: "Velora Admin",
      email: "admin@velora.test",
      phone: "+84 901 000 001",
      role: "ADMIN",
      password: demoPassword,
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
      password: demoPassword,
    },
  ];
}

async function seedDemoUsers({
  database = pool,
  hash = hashPassword,
  demoPassword = process.env.DEMO_PASSWORD || DEFAULT_DEMO_PASSWORD,
  accounts = getDemoAccounts(demoPassword),
  log = console.log,
} = {}) {
  if (typeof demoPassword !== "string" || demoPassword.length < 8 || Buffer.byteLength(demoPassword, "utf8") > 72) {
    throw new Error("DEMO_PASSWORD must be at least 8 characters and no more than 72 bytes.");
  }

  const passwordHash = await hash(demoPassword);

  for (const account of accounts) {
    const [existing] = await database.execute(
      "SELECT id, email, role FROM users WHERE email = ? OR id = ?",
      [account.email, account.id],
    );

    if (existing.length) {
      const exactSeedAccount = existing.length === 1 &&
        existing[0].id === account.id &&
        existing[0].email.toLowerCase() === account.email &&
        existing[0].role === account.role;

      if (!exactSeedAccount) {
        log(`Skipped ${account.email}; that email or ID belongs to a different account.`);
        continue;
      }

      await database.execute(
        `UPDATE users
         SET password_hash = ?, is_disabled = FALSE
         WHERE id = ? AND email = ? AND role = ?`,
        [passwordHash, account.id, account.email, account.role],
      );
      await database.execute(
        "UPDATE sessions SET revoked_at = UTC_TIMESTAMP() WHERE user_id = ? AND revoked_at IS NULL",
        [account.id],
      );
      log(`Updated ${account.role} account ${account.email}; its password was reset.`);
      continue;
    }

    await database.execute(
      `INSERT INTO users (id, full_name, email, phone, role, password_hash)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [account.id, account.name, account.email, account.phone, account.role, passwordHash],
    );
    log(`Created ${account.role} account ${account.email}.`);
  }

  log("Demo account seed complete. Exact demo accounts use DEMO_PASSWORD.");
}

if (require.main === module) {
  seedDemoUsers()
    .catch((error) => {
      console.error("Could not seed demo accounts:", error.code || error.message);
      process.exitCode = 1;
    })
    .finally(async () => {
      await pool.end();
    });
}

module.exports = { getDemoAccounts, seedDemoUsers };
