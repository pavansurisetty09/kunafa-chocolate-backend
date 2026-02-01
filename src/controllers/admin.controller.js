const bcrypt = require("bcryptjs");
const AdminCredential = require("../models/AdminCredential");
const Order = require("../models/Order");
const { signJwt } = require("../services/jwt");


async function listOrders(req, res, next) {
  try {
    const { status, q } = req.query;
    const filter = {};
    if (status) filter.status = status;
    if (q) {
      const qs = String(q);
      filter.$or = [
        { orderId: { $regex: qs, $options: "i" } },
        { "customer.phone": { $regex: qs, $options: "i" } },
        { "customer.email": { $regex: qs, $options: "i" } }
      ];
    }
    const orders = await Order.find(filter).sort({ createdAt: -1 }).limit(200).lean();
    res.json({ ok: true, orders });
  } catch (e) { next(e); }
}

async function updateStatus(req, res, next) {
  const BLOCKED = ["PAYMENT_PENDING", "PENDING", "CREATED", "PAYMENT_FAILED"]
  if (BLOCKED.includes(String(newStatus).toUpperCase())) {
    return res.status(400).json({ ok: false, message: "Pending status cannot be set by admin" })
  }
  try {
    const order = await Order.findOne({ orderId: req.params.id });
    if (!order) return res.status(404).json({ error: "Order not found" });
    order.status = req.body.status;
    await order.save();
    res.json({ ok: true, orderId: order.orderId, status: order.status });
  } catch (e) { next(e); }
}

async function setPayment(req, res, next) {
  try {
    const order = await Order.findOne({ orderId: req.params.id });
    if (!order) return res.status(404).json({ error: "Order not found" });

    if (req.body.verified) {
      order.status = "PAID";
      order.payment = { ...(order.payment || {}), verifiedAt: new Date() };
    } else {
      order.status = "PAYMENT_PENDING";
    }
    await order.save();
    res.json({ ok: true, orderId: order.orderId, status: order.status });
  } catch (e) { next(e); }
}

// GET /api/admin/orders?status=CONFIRMED | PENDING | ALL | DELIVERED etc.
async function getAdminOrders(req, res) {
  try {
    const status = String(req.query.status || "CONFIRMED").toUpperCase()

    const q = {}
    if (status !== "ALL") {
      if (status === "CONFIRMED") {
        // treat "confirmed" as money-confirmed orders
        q.status = { $in: ["PAID", "CONFIRMED"] }
      } else if (status === "PENDING") {
        q.status = { $in: ["PAYMENT_PENDING", "CREATED", "PAYMENT_FAILED"] }
      } else {
        q.status = status
      }
    }

    const orders = await Order.find(q).sort({ createdAt: -1 }).limit(500)

    // Revenue only from confirmed-paid orders
    const revenueOrders = await Order.find({ status: { $in: ["PAID", "CONFIRMED"] } })
    const revenue = revenueOrders.reduce((sum, o) => sum + Number(o.total || o?.pricing?.total || o.totalAmount || 0), 0)

    return res.json({ ok: true, orders, revenue })
  } catch (e) {
    console.error(e)
    return res.status(500).json({ ok: false, message: "Failed to fetch orders" })
  }
}

// POST /api/admin/orders/notify-pending
async function notifyPendingPayments(req, res) {
  try {
    const siteUrl = process.env.SITE_URL || "http://localhost:3000"

    // Only notify those who are pending AND not notified yet
    const pendingStatuses = ["PAYMENT_PENDING", "CREATED", "PAYMENT_FAILED"]

    const orders = await Order.find({
      status: { $in: pendingStatuses },
      paymentRetryNotified: false,
    }).limit(500)

    if (!orders.length) {
      return res.json({ ok: true, sent: 0, skipped: 0 })
    }

    let sent = 0
    for (const o of orders) {
      const to = o?.customer?.email || o.email
      if (!to) continue

      const amount = Number(o.total || o?.pricing?.total || o.totalAmount || 0)
      const name = o?.customer?.name || o.customerName

      const tpl = paymentRetryEmail({
        customerName: name,
        orderId: o.orderId || o.id,
        amount,
        siteUrl,
      })

      await sendEmail({
        to,
        subject: tpl.subject,
        html: tpl.html,
      })

      o.paymentRetryNotified = true
      o.paymentRetryNotifiedAt = new Date()
      await o.save()
      sent++
    }

    return res.json({ ok: true, sent })
  } catch (e) {
    console.error("notifyPendingPayments:", e)
    return res.status(500).json({ ok: false, message: "Failed to send notifications" })
  }
}



module.exports = { listOrders, updateStatus, setPayment, notifyPendingPayments, getAdminOrders };
