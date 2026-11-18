const express = require("express");
const passport = require("passport");
const { login, verifyLoginOtp, registerStudent, currentUser, createToken } = require("../controllers/authController");
const { authenticate } = require("../middleware/auth");
const { googleOAuthConfigured, googleClientUrl } = require("../config/googlePassport");

const router = express.Router();

router.post("/login", login);
router.post("/verify-login-otp", verifyLoginOtp);
router.post("/register", registerStudent);
router.get("/me", authenticate, currentUser);

router.get("/google", (req, res, next) => {
  if (!googleOAuthConfigured) {
    return res.status(503).json({ message: "Google sign-in is not configured." });
  }
  return passport.authenticate("google", { session: false })(req, res, next);
});

router.get("/google/callback", (req, res, next) => {
  if (!googleOAuthConfigured) {
    return res.status(503).json({ message: "Google sign-in is not configured." });
  }

  return passport.authenticate("google", { session: false }, (error, user) => {
    if (error) {
      return next(error);
    }
    if (!user) {
      return res.redirect(`${googleClientUrl}/login?error=google_auth_failed`);
    }
    return res.redirect(`${googleClientUrl}/auth/google/callback#token=${encodeURIComponent(createToken(user))}`);
  })(req, res, next);
});

module.exports = router;
