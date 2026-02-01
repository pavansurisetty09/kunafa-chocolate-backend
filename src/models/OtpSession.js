const mongoose = require("mongoose");
const OtpSessionSchema = new mongoose.Schema({
  channel: { type: String, enum: ["phone","email"], required: true },
  destination: { type: String, required: true },
  otpHash: { type: String, required: true },
  expiresAt: { type: Date, required: true, index: true },
  attemptsLeft: { type: Number, default: 5 },
  verified: { type: Boolean, default: false }
}, { timestamps: true });
module.exports = mongoose.model("OtpSession", OtpSessionSchema);
