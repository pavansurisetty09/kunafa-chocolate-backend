const bcrypt = require("bcryptjs");
const AdminCredential = require("../models/AdminCredential");

async function ensureAdminBootstrap() {
  const email = process.env.ADMIN_EMAIL;
  const pass = process.env.ADMIN_PASSWORD;
  if (!email || !pass) return;
  const e = String(email).toLowerCase();
  const existing = await AdminCredential.findOne({ email: e });
  if (existing) return;
  const passwordHash = await bcrypt.hash(String(pass), 12);
  await AdminCredential.create({ email: e, passwordHash });
  console.log("✅ Admin bootstrapped:", e);
}
module.exports = { ensureAdminBootstrap };
