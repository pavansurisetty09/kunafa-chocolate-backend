const express = require("express");
const router = express.Router();
const { requestOtp, verifyOtp } = require("../controllers/auth.controller");
const { validate } = require("../middleware/validate");
const { requestOtpSchema, verifyOtpSchema } = require("../validation/auth.schemas");

router.post("/request-otp", validate(requestOtpSchema), requestOtp);
router.post("/verify-otp", validate(verifyOtpSchema), verifyOtp);

module.exports = router;
