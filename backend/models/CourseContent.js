const mongoose = require("mongoose");
const { COURSE_IDS } = require("../constants/courses");

const courseContentSchema = new mongoose.Schema(
  {
    courseId: { type: String, enum: COURSE_IDS, required: true },
    type: { type: String, enum: ["resource", "assignment", "class", "syllabus"], required: true },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, trim: true, default: "", maxlength: 2000 },
    url: { type: String, trim: true, maxlength: 2048 },
    originalFileName: { type: String, trim: true, maxlength: 255 },
    fileName: { type: String, trim: true, maxlength: 100 },
    mimeType: { type: String, trim: true, maxlength: 120 },
    fileSize: { type: Number, min: 0 },
    date: { type: Date },
    location: { type: String, trim: true, maxlength: 120 },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true },
);

courseContentSchema.index({ courseId: 1, type: 1, date: 1 });

module.exports = mongoose.model("CourseContent", courseContentSchema);
