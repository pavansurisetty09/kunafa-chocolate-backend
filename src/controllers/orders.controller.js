const Order = require("../models/Order");
const { makeOrderId } = require("../utils/id");
const { normalizeEmail, normalizePhone } = require("../utils/normalize");

async function createOrder(req, res, next) {
  try {
    const orderId = makeOrderId();
    const isAuthed = !!req.user?.sub;
    const body = req.body;

    const c = body.customer || {};
    const customer = {
      name: c.name || body.delivery?.address?.name || "",
      phone: normalizePhone(c.phone || body.delivery?.address?.phone),
      email: normalizeEmail(c.email || body.delivery?.address?.email)
    };

    const order = await Order.create({
      orderId,
      userId: isAuthed ? req.user.sub : undefined,
      guest: !isAuthed,
      customer,
      items: body.items,
      pricing: body.pricing,
      delivery: body.delivery,
      status: "PAYMENT_PENDING",
      payment: { mode: process.env.PAYMENT_MODE || "utr" }
    });

    res.status(201).json({ ok: true, orderId: order.orderId, status: order.status, total: order.pricing?.total });
  } catch (e) { next(e); }
}

async function myOrders(req, res, next) {
  try {
    const orders = await Order.find({ userId: req.user.sub }).sort({ createdAt: -1 }).lean();
    res.json({ ok: true, orders });
  } catch (e) { next(e); }
}

async function getOrder(req, res, next) {
  try {
    const order = await Order.findOne({ orderId: req.params.id }).lean();
    if (!order) return res.status(404).json({ error: "Order not found" });

    if (req.user?.role === "admin") return res.json({ ok: true, order });
    if (req.user?.sub && String(order.userId || "") === String(req.user.sub)) return res.json({ ok: true, order });

    // basic guest access (optional): match email/phone query
    const qEmail = req.query.email ? String(req.query.email).toLowerCase() : null;
    const qPhone = req.query.phone ? String(req.query.phone).replace(/[^0-9]/g, "") : null;

    if (qEmail && order.customer?.email === qEmail) return res.json({ ok: true, order });
    if (qPhone && order.customer?.phone && order.customer.phone.includes(qPhone)) return res.json({ ok: true, order });

    return res.status(403).json({ error: "Forbidden" });
  } catch (e) { next(e); }
}

module.exports = { createOrder, myOrders, getOrder };
