const axios = require("axios");
const Order = require("../models/Order");
const { normalizePhone } = require("../utils/normalize");

function makeCashfreeOrderId(baseOrderId, attempt) {
  const cleanBase = String(baseOrderId).replace(/[^a-zA-Z0-9_-]/g, "")
  return `${cleanBase}-R${attempt}`
}

function safeCustomerId(order) {
  if (order.userId) return String(order.userId).replace(/[^a-zA-Z0-9_-]/g, "")
  if (order?.customer?.phone) return `cust_${String(order.customer.phone).replace(/\D/g, "")}`
  return `guest_${String(order.orderId).replace(/[^a-zA-Z0-9_-]/g, "")}`
}


async function submitUtr(req, res, next) {
  try {
    const { orderId, utr, payerPhone, payerName, amount } = req.body;
    const order = await Order.findOne({ orderId });
    if (!order) return res.status(404).json({ error: "Order not found" });

    if (amount != null && Number(amount) !== Number(order.pricing?.total)) {
      return res.status(400).json({ error: "Amount mismatch" });
    }

    order.payment = {
      ...(order.payment || {}),
      mode: "utr",
      utr: String(utr).trim(),
      payerPhone: payerPhone ? normalizePhone(payerPhone) : order.payment?.payerPhone,
      payerName: payerName ? String(payerName) : order.payment?.payerName
    };
    order.status = "PAYMENT_SUBMITTED";
    await order.save();

    res.json({ ok: true, orderId: order.orderId, status: order.status });
  } catch (e) { next(e); }
}

async function createCashfreeSessionForOrder(order, env) {
  const baseUrl = env === "production" ? "https://api.cashfree.com/pg" : "https://sandbox.cashfree.com/pg"

  const headers = {
    "x-client-id": process.env.CASHFREE_CLIENT_ID,
    "x-client-secret": process.env.CASHFREE_CLIENT_SECRET,
    "x-api-version": "2023-08-01",
    "Content-Type": "application/json",
  }

  // Try up to 5 times to avoid "order_id already exists"
  for (let i = 0; i < 5; i++) {
    order.paymentAttempts = (order.paymentAttempts || 0) + 1
    order.cashfreeOrderId = makeCashfreeOrderId(order.orderId, order.paymentAttempts)

    const payload = {
      order_id: order.cashfreeOrderId,
      order_amount: order.total || order.pricing?.total || order.totalAmount,
      order_currency: "INR",
      customer_details: {
        customer_id: safeCustomerId(order),
        customer_email: order.customer?.email,
        customer_phone: order.customer?.phone,
        customer_name: order.customer?.name || "Customer",
      },
      order_meta: {
        return_url: process.env.CASHFREE_RETURN_URL,
        notify_url: `${process.env.BASE_URL}/api/payments/gateway/webhook`,
      },
    }

    try {
      const cfRes = await axios.post(`${baseUrl}/orders`, payload, { headers })
      const paymentSessionId = cfRes.data?.payment_session_id
      if (!paymentSessionId) throw new Error("No payment_session_id from Cashfree")
      await order.save()
      return { paymentSessionId }
    } catch (e) {
      const msg = e?.response?.data?.message || e?.message || ""
      const code = e?.response?.data?.code || ""

      // "order_id already exists" => try next retry id
      if (String(msg).toLowerCase().includes("already exists") || String(code).toLowerCase().includes("exists")) {
        continue
      }
      throw e
    }
  }

  throw new Error("Unable to create Cashfree order after retries")
}


async function createGatewaySession(req, res) {
  try {
    const { orderId } = req.body || {};
    if (!orderId) return res.status(400).json({ ok: false, error: "orderId is required" });

    // Ensure order exists
    const Order = require("../models/Order");
    const order = await Order.findOne({ orderId });
    if (!order) return res.status(404).json({ ok: false, error: "Order not found" });

    const env = (process.env.CASHFREE_ENVIRONMENT || "sandbox").toLowerCase() === "production" ? "production" : "sandbox";
    const baseUrl = env === "production" ? "https://api.cashfree.com/pg" : "https://sandbox.cashfree.com/pg";

    const clientId = process.env.CASHFREE_CLIENT_ID;
    const clientSecret = process.env.CASHFREE_CLIENT_SECRET;
    if (!clientId || !clientSecret) {
      return res.status(500).json({ ok: false, error: "Cashfree keys missing. Set CASHFREE_CLIENT_ID and CASHFREE_CLIENT_SECRET." });
    }

    const safeCustomerId =
      (order.userId && String(order.userId)) ||
      (order.customer?.phone ? `cust_${String(order.customer.phone).replace(/\D/g, "")}` : null) ||
      `guest_${String(order.orderId).replace(/[^a-zA-Z0-9_-]/g, "")}`

    const customer = order.customer || {};
    const payload = {
      order_id: order.orderId,
      order_amount: order.pricing?.total || 0,
      order_currency: "INR",
      customer_details: {
        customer_id: safeCustomerId,   // ✅ valid
        customer_email: customer.email,
        customer_phone: customer.phone,
        customer_name: customer.name || "Customer",
      },
      order_meta: {
        return_url: process.env.CASHFREE_RETURN_URL || "http://localhost:3000/checkout",
        notify_url: (process.env.BASE_URL || "http://localhost:8080") + "/api/payments/gateway/webhook",
      },
    };

    const cf = await axios.post(`${baseUrl}/orders`, payload, {
      headers: {
        "x-client-id": clientId,
        "x-client-secret": clientSecret,
        "x-api-version": "2023-08-01",
        "Content-Type": "application/json",
      },
      timeout: 15000,
    });

    console.log("✅ CASHFREE WEBHOOK HIT", JSON.stringify(req.body, null, 2))


    const paymentSessionId = cf.data?.payment_session_id;
    if (!paymentSessionId) return res.status(500).json({ ok: false, error: "Cashfree did not return payment_session_id" });

    // store gateway ref (optional)
    order.payment = order.payment || {};
    order.payment.gateway = order.payment.gateway || {};
    order.payment.gateway.provider = "cashfree";
    order.payment.gateway.paymentSessionId = paymentSessionId;
    order.payment.gateway.cfOrderId = cf.data?.order_id;
    await order.save();

    return res.json({ ok: true, paymentSessionId, cashfreeEnv: env });
  } catch (e) {
    console.error("createGatewaySession error:", e?.response?.data || e?.message || e);
    return res.status(500).json({ ok: false, error: "Failed to create payment session" });
  }
}


