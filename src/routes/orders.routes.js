const express = require("express");
const router = express.Router();
const { createOrder, myOrders, getOrder } = require("../controllers/orders.controller");
const { validate } = require("../middleware/validate");
const { createOrderSchema } = require("../validation/order.schemas");
const { authOptional } = require("../middleware/authOptional");
const { authRequired } = require("../middleware/auth");

router.post("/", authOptional, validate(createOrderSchema), createOrder);
router.get("/my", authRequired, myOrders);
router.get("/:id", authOptional, getOrder);

module.exports = router;
