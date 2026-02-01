const mongoose = require("mongoose");
const OrderSchema = new mongoose.Schema({
  orderId: { type: String, unique: true, index: true },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  guest: { type: Boolean, default: false },
  customer: { name: String, phone: String, email: String },
  items: [{ sku: String, title: String, qty: Number, unitPrice: Number, weightG: Number }],
  pricing: { subtotal: Number, deliveryFee: Number, discount: Number, total: Number },
  delivery: { address: Object, slot: String, notes: String },
  status: { type: String, default: "PAYMENT_PENDING" },
  payment: { mode: { type: String, default: "utr" }, utr: String, payerPhone: String, payerName: String, verifiedAt: Date, gateway: Object },
  cashfreeOrderId: { type: String },
  paymentAttempts: { type: Number, default: 0 },
  paymentRetryNotified: { type: Boolean, default: false },
  paymentRetryNotifiedAt: { type: Date, default: null },

}, { timestamps: true });
module.exports = mongoose.model("Order", OrderSchema);
