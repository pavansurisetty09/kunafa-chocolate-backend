const { z } = require("zod");
const requestOtpSchema = z.object({
  channel: z.enum(["phone","email"]),
  phone: z.string().optional(),
  email: z.string().email().optional()
}).refine(d => d.channel==="phone" ? !!d.phone : !!d.email, { message: "phone/email required" });
const verifyOtpSchema = z.object({ otpSessionId: z.string().min(6), otp: z.string().min(4).max(8) });
module.exports = { requestOtpSchema, verifyOtpSchema };
