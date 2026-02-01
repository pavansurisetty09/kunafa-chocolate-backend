const nodemailer = require("nodemailer");

function getTransport() {
  const host = process.env.SMTP_HOST;
  const port = Number(process.env.SMTP_PORT || 587);
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;

  if (!host || !user || !pass) {
    throw new Error("SMTP is not configured. Please set SMTP_HOST, SMTP_USER, SMTP_PASS.");
  }

  return nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
  });
}

function otpEmailTemplate({ otp, brand = "GH Dubai Kunafa", minutes = 10 }) {
  const safeOtp = String(otp || "").replace(/[^0-9]/g, "").slice(0, 8);
  return `
  <div style="font-family: Arial, sans-serif; background:#0b0b0b; padding:24px;">
    <div style="max-width:520px; margin:0 auto; background:#121212; border:1px solid #2a2a2a; border-radius:16px; overflow:hidden;">
      <div style="padding:20px 22px; background:linear-gradient(135deg,#d4af37,#b8860b); color:#0b0b0b;">
        <div style="font-size:18px; font-weight:700;">${brand}</div>
        <div style="font-size:13px; opacity:.9; margin-top:4px;">Email OTP Verification</div>
      </div>
      <div style="padding:22px; color:#eaeaea;">
        <p style="margin:0 0 10px; font-size:14px; color:#cfcfcf;">Use the OTP below to continue your order.</p>
        <div style="letter-spacing:6px; font-size:28px; font-weight:800; padding:14px 16px; background:#0b0b0b; border:1px solid #2a2a2a; border-radius:12px; display:inline-block;">
          ${safeOtp}
        </div>
        <p style="margin:14px 0 0; font-size:12px; color:#a3a3a3;">This OTP expires in ${minutes} minutes. Do not share it with anyone.</p>
      </div>
      <div style="padding:14px 22px; border-top:1px solid #2a2a2a; color:#8f8f8f; font-size:12px;">
        If you didn’t request this, you can ignore this email.
      </div>
    </div>
  </div>`;
}

function paymentRetryEmail({ customerName, orderId, amount, siteUrl }) {
  return {
    subject: `Payment pending for Order #${orderId} — please retry`,
    html: `
      <div style="font-family:Arial,sans-serif;line-height:1.5">
        <h2 style="margin:0 0 10px">Payment Pending</h2>
        <p>Hi ${customerName || "there"},</p>
        <p>Your payment for <b>Order #${orderId}</b> is still pending.</p>
        <p><b>Amount:</b> ₹${amount}</p>
        <p>Please retry the payment to confirm your order:</p>
        <p><a href="${siteUrl}/orders" style="display:inline-block;padding:10px 14px;background:#111;color:#fff;border-radius:8px;text-decoration:none">
          Retry Payment
        </a></p>
        <p style="color:#666;font-size:12px;margin-top:18px">
          If money was deducted already, it may auto-confirm or refund shortly.
        </p>
      </div>
    `,
  }
}


async function sendOtpEmail(to, otp) {
  const transporter = getTransport();
  const fromName = process.env.SMTP_FROM_NAME || "GH Dubai Kunafa";
  const fromEmail = process.env.SMTP_FROM_EMAIL || process.env.SMTP_USER;

  const html = otpEmailTemplate({ otp, brand: fromName, minutes: 10 });
  await transporter.sendMail({
    from: `${fromName} <${fromEmail}>`,
    to,
    subject: `${fromName} - Your OTP is ${otp}`,
    html,
  });
}

module.exports = { sendOtpEmail };
