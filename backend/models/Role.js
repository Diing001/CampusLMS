const mongoose = require("mongoose");
const { PERMISSIONS } = require("../constants/permissions");

const roleSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, unique: true },
    description: { type: String, trim: true, default: "" },
    permissions: {
      type: [{ type: String, enum: PERMISSIONS.map(({ key }) => key).concat("*") }],
      default: [],
    },
    isSystem: { type: Boolean, default: false },
  },
  { timestamps: true },
);

module.exports = mongoose.model("Role", roleSchema);
