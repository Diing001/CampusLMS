const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");
const crypto = require("node:crypto");
const { isBrevoConfigured, sendBrevoEmail } = require("../utils/brevoEmail");
const User = require("../models/User");
const Role = require("../models/Role");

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

function hashOtpValue(value) {
  return crypto.createHmac("sha256", process.env.JWT_SECRET).update(value).digest("hex");
}

async function clearEmailOtp(user) {
  user.emailOtpCodeHash = null;
  user.emailOtpChallengeHash = null;
  user.emailOtpExpiresAt = null;
  user.emailOtpAttempts = 0;
  user.emailOtpSentAt = null;
  await user.save();
}

function emailDeliveryError() {
  return "The email could not be delivered. Check the Brevo API key, verified sender address, and recipient.";
}

async function sendEmailOtp(user) {
  if (!isBrevoConfigured()) return { status: "unconfigured" };
  if (user.emailOtpSentAt && Date.now() - user.emailOtpSentAt.getTime() < 60 * 1000) {
    return { status: "rate-limited" };
  }

  const code = String(crypto.randomInt(100000, 1000000));
  const challengeId = crypto.randomBytes(32).toString("hex");
  user.emailOtpCodeHash = hashOtpValue(code);
  user.emailOtpChallengeHash = hashOtpValue(challengeId);
  user.emailOtpExpiresAt = new Date(Date.now() + 10 * 60 * 1000);
  user.emailOtpAttempts = 0;
  user.emailOtpSentAt = new Date();
  await user.save();

  try {
    await sendBrevoEmail({
      to: user.email,
      subject: "Your Inua Jamii Campus sign-in code",
      text: `Your sign-in code is ${code}. It expires in 10 minutes.`,
      html: `<p>Your sign-in code is <strong>${code}</strong>.</p><p>This code expires in 10 minutes.</p>`,
    });
    return { status: "sent", challengeId };
  } catch (error) {
    await clearEmailOtp(user);
    console.error("Unable to deliver email sign-in code:", {
      status: error.status || null,
      code: error.code || null,
      message: error.message,
    });
    return { status: "failed", message: emailDeliveryError() };
  }
}

async function login(req, res) {
  const email = typeof req.body.email === "string" ? req.body.email.trim().toLowerCase() : "";
  const password = typeof req.body.password === "string" ? req.body.password : "";

  if (!email || !password) {
    return res.status(400).json({ message: "Enter your email and password." });
  }

  const user = await User.findOne({ email })
    .select("+password +emailOtpSentAt")
    .populate("role");
  if (!user || !user.isActive || !(await user.comparePassword(password))) {
    return res.status(401).json({ message: "The email or password is incorrect." });
  }

  const result = await sendEmailOtp(user);
  if (result.status === "unconfigured") {
    return res.status(503).json({ message: "Email sending is not configured. Set BREVO_API_KEY and SENDER_EMAIL in the backend environment." });
  }
  if (result.status === "failed") {
    return res.status(503).json({ message: result.message });
  }
  if (result.status === "rate-limited") {
    return res.status(429).json({ message: "Wait one minute before requesting another sign-in code." });
  }
  return res.json({ otpRequired: true, challengeId: result.challengeId, email: user.email });
}

async function verifyEmailOtp(req, res) {
  const challengeId = typeof req.body.challengeId === "string" ? req.body.challengeId : "";
  const code = typeof req.body.code === "string" ? req.body.code.trim() : "";
  if (!/^[a-f0-9]{64}$/.test(challengeId) || !/^\d{6}$/.test(code)) {
    return res.status(400).json({ message: "Enter the 6-digit email sign-in code." });
  }

  const challengeHash = hashOtpValue(challengeId);
  const user = await User.findOne({ emailOtpChallengeHash: challengeHash })
    .select("+emailOtpCodeHash +emailOtpChallengeHash +emailOtpExpiresAt +emailOtpAttempts")
    .populate("role");
  if (!user || !user.emailOtpExpiresAt || user.emailOtpExpiresAt.getTime() <= Date.now() ||
      user.emailOtpAttempts >= 5 || !user.isActive || !user.role) {
    return res.status(400).json({ message: "The sign-in code is invalid or has expired." });
  }

  const suppliedHash = Buffer.from(hashOtpValue(code), "hex");
  const storedHash = Buffer.from(user.emailOtpCodeHash || "", "hex");
  if (storedHash.length !== suppliedHash.length || !crypto.timingSafeEqual(storedHash, suppliedHash)) {
    const updatedUser = await User.findOneAndUpdate(
      { _id: user._id, emailOtpChallengeHash: challengeHash, emailOtpAttempts: { $lt: 5 } },
      { $inc: { emailOtpAttempts: 1 } },
      { new: true },
    ).select("+emailOtpAttempts");
    if (updatedUser?.emailOtpAttempts >= 5) await clearEmailOtp(updatedUser);
    return res.status(400).json({ message: "The sign-in code is invalid or has expired." });
  }

  const verifiedUser = await User.findOneAndUpdate(
    {
      _id: user._id,
      emailOtpChallengeHash: challengeHash,
      emailOtpCodeHash: hashOtpValue(code),
      emailOtpExpiresAt: { $gt: new Date() },
      emailOtpAttempts: { $lt: 5 },
      isActive: true,
    },
    {
      $set: { lastLoginAt: new Date() },
      $unset: {
        emailOtpCodeHash: 1,
        emailOtpChallengeHash: 1,
        emailOtpExpiresAt: 1,
        emailOtpAttempts: 1,
        emailOtpSentAt: 1,
      },
    },
    { new: true },
  ).populate("role");
  if (!verifiedUser?.role) {
    return res.status(400).json({ message: "The sign-in code is invalid or has expired." });
  }

  return res.json({ token: createToken(verifiedUser), user: serializeUser(verifiedUser) });
}

