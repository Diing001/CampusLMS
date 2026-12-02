const express = require("express");
const discussion = require("../controllers/discussionController");
const { authenticate } = require("../middleware/auth");

const router = express.Router();

router.use(authenticate, discussion.requireStudent);
router.get("/posts", discussion.listPosts);
router.post("/posts", discussion.createPost);
router.post("/posts/:postId/replies", discussion.addReply);
router.delete("/posts/:postId", discussion.deletePost);

module.exports = router;
