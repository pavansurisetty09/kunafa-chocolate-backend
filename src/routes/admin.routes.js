const express = require("express");
const router = express.Router();
const { listOrders, updateStatus, setPayment, notifyPendingPayments, getAdminOrders } = require("../controllers/admin.controller");
const { adminRequired } = require("../middleware/auth");
const { authRequired } = require("../middleware/auth");


router.get("/orders", adminRequired, getAdminOrders);
router.patch("/orders/:id/status", adminRequired, updateStatus);
router.patch("/orders/:id/payment", adminRequired, setPayment);
router.post("/orders/notify-pending", authRequired, adminRequired, notifyPendingPayments)


module.exports = router;
