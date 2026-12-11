const express = require("express");
const {
  chat,
  createConversation,
  getConversation,
  getConversations,
  getHistory,
} = require("../controllers/chatController");
const { authenticate } = require("../middleware/auth");

const router = express.Router();

router.post("/", authenticate, chat);
router.get("/history", authenticate, getHistory);
router.get("/conversations", authenticate, getConversations);
router.post("/conversations", authenticate, createConversation);
router.get("/conversations/:conversationId", authenticate, getConversation);

module.exports = router;
