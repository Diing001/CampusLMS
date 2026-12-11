const mongoose = require("mongoose");

const messageSchema = new mongoose.Schema(
  {
    role: { type: String, enum: ["user", "assistant"], required: true },
    content: { type: String, required: true, maxlength: 2500 },
  },
  { _id: false },
);

const chatConversationSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    title: { type: String, required: true, trim: true, maxlength: 80, default: "New conversation" },
    messages: { type: [messageSchema], default: [] },
    legacyHistoryId: { type: mongoose.Schema.Types.ObjectId, unique: true, sparse: true },
  },
  { timestamps: true },
);

chatConversationSchema.index({ userId: 1, updatedAt: -1 });

module.exports = mongoose.model("ChatConversation", chatConversationSchema);
