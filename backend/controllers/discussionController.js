const mongoose = require("mongoose");
const DiscussionPost = require("../models/DiscussionPost");

function requireStudent(req, res, next) {
  if (req.user.role.name.toLowerCase() !== "student") {
    return res.status(403).json({ message: "Only students can use Discussion Group." });
  }
  return next();
}

function serializePost(post) {
  return {
    id: post._id,
    title: post.title,
    body: post.body,
    author: {
      id: post.author?._id,
      name: post.author?.name || "Student",
    },
    replies: (post.replies || []).map((reply) => ({
      id: reply._id,
      body: reply.body,
      author: {
        id: reply.author?._id,
        name: reply.author?.name || "Student",
      },
      createdAt: reply.createdAt,
    })),
    createdAt: post.createdAt,
  };
}

async function listPosts(req, res) {
  const posts = await DiscussionPost.find()
    .populate("author", "name")
    .populate("replies.author", "name")
    .sort({ createdAt: -1 })
    .lean();
  return res.json({ posts: posts.map(serializePost) });
}

async function createPost(req, res) {
  const title = typeof req.body.title === "string" ? req.body.title.trim() : "";
  const body = typeof req.body.body === "string" ? req.body.body.trim() : "";
  if (!title || title.length > 120) {
    return res.status(400).json({ message: "Enter a discussion title of up to 120 characters." });
  }
  if (!body || body.length > 4000) {
    return res.status(400).json({ message: "Enter a discussion message of up to 4000 characters." });
  }

  const post = await DiscussionPost.create({ title, body, author: req.user._id });
  await post.populate("author", "name");
  return res.status(201).json({ post: serializePost(post) });
}

async function addReply(req, res) {
  if (!mongoose.isValidObjectId(req.params.postId)) {
    return res.status(400).json({ message: "Invalid discussion post." });
  }
  const body = typeof req.body.body === "string" ? req.body.body.trim() : "";
  if (!body || body.length > 2000) {
    return res.status(400).json({ message: "Enter a reply of up to 2000 characters." });
  }

  const post = await DiscussionPost.findById(req.params.postId);
  if (!post) return res.status(404).json({ message: "Discussion post not found." });
  post.replies.push({ body, author: req.user._id });
  await post.save();
  await post.populate("author", "name");
  await post.populate("replies.author", "name");
  return res.status(201).json({ post: serializePost(post) });
}

async function deletePost(req, res) {
  if (!mongoose.isValidObjectId(req.params.postId)) {
    return res.status(400).json({ message: "Invalid discussion post." });
  }
  const post = await DiscussionPost.findOne({ _id: req.params.postId, author: req.user._id });
  if (!post) return res.status(404).json({ message: "Only the author can remove this discussion post." });
  await post.deleteOne();
  return res.json({ message: "Discussion post removed." });
}

module.exports = { requireStudent, listPosts, createPost, addReply, deletePost };