async function resendEmailOtp(req, res) {
  const challengeId = typeof req.body.challengeId === "string" ? req.body.challengeId : "";
  if (!/^[a-f0-9]{64}$/.test(challengeId)) {
    return res.status(400).json({ message: "The sign-in challenge is invalid or has expired." });
  }

  const user = await User.findOne({
    emailOtpChallengeHash: hashOtpValue(challengeId),
    isActive: true,
  }).select("+emailOtpChallengeHash +emailOtpSentAt").populate("role");
  if (!user?.role) {
    return res.status(400).json({ message: "The sign-in challenge is invalid or has expired." });
  }

  const result = await sendEmailOtp(user);
  if (result.status === "unconfigured") {
    return res.status(503).json({ message: "Email sending is not configured. Set BREVO_API_KEY and SENDER_EMAIL in the backend environment." });
  }
  if (result.status === "failed") {
    return res.status(503).json({ message: result.message });
  }
  if (result.status === "rate-limited") {
    return res.status(429).json({ message: "Wait one minute before requesting another sign-in code." });
  }
  return res.json({ challengeId: result.challengeId, email: user.email });
}

function frontendLoginUrl(parameters = {}) {
  const clientOrigin = (process.env.CLIENT_URL || "http://localhost:5173").split(",")[0].trim();
  const url = new URL("/login", clientOrigin);
  for (const [key, value] of Object.entries(parameters)) {
    url.searchParams.set(key, value);
  }
  return url.toString();
}

async function register(req, res) {
  const name = typeof req.body.name === "string" ? req.body.name.trim() : "";
  const email = typeof req.body.email === "string" ? req.body.email.trim().toLowerCase() : "";
  const password = typeof req.body.password === "string" ? req.body.password : "";

  if (!name || name.length > 100) {
    return res.status(400).json({ message: "Enter a name of up to 100 characters." });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    return res.status(400).json({ message: "Enter a valid email address." });
  }
  if (password.length < 10 || password.length > 128) {
    return res.status(400).json({ message: "Password must be between 10 and 128 characters." });
  }

  const role = await Role.findOne({ name: /^student$/i, isSystem: true });
  if (!role) {
    return res.status(503).json({ message: "Student registration is currently unavailable. Please contact your campus administrator." });
  }
  if (await User.exists({ email })) {
    return res.status(409).json({ message: "An account with that email already exists." });
  }

  await User.create({
    name,
    email,
    password: await bcrypt.hash(password, 12),
    role: role._id,
  });
  return res.status(201).json({ message: "Your student account has been created. You can now sign in." });
}

function googleConfiguration() {
  const { GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_CALLBACK_URL } = process.env;
  if (!GOOGLE_CLIENT_ID || !GOOGLE_CLIENT_SECRET || !GOOGLE_CALLBACK_URL) return null;
  return { clientId: GOOGLE_CLIENT_ID, clientSecret: GOOGLE_CLIENT_SECRET, callbackUrl: GOOGLE_CALLBACK_URL };
}

function readCookie(req, name) {
  const cookies = req.headers.cookie || "";
  const cookie = cookies.split(";").map((part) => part.trim()).find((part) => part.startsWith(`${name}=`));
  return cookie ? cookie.slice(name.length + 1) : "";
}

function clearGoogleStateCookie(res) {
  res.setHeader("Set-Cookie", "campus_google_state=; HttpOnly; SameSite=Lax; Path=/api/auth/google/callback; Max-Age=0" +
    (process.env.NODE_ENV === "production" ? "; Secure" : ""));
}

function startGoogleLogin(req, res) {
  const config = googleConfiguration();
  if (!config) return res.redirect(frontendLoginUrl({ ssoError: "google_auth_unavailable" }));

  const state = jwt.sign(
    { nonce: crypto.randomBytes(32).toString("hex") },
    process.env.JWT_SECRET,
    { audience: "google-oauth-state", expiresIn: "10m" },
  );
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  res.setHeader(
    "Set-Cookie",
    `campus_google_state=${state}; HttpOnly; SameSite=Lax; Path=/api/auth/google/callback; Max-Age=600${secure}`,
  );

  const authorizationUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  authorizationUrl.search = new URLSearchParams({
    client_id: config.clientId,
    redirect_uri: config.callbackUrl,
    response_type: "code",
    scope: "openid email profile",
    state,
  }).toString();
  return res.redirect(authorizationUrl.toString());
}

