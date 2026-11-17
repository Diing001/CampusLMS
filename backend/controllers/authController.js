const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");
const Role = require("../models/Role");
const User = require("../models/User");

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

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

async function registerStudent(req, res) {
  const name = typeof req.body.name === "string" ? req.body.name.trim() : "";
  const email = typeof req.body.email === "string" ? req.body.email.trim().toLowerCase() : "";
  const password = typeof req.body.password === "string" ? req.body.password : "";

  if (!name || name.length > 100) {
    return res.status(400).json({ message: "Enter your full name (up to 100 characters)." });
  }
  if (!emailPattern.test(email) || email.length > 254) {
    return res.status(400).json({ message: "Enter a valid email address." });
  }
  if (password.length < 10 || password.length > 128) {
    return res.status(400).json({ message: "Password must be between 10 and 128 characters." });
  }
  if (await User.exists({ email })) {
    return res.status(409).json({ message: "An account with that email already exists." });
  }

  const studentRole = await Role.findOne({ name: /^student$/i, isSystem: true });
  if (!studentRole) {
    throw new Error("The system Student role is not configured.");
  }

  const user = await User.create({
    name,
    email,
    password: await bcrypt.hash(password, 12),
    role: studentRole._id,
  });
  await user.populate("role");

  return res.status(201).json({ token: createToken(user), user: serializeUser(user) });
}

function currentUser(req, res) {
  return res.json({ user: serializeUser(req.user) });
}

module.exports = { login, registerStudent, currentUser };
