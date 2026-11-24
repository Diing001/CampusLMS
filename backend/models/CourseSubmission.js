const mongoose = require("mongoose");

const answerSchema = new mongoose.Schema(
  {
    questionId: { type: mongoose.Schema.Types.ObjectId, required: true },
    selectedOption: { type: Number, required: true, min: 0, max: 3 },
  },
  { _id: false },
);

const courseSubmissionSchema = new mongoose.Schema(
  {
    student: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    plan: { type: mongoose.Schema.Types.ObjectId, ref: "CoursePlan", required: true },
    courseId: { type: String, required: true },
    weekNumber: { type: Number, required: true, min: 1, max: 39 },
    assignmentTitle: { type: String, required: true, trim: true, maxlength: 160 },
    answers: { type: [answerSchema], required: true },
    score: { type: Number, required: true, min: 0, max: 100 },
    maxScore: { type: Number, required: true, min: 1 },
    submittedAt: { type: Date, default: Date.now },
    markedAt: { type: Date, default: Date.now },
  },
  { timestamps: true },
);

courseSubmissionSchema.index({ student: 1, plan: 1, weekNumber: 1 }, { unique: true });

module.exports = mongoose.model("CourseSubmission", courseSubmissionSchema);
