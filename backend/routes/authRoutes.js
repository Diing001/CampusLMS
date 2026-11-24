const express = require("express");
const {
  login,
  changePassword,
  currentUser,
  requestPasswordReset,
  resetPassword,
} = require("../controllers/authController");
const { authenticate } = require("../middleware/auth");

const router = express.Router();

router.post("/login", login);
router.post("/forgot-password", requestPasswordReset);
router.post("/reset-password", resetPassword);
router.get("/me", authenticate, currentUser);
router.patch("/password", authenticate, changePassword);

module.exports = router;
