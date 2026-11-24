const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");
const crypto = require("node:crypto");
const nodemailer = require("nodemailer");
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

function createResetTransport() {
  if (!process.env.SMTP_HOST || !process.env.SMTP_USER || !process.env.SMTP_PASS) {
    return null;
  }
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT) || 587,
    secure: process.env.SMTP_SECURE === "true",
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  });
}

async function requestPasswordReset(req, res) {
  const email = typeof req.body.email === "string" ? req.body.email.trim().toLowerCase() : "";
  if (!email) {
    return res.status(400).json({ message: "Enter your email address." });
  }

  const user = await User.findOne({ email, isActive: true }).select("+passwordResetCodeHash +passwordResetExpiresAt");
  if (user) {
    const transport = createResetTransport();
    if (!transport) {
      return res.status(503).json({ message: "Password reset email is not configured. Contact your campus administrator." });
    }

    const code = String(crypto.randomInt(100000, 1000000));
    user.passwordResetCodeHash = crypto.createHash("sha256").update(code).digest("hex");
    user.passwordResetExpiresAt = new Date(Date.now() + 15 * 60 * 1000);
    await user.save();

    await transport.sendMail({
      from: process.env.SMTP_FROM || process.env.SMTP_USER,
      to: user.email,
      subject: "Your Inua Jamii Campus password reset code",
      text: `Your password reset code is ${code}. It expires in 15 minutes.`,
      html: `<p>Your password reset code is <strong>${code}</strong>.</p><p>This code expires in 15 minutes.</p>`,
    });
  }

  return res.json({ message: "If an active account exists for that email, a reset code has been sent." });
}

async function resetPassword(req, res) {
  const email = typeof req.body.email === "string" ? req.body.email.trim().toLowerCase() : "";
  const code = typeof req.body.code === "string" ? req.body.code.trim() : "";
  const newPassword = typeof req.body.newPassword === "string" ? req.body.newPassword : "";

  if (!email || !/^\d{6}$/.test(code)) {
    return res.status(400).json({ message: "Enter your email and the 6-digit reset code." });
  }
  if (newPassword.length < 10 || newPassword.length > 128) {
    return res.status(400).json({ message: "New password must be between 10 and 128 characters." });
  }

  const user = await User.findOne({ email, isActive: true }).select(
    "+password +passwordResetCodeHash +passwordResetExpiresAt",
  );
  if (!user || !user.passwordResetCodeHash || !user.passwordResetExpiresAt) {
    return res.status(400).json({ message: "The reset code is invalid or has expired." });
  }
  if (user.passwordResetExpiresAt.getTime() < Date.now()) {
    user.passwordResetCodeHash = null;
    user.passwordResetExpiresAt = null;
    await user.save();
    return res.status(400).json({ message: "The reset code is invalid or has expired." });
  }

  const suppliedHash = crypto.createHash("sha256").update(code).digest("hex");
  const suppliedBuffer = Buffer.from(suppliedHash, "hex");
  const storedBuffer = Buffer.from(user.passwordResetCodeHash, "hex");
  if (storedBuffer.length !== suppliedBuffer.length || !crypto.timingSafeEqual(storedBuffer, suppliedBuffer)) {
    return res.status(400).json({ message: "The reset code is invalid or has expired." });
  }

  if (await user.comparePassword(newPassword)) {
    return res.status(400).json({ message: "Choose a new password that differs from your current password." });
  }

  user.password = await bcrypt.hash(newPassword, 12);
  user.passwordResetCodeHash = null;
  user.passwordResetExpiresAt = null;
  await user.save();
  return res.json({ message: "Your password has been reset. You can now sign in." });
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

module.exports = { login, changePassword, currentUser, requestPasswordReset, resetPassword };
