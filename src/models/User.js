const mongoose = require("mongoose");
const UserSchema = new mongoose.Schema({
  email: { type: String, index: true, sparse: true },
  phone: { type: String, index: true, sparse: true },
  name: { type: String },
  role: { type: String, enum: ["user","admin"], default: "user" }
}, { timestamps: true });
module.exports = mongoose.model("User", UserSchema);
