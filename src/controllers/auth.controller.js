const bcrypt = require("bcryptjs");
const OtpSession = require("../models/OtpSession");
const User = require("../models/User");
const { generateOtp } = require("../utils/otp");
const { normalizeEmail, normalizePhone } = require("../utils/normalize");
const { sendOtp } = require("../services/otpProvider");
const { assertCanRequest } = require("../services/otpRateLimit");
const { signJwt } = require("../services/jwt");

async function requestOtp(req, res, next) {
  try {
    const { channel, phone, email } = req.body;
    const destination = channel==="phone" ? normalizePhone(phone) : normalizeEmail(email);
    if (!destination) return res.status(400).json({ error: "Invalid destination" });

    await assertCanRequest(destination);

    const otp = generateOtp(6);
    const otpHash = await bcrypt.hash(otp, 10);
    const ttlMin = Number(process.env.OTP_TTL_MINUTES || 10);
    const expiresAt = new Date(Date.now() + ttlMin*60*1000);

    const session = await OtpSession.create({ channel, destination, otpHash, expiresAt, attemptsLeft: 5 });

    const devMode = String(process.env.OTP_DEV_MODE || "true").toLowerCase() === "true";
    if (!devMode) await sendOtp({ channel, destination, otp });

    res.json({ ok: true, otpSessionId: session._id.toString(), ...(devMode ? { otp } : {}) });
  } catch (e) { next(e); }
}

async function verifyOtp(req, res, next) {
  try {
    const { otpSessionId, otp } = req.body;
    const session = await OtpSession.findById(otpSessionId);
    if (!session) return res.status(404).json({ error: "OTP session not found" });
    if (session.expiresAt.getTime() < Date.now()) return res.status(400).json({ error: "OTP expired" });
    if (session.attemptsLeft <= 0) return res.status(400).json({ error: "Attempts exceeded" });
    if (session.verified) return res.status(400).json({ error: "Already verified" });

    const ok = await bcrypt.compare(String(otp), session.otpHash);
    if (!ok) {
      session.attemptsLeft -= 1;
      await session.save();
      return res.status(400).json({ error: "Invalid OTP" });
    }

    session.verified = true;
    await session.save();

    let user;
    if (session.channel === "email") {
      user = await User.findOneAndUpdate(
        { email: session.destination },
        { $setOnInsert: { email: session.destination, role: "user" } },
        { upsert: true, new: true }
      );
    } else {
      user = await User.findOneAndUpdate(
        { phone: session.destination },
        { $setOnInsert: { phone: session.destination, role: "user" } },
        { upsert: true, new: true }
      );
    }

    const token = signJwt({ sub: user._id.toString(), role: user.role });
    res.json({ ok: true, token, user: { id: user._id, email: user.email, phone: user.phone, name: user.name, role: user.role } });
  } catch (e) { next(e); }
}

module.exports = { requestOtp, verifyOtp };