async function getGoogleProfile(code, config) {
  const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: config.clientId,
      client_secret: config.clientSecret,
      redirect_uri: config.callbackUrl,
      grant_type: "authorization_code",
    }),
  });
  if (!tokenResponse.ok) throw new Error("Google OAuth token exchange failed.");
  const tokens = await tokenResponse.json();
  if (typeof tokens.access_token !== "string") throw new Error("Google OAuth response did not contain an access token.");

  const profileResponse = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
    headers: { Authorization: `Bearer ${tokens.access_token}` },
  });
  if (!profileResponse.ok) throw new Error("Google user profile could not be verified.");
  return profileResponse.json();
}

async function googleCallback(req, res) {
  const state = typeof req.query.state === "string" ? req.query.state : "";
  const cookieState = readCookie(req, "campus_google_state");
  clearGoogleStateCookie(res);
  if (!state || !cookieState || Buffer.byteLength(state) !== Buffer.byteLength(cookieState) ||
      !crypto.timingSafeEqual(Buffer.from(state), Buffer.from(cookieState))) {
    return res.redirect(frontendLoginUrl({ ssoError: "google_auth_failed" }));
  }

  try {
    const statePayload = jwt.verify(state, process.env.JWT_SECRET, { audience: "google-oauth-state" });
    if (!statePayload.nonce) return res.redirect(frontendLoginUrl({ ssoError: "google_auth_failed" }));
  } catch {
    return res.redirect(frontendLoginUrl({ ssoError: "google_auth_failed" }));
  }

  const code = typeof req.query.code === "string" ? req.query.code : "";
  const config = googleConfiguration();
  if (!code || !config) return res.redirect(frontendLoginUrl({ ssoError: "google_auth_failed" }));

  try {
    const profile = await getGoogleProfile(code, config);
    if (profile.email_verified !== true && profile.verified_email !== true) {
      return res.redirect(frontendLoginUrl({ ssoError: "google_email_unverified" }));
    }

    const email = typeof profile.email === "string" ? profile.email.trim().toLowerCase() : "";
    const user = await User.findOne({ email, isActive: true })
      .select("+emailOtpSentAt")
      .populate("role");
    if (!user?.role) return res.redirect(frontendLoginUrl({ ssoError: "google_account_not_found" }));

    const result = await sendEmailOtp(user);
    if (result.status === "unconfigured" || result.status === "failed") {
      return res.redirect(frontendLoginUrl({ ssoError: "email_otp_delivery_failed" }));
    }
    if (result.status === "rate-limited") {
      return res.redirect(frontendLoginUrl({ ssoError: "email_otp_rate_limited" }));
    }
    return res.redirect(frontendLoginUrl({ challengeId: result.challengeId }));
  } catch (error) {
    console.error("Google OAuth callback failed:", error);
    return res.redirect(frontendLoginUrl({ ssoError: "google_auth_failed" }));
  }
}

async function requestPasswordReset(req, res) {
  const email = typeof req.body.email === "string" ? req.body.email.trim().toLowerCase() : "";
  if (!email) {
    return res.status(400).json({ message: "Enter your email address." });
  }

  const user = await User.findOne({ email, isActive: true }).select("+passwordResetCodeHash +passwordResetExpiresAt");
  if (user) {
    if (!isBrevoConfigured()) {
      return res.status(503).json({ message: "Password reset email is not configured. Set BREVO_API_KEY and SENDER_EMAIL in the backend environment." });
    }

    const code = String(crypto.randomInt(100000, 1000000));
    user.passwordResetCodeHash = crypto.createHash("sha256").update(code).digest("hex");
    user.passwordResetExpiresAt = new Date(Date.now() + 15 * 60 * 1000);
    await user.save();

    try {
      await sendBrevoEmail({
        to: user.email,
        subject: "Your Inua Jamii Campus password reset code",
        text: `Your password reset code is ${code}. It expires in 15 minutes.`,
        html: `<p>Your password reset code is <strong>${code}</strong>.</p><p>This code expires in 15 minutes.</p>`,
      });
    } catch (error) {
      user.passwordResetCodeHash = null;
      user.passwordResetExpiresAt = null;
      await user.save();
      console.error("Unable to deliver password reset code:", {
        status: error.status || null,
        code: error.code || null,
        message: error.message,
      });
      return res.status(503).json({ message: emailDeliveryError() });
    }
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

module.exports = {
  register,
  login,
  verifyEmailOtp,
  resendEmailOtp,
  startGoogleLogin,
  googleCallback,
  changePassword,
  currentUser,
  requestPasswordReset,
  resetPassword,
};
