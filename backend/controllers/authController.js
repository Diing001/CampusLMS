const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");
const crypto = require("crypto");
const Role = require("../models/Role");
const User = require("../models/User");
const LoginOtp = require("../models/LoginOtp");
const { sendLoginOtp } = require("../utils/email");

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const otpLifetimeMs = 5 * 60 * 1000;
const otpResendCooldownMs = 60 * 1000;
const maxOtpAttempts = 5;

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

function hashOtp(otp) {
  return crypto.createHmac("sha256", process.env.JWT_SECRET).update(otp).digest("hex");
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

  const now = new Date();
  const recentChallenge = await LoginOtp.findOne({
    userId: user._id,
    createdAt: { $gt: new Date(now.getTime() - otpResendCooldownMs) },
    expiresAt: { $gt: now },
  });
  if (recentChallenge) {
    return res.status(429).json({ message: "A sign-in code was sent recently. Please check your email or wait a minute before requesting another." });
  }

  const otp = crypto.randomInt(100000, 1000000).toString();
  const challengeId = crypto.randomBytes(32).toString("hex");
  const challengeHash = crypto.createHash("sha256").update(challengeId).digest("hex");
  const otpRecord = await LoginOtp.findOneAndUpdate(
    { userId: user._id },
    {
      $set: {
        challengeHash,
        codeHash: hashOtp(otp),
        attempts: 0,
        expiresAt: new Date(now.getTime() + otpLifetimeMs),
      },
    },
    { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true },
  );

  try {
    await sendLoginOtp(user.email, otp);
  } catch (error) {
    await LoginOtp.deleteOne({ _id: otpRecord._id, challengeHash });
    throw error;
  }

  return res.json({
    message: "A sign-in code was sent to your email.",
    challengeId,
    expiresInSeconds: otpLifetimeMs / 1000,
  });
}

async function verifyLoginOtp(req, res) {
  const challengeId = typeof req.body.challengeId === "string" ? req.body.challengeId : "";
  const otp = typeof req.body.otp === "string" ? req.body.otp : "";
  if (!/^[a-f0-9]{64}$/.test(challengeId) || !/^\d{6}$/.test(otp)) {
    return res.status(400).json({ message: "Enter the six-digit code sent to your email." });
  }

  const challengeHash = crypto.createHash("sha256").update(challengeId).digest("hex");
  const record = await LoginOtp.findOne({
    challengeHash,
    expiresAt: { $gt: new Date() },
    attempts: { $lt: maxOtpAttempts },
  });
  if (!record) {
    return res.status(401).json({ message: "That sign-in code is invalid or expired. Sign in again to request a new one." });
  }

  const submittedHash = Buffer.from(hashOtp(otp), "hex");
  const storedHash = Buffer.from(record.codeHash, "hex");
  const isMatch = submittedHash.length === storedHash.length
    && crypto.timingSafeEqual(submittedHash, storedHash);

  if (!isMatch) {
    await LoginOtp.findOneAndUpdate(
      { _id: record._id, attempts: { $lt: maxOtpAttempts } },
      { $inc: { attempts: 1 } },
    );
    return res.status(401).json({ message: "That sign-in code is incorrect or expired." });
  }

  const consumedChallenge = await LoginOtp.findOneAndDelete({
    _id: record._id,
    codeHash: record.codeHash,
    expiresAt: { $gt: new Date() },
    attempts: { $lt: maxOtpAttempts },
  });
  if (!consumedChallenge) {
    return res.status(401).json({ message: "That sign-in code is invalid or expired. Sign in again to request a new one." });
  }

  const user = await User.findById(record.userId).populate("role");
  if (!user || !user.isActive) {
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

async function verifyGoogleProfile(profile) {
  const googleId = typeof profile.id === "string" ? profile.id : "";
  const email = profile.emails?.find((entry) => typeof entry.value === "string")?.value
    .trim()
    .toLowerCase();
  if (!googleId || !emailPattern.test(email || "") || profile._json?.email_verified !== true) {
    return null;
  }

  let user = await User.findOne({ googleId }).populate("role");
  if (!user) {
    user = await User.findOne({ email }).populate("role");
    if (!user) {
      const studentRole = await Role.findOne({ name: /^student$/i, isSystem: true });
      if (!studentRole) {
        throw new Error("The system Student role is not configured.");
      }

      const name = (profile.displayName?.trim() || email.split("@")[0]).slice(0, 100);
      try {
        user = await User.create({ name, email, googleId, role: studentRole._id });
      } catch (error) {
        if (error.code !== 11000) throw error;
        user = await User.findOne({ email }).populate("role");
        if (!user) throw error;
      }
    }

    if (!user.isActive || (user.googleId && user.googleId !== googleId)) {
      return null;
    }
    user.googleId = googleId;
    await user.save();
  }

  if (!user.isActive || !user.role || user.googleId !== googleId) {
    return null;
  }

  user.lastLoginAt = new Date();
  await user.save();
  await user.populate("role");
  return user;
}

module.exports = { login, verifyLoginOtp, registerStudent, currentUser, createToken, verifyGoogleProfile };
