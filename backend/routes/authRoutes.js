const express = require("express");
const { login, verifyLoginOtp, registerStudent, currentUser } = require("../controllers/authController");
const { authenticate } = require("../middleware/auth");

const router = express.Router();

router.post("/login", login);
router.post("/verify-login-otp", verifyLoginOtp);
router.post("/register", registerStudent);
router.get("/me", authenticate, currentUser);

module.exports = router;
