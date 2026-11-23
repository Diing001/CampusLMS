const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");
const User = require("../models/User");

function serializeUser(user) {
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    courseId: user.courseId || null,
    role: { id: user.role._id, name: user.role.name, permissions: user.role.permissions },
  };
}

function createToken(user) {
  return jwt.sign({}, process.env.JWT_SECRET, {
    subject: user._id.toString(),
    expiresIn: process.env.JWT_EXPIRES_IN || "8h",
  });
}

async function login(req, res) {
  const email = typeof req.body.email === "string" ? req.body.email.trim().toLowerCase() : "";
  const password = typeof req.body.password === "string" ? req.body.password : "";

  if (!email || !password) {
    return res.status(400).json({ message: "Enter your email and password." });
  }

  const user = await User.findOne({ email }).select("+password").populate("role");
  if (!user || !user.isActive || !(await user.comparePassword(password))) {
    return res.status(401).json({ message: "The email or password is incorrect." });
  }

  user.lastLoginAt = new Date();
  await user.save();

  return res.json({ token: createToken(user), user: serializeUser(user) });
}

async function changePassword(req, res) {
  const currentPassword = typeof req.body.currentPassword === "string" ? req.body.currentPassword : "";
  const newPassword = typeof req.body.newPassword === "string" ? req.body.newPassword : "";

  if (!currentPassword) {
    return res.status(400).json({ message: "Enter your current password." });
  }
  if (newPassword.length < 10 || newPassword.length > 128) {
    return res.status(400).json({ message: "New password must be between 10 and 128 characters." });
  }

  const user = await User.findById(req.user._id).select("+password");
  if (!user || !(await user.comparePassword(currentPassword))) {
    return res.status(401).json({ message: "Your current password is incorrect." });
  }
  if (await user.comparePassword(newPassword)) {
    return res.status(400).json({ message: "Choose a new password that differs from your current password." });
  }

  user.password = await bcrypt.hash(newPassword, 12);
  await user.save();
  return res.json({ message: "Your password has been updated." });
}

function currentUser(req, res) {
  return res.json({ user: serializeUser(req.user) });
}

module.exports = { login, changePassword, currentUser };
