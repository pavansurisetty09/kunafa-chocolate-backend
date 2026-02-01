async function sendOtp({ channel, destination, otp }) {
  // TODO integrate SMS/Email provider here
  console.log(`[OTP STUB] ${channel} -> ${destination}: ${otp}`);
  return { ok: true };
}
module.exports = { sendOtp };
