const express = require("express");
const {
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
} = require("../controllers/authController");
const { authenticate } = require("../middleware/auth");

const router = express.Router();

router.post("/register", register);
router.post("/login", login);
router.post("/verify-email-otp", verifyEmailOtp);
router.post("/resend-email-otp", resendEmailOtp);
router.get("/google", startGoogleLogin);
router.get("/google/callback", googleCallback);
router.post("/forgot-password", requestPasswordReset);
router.post("/reset-password", resetPassword);
router.get("/me", authenticate, currentUser);
router.patch("/password", authenticate, changePassword);

module.exports = router;
