const { nanoid } = require("nanoid");
const makeOrderId = () => "ord_" + nanoid(12);
module.exports = { makeOrderId };
