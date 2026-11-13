const express = require("express");
const { login, registerStudent, currentUser } = require("../controllers/authController");
const { authenticate } = require("../middleware/auth");

const router = express.Router();

router.post("/login", login);
router.post("/register", registerStudent);
router.get("/me", authenticate, currentUser);

module.exports = router;
