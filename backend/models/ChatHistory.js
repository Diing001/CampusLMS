const mongoose = require("mongoose");

const messageSchema = new mongoose.Schema(
  {
    role: { type: String, enum: ["user", "assistant"], required: true },
    content: { type: String, required: true, maxlength: 2500 },
  },
  { _id: false },
);

const chatHistorySchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, unique: true },
    messages: { type: [messageSchema], default: [] },
  },
  { timestamps: true },
);

module.exports = mongoose.model("ChatHistory", chatHistorySchema);
