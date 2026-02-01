function normalizeEmail(email) {
  return email ? String(email).trim().toLowerCase() : null;
}
function normalizePhone(phone) {
  if (!phone) return null;
  const s = String(phone).trim();
  const plus = s.startsWith("+") ? "+" : "";
  const digits = s.replace(/[^0-9]/g, "");
  return digits ? plus + digits : null;
}
module.exports = { normalizeEmail, normalizePhone };
