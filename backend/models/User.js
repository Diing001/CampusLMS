const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const { COURSE_IDS } = require("../constants/courses");

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 254,
    },
    password: {
      type: String,
      required: function requirePassword() {
        return !this.googleId;
      },
      select: false,
    },
    googleId: { type: String, unique: true, sparse: true },
    role: { type: mongoose.Schema.Types.ObjectId, ref: "Role", required: true },
    courseId: { type: String, enum: COURSE_IDS, sparse: true, unique: true },
    isActive: { type: Boolean, default: true },
    lastLoginAt: { type: Date, default: null },
  },
  { timestamps: true },
);

userSchema.methods.comparePassword = function comparePassword(password) {
  return this.password ? bcrypt.compare(password, this.password) : Promise.resolve(false);
};

module.exports = mongoose.model("User", userSchema);
