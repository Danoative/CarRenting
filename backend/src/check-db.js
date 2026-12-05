const pool = require("./db");

async function checkDatabase() {
  try {
    const [rows] = await pool.query("SELECT DATABASE() AS database_name");
    console.log("Connected to database:", rows[0].database_name);
  } catch (error) {
    console.error("Database connection failed:", error.code || error.message);
  } finally {
    await pool.end();
  }
}

checkDatabase();
