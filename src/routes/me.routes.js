const express = require("express");
const router = express.Router();
const { me } = require("../controllers/me.controller");
const { authRequired } = require("../middleware/auth");

router.get("/", authRequired, me);

module.exports = router;
