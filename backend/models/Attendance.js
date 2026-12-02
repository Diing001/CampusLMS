const mongoose = require("mongoose");

const attendanceSchema = new mongoose.Schema(
  {
    date: { type: Date, required: true },
    student: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    markedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    status: { type: String, enum: ["present", "absent"], required: true },
  },
  { timestamps: true },
);

attendanceSchema.index({ date: 1, student: 1, markedBy: 1 }, { unique: true });

module.exports = mongoose.model("Attendance", attendanceSchema);
