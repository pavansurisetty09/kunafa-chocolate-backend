const User = require("../models/User");
async function me(req, res, next) {
  try {
    const u = await User.findById(req.user.sub).lean();
    if (!u) return res.status(404).json({ error: "User not found" });
    res.json({ ok: true, user: { id: u._id, email: u.email, phone: u.phone, name: u.name, role: u.role } });
  } catch (e) { next(e); }
}
module.exports = { me };
