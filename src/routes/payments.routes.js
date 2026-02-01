const express = require("express");
const router = express.Router();
const { submitUtr, createGatewaySession, gatewayWebhook, verifyPayment, retryGatewaySession } = require("../controllers/payments.controller");
const { validate } = require("../middleware/validate");
const { submitUtrSchema } = require("../validation/payment.schemas");
const { authRequired } = require("../middleware/auth");

router.post("/utr", validate(submitUtrSchema), submitUtr);
router.post("/gateway/create", createGatewaySession);
router.post("/gateway/webhook", gatewayWebhook);
router.post("/gateway/verify", authRequired, verifyPayment);
router.post("/gateway/retry", authRequired, retryGatewaySession)


module.exports = router;
