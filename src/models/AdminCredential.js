const mongoose = require("mongoose");
const AdminCredentialSchema = new mongoose.Schema({
  email: { type: String, unique: true, index: true },
  passwordHash: { type: String, required: true }
}, { timestamps: true });
module.exports = mongoose.model("AdminCredential", AdminCredentialSchema);
