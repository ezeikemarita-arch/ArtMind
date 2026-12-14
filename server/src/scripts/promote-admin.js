import "../config/env.js";
import { pool } from "../db/pool.js";

const email = process.argv[2]?.trim().toLowerCase();

if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
  console.error("Usage: npm run admin:promote -- user@example.com");
  process.exitCode = 1;
} else {
  try {
    const result = await pool.query(
      "UPDATE users SET role = 'admin' WHERE email = $1 RETURNING email",
      [email],
    );
    if (!result.rows[0]) {
      console.error("No registered user found with that email. Register first, then retry.");
      process.exitCode = 1;
    } else {
      console.log(`Administrator role granted to ${result.rows[0].email}.`);
    }
  } catch (error) {
    console.error("Could not promote the user:", error.message);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}
