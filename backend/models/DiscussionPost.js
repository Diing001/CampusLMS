const mongoose = require("mongoose");

const discussionReplySchema = new mongoose.Schema(
  {
    body: { type: String, required: true, trim: true, maxlength: 2000 },
    author: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true },
);

const discussionPostSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 120 },
    body: { type: String, required: true, trim: true, maxlength: 4000 },
    author: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    replies: [discussionReplySchema],
  },
  { timestamps: true },
);

discussionPostSchema.index({ createdAt: -1 });

module.exports = mongoose.model("DiscussionPost", discussionPostSchema);
