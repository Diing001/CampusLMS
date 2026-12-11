const express = require("express");
const { chat, getHistory } = require("../controllers/chatController");
const { authenticate } = require("../middleware/auth");

const router = express.Router();

router.post("/", authenticate, chat);
router.get("/history", authenticate, getHistory);

module.exports = router;
