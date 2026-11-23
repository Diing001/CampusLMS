const express = require("express");
const { login, changePassword, currentUser } = require("../controllers/authController");
const { authenticate } = require("../middleware/auth");

const router = express.Router();

router.post("/login", login);
router.get("/me", authenticate, currentUser);
router.patch("/password", authenticate, changePassword);

module.exports = router;
