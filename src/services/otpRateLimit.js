const mongoose = require("mongoose");
const RateSchema = new mongoose.Schema({
  destination: { type: String, unique: true, index: true },
  count: { type: Number, default: 0 },
  windowStart: { type: Date, default: Date.now }
});
const Rate = mongoose.models.OtpRate || mongoose.model("OtpRate", RateSchema);

async function assertCanRequest(destination) {
  const perHour = Number(process.env.OTP_RATE_LIMIT_PER_HOUR || 6);
  const now = Date.now();
  const windowMs = 60*60*1000;

  let doc = await Rate.findOne({ destination });
  if (!doc) {
    await Rate.create({ destination, count: 1, windowStart: new Date(now) });
    return;
  }
  const elapsed = now - doc.windowStart.getTime();
  if (elapsed > windowMs) {
    doc.count = 1; doc.windowStart = new Date(now);
    await doc.save(); return;
  }
  if (doc.count >= perHour) {
    const err = new Error("OTP rate limit exceeded. Try later.");
    err.statusCode = 429;
    throw err;
  }
  doc.count += 1;
  await doc.save();
}
module.exports = { assertCanRequest };
