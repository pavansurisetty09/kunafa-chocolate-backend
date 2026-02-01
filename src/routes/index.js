const express = require("express");
const router = express.Router();

router.use("/auth", require("./auth.routes"));
router.use("/me", require("./me.routes"));
router.use("/orders", require("./orders.routes"));
router.use("/payments", require("./payments.routes"));
router.use("/admin", require("./admin.routes"));

module.exports = router;