async function gatewayWebhook(req, res) {
  try {
    // NOTE: For MVP we accept webhook without signature verification.
    // Add signature verification using CASHFREE_WEBHOOK_SECRET before production.
    const payload = req.body || {};

    const data = payload?.data || payload; // some setups send {data:{...}}
    const cfOrderId = data?.order?.order_id || data?.order_id;
    const cfPaymentId = data?.payment?.cf_payment_id || data?.cf_payment_id;
    const paymentStatus = (data?.payment?.payment_status || data?.payment_status || "").toUpperCase();

    if (!cfOrderId) return res.status(400).json({ ok: false, error: "order_id missing" });

    const Order = require("../models/Order");
    const order = await Order.findOne({ orderId: cfOrderId });
    if (!order) return res.status(404).json({ ok: false, error: "Order not found" });

    order.payment = order.payment || {};
    order.payment.gateway = order.payment.gateway || {};
    order.payment.gateway.provider = "cashfree";
    if (cfPaymentId) order.payment.gateway.cfPaymentId = cfPaymentId;

    if (paymentStatus === "SUCCESS") {
      order.status = "PAID";
    } else if (paymentStatus === "FAILED") {
      order.status = "PAYMENT_FAILED";
    } else {
      // PENDING / USER_DROPPED etc
      if (!order.status || order.status === "CREATED") order.status = "PAYMENT_PENDING";
    }

    await order.save();
    return res.json({ ok: true });
  } catch (e) {
    console.error("gatewayWebhook error:", e?.message || e);
    return res.status(500).json({ ok: false });
  }
}

async function verifyPayment(req, res) {
  try {
    const { orderId } = req.body || {}
    if (!orderId) return res.status(400).json({ ok: false, error: "orderId required" })

    const Order = require("../models/Order")
    const order = await Order.findOne({ orderId })
    if (!order) return res.status(404).json({ ok: false, error: "Order not found" })

    const env = (process.env.CASHFREE_ENV || "sandbox").toLowerCase() === "production" ? "production" : "sandbox"
    const baseUrl = env === "production" ? "https://api.cashfree.com/pg" : "https://sandbox.cashfree.com/pg"

    const clientId = process.env.CASHFREE_CLIENT_ID
    const clientSecret = process.env.CASHFREE_CLIENT_SECRET

    const axios = require("axios")

    // 1) Get order status from Cashfree
    const cfId = order.cashfreeOrderId || order.orderId
    const cfOrder = await axios.get(`${baseUrl}/orders/${cfId}`, {
      headers: {
        "x-client-id": clientId,
        "x-client-secret": clientSecret,
        "x-api-version": "2023-08-01",
      },
    })

    const cfStatus = (cfOrder.data?.order_status || "").toUpperCase()

    if (cfStatus === "PAID") {
      order.status = "PAID"
      await order.save()
      return res.json({ ok: true, paid: true })
    }

    return res.json({ ok: true, paid: false, status: cfStatus })
  } catch (e) {
    console.error("verifyPayment error:", e?.response?.data || e?.message || e)
    return res.status(500).json({ ok: false, error: "Verify failed" })
  }
}

async function retryGatewaySession(req, res) {
  try {
    const { orderId } = req.body || {}
    if (!orderId) return res.status(400).json({ ok: false, error: "orderId required" })

    const Order = require("../models/Order")
    const order = await Order.findOne({ orderId })
    if (!order) return res.status(404).json({ ok: false, error: "Order not found" })

    const st = String(order.status || "").toUpperCase()
    if (st === "PAID") return res.json({ ok: true, alreadyPaid: true })

    const env = (process.env.CASHFREE_ENV || "sandbox").toLowerCase() === "production" ? "production" : "sandbox"

    const { paymentSessionId } = await createCashfreeSessionForOrder(order, env)

    order.status = "PAYMENT_PENDING"
    await order.save()

    return res.json({ ok: true, paymentSessionId, cashfreeEnv: env, cashfreeOrderId: order.cashfreeOrderId })
  } catch (e) {
    console.error("retryGatewaySession error:", e?.response?.data || e?.message || e)
    return res.status(500).json({ ok: false, error: "Retry session failed" })
  }
}




module.exports = { submitUtr, createGatewaySession, gatewayWebhook, verifyPayment, retryGatewaySession };
