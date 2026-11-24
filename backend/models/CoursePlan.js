const mongoose = require("mongoose");
const { COURSE_IDS } = require("../constants/courses");

const lessonSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 160 },
    description: { type: String, required: true, trim: true, maxlength: 1000 },
    scheduledAt: { type: Date, required: true },
  },
  { _id: true },
);

const questionSchema = new mongoose.Schema(
  {
    prompt: { type: String, required: true, trim: true, maxlength: 500 },
    options: {
      type: [{ type: String, trim: true, maxlength: 250 }],
      validate: (options) => options.length === 4,
      required: true,
    },
    correctAnswerIndex: { type: Number, required: true, min: 0, max: 3 },
    points: { type: Number, required: true, min: 1, default: 25 },
  },
  { _id: true },
);

const weekSchema = new mongoose.Schema(
  {
    weekNumber: { type: Number, required: true, min: 1, max: 39 },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    lessons: { type: [lessonSchema], validate: (lessons) => lessons.length === 3 },
    assignment: {
      title: { type: String, required: true, trim: true, maxlength: 160 },
      description: { type: String, required: true, trim: true, maxlength: 1000 },
      dueAt: { type: Date, required: true },
      questions: {
        type: [questionSchema],
        validate: (questions) => questions.length === 4,
      },
    },
  },
  { _id: false },
);

const coursePlanSchema = new mongoose.Schema(
  {
    courseId: { type: String, enum: COURSE_IDS, required: true },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    sourceSyllabus: { type: mongoose.Schema.Types.ObjectId, ref: "CourseContent", required: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    weeks: { type: [weekSchema], validate: (weeks) => weeks.length === 39 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);

coursePlanSchema.index(
  { courseId: 1, isActive: 1 },
  { unique: true, partialFilterExpression: { isActive: true } },
);

module.exports = mongoose.model("CoursePlan", coursePlanSchema);
