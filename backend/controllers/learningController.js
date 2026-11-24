const mongoose = require("mongoose");
const fs = require("node:fs/promises");
const path = require("node:path");
const CourseContent = require("../models/CourseContent");
const CoursePlan = require("../models/CoursePlan");
const CourseSubmission = require("../models/CourseSubmission");
const { COURSE_IDS } = require("../constants/courses");
const { uploadDirectory } = require("../middleware/syllabusUpload");
const { getUnlockedWeek } = require("../utils/courseProgress");
const {
  TERM_WEEKS,
  CurriculumPlanningError,
  extractSyllabusText,
  generateWeeklyCurriculum,
  parseTermStart,
  buildPlanWeeks,
} = require("../utils/curriculumPlanner");

const contentTypes = new Set(["resource", "assignment", "class", "syllabus"]);

function isInstructor(user) {
  return user.role.name.toLowerCase() === "instructor";
}

function requireAssignedInstructor(req, res, next) {
  if (!isInstructor(req.user)) {
    return res.status(403).json({ message: "Only instructors can add course syllabus content." });
  }
  if (!COURSE_IDS.includes(req.user.courseId)) {
    return res.status(403).json({ message: "This instructor account has no assigned course." });
  }
  return next();
}

function serializeContent(item) {
  return {
    id: item._id,
    courseId: item.courseId,
    type: item.type,
    title: item.title,
    description: item.description,
    url: item.url || "",
    originalFileName: item.originalFileName || "",
    fileUrl: item.fileName ? `/learning/content/${item._id}/file` : "",
    mimeType: item.mimeType || "",
    fileSize: item.fileSize || 0,
    date: item.date || null,
    location: item.location || "",
    createdAt: item.createdAt,
  };
}

async function listContent(req, res) {
  const roleName = req.user.role.name.toLowerCase();
  if (!["student", "instructor"].includes(roleName)) {
    return res.status(403).json({ message: "Only students and instructors can view course content." });
  }

  const { type, courseId } = req.query;
  if (type && !contentTypes.has(type)) {
    return res.status(400).json({ message: "Choose a valid content type." });
  }
  if (courseId && !COURSE_IDS.includes(courseId)) {
    return res.status(400).json({ message: "Choose a valid course." });
  }

  const filter = {};
  if (type) filter.type = type;
  if (isInstructor(req.user)) {
    if (!COURSE_IDS.includes(req.user.courseId)) {
      return res.status(403).json({ message: "This instructor account has no assigned course." });
    }
    if (courseId && courseId !== req.user.courseId) {
      return res.status(403).json({ message: "You can only view content for your assigned course." });
    }
    filter.courseId = req.user.courseId;
  } else if (courseId) {
    filter.courseId = courseId;
  }

  if (roleName === "student" && ["class", "assignment"].includes(type)) {
    const activePlans = await CoursePlan.find({ isActive: true }).select("_id startDate").lean();
    if (activePlans.length) {
      const weekNumber = await getStudentWeek(activePlans, req.user._id);
      const weekStart = new Date(
        activePlans[0].startDate.getTime() + (weekNumber - 1) * 7 * 86400000 - 3 * 60 * 60 * 1000,
      );
      filter.date = { $gte: weekStart, $lt: new Date(weekStart.getTime() + 7 * 86400000) };
    }
  }

  const items = await CourseContent.find(filter).sort({ date: 1, createdAt: -1 }).lean();
  return res.json({ items: items.map(serializeContent) });
}

async function createContent(req, res) {
  if (!isInstructor(req.user)) {
    return res.status(403).json({ message: "Only instructors can add course content." });
  }
  if (!COURSE_IDS.includes(req.user.courseId)) {
    return res.status(403).json({ message: "This instructor account has no assigned course." });
  }

  const type = typeof req.body.type === "string" ? req.body.type : "";
  const title = typeof req.body.title === "string" ? req.body.title.trim() : "";
  const description = typeof req.body.description === "string" ? req.body.description.trim() : "";
  const url = typeof req.body.url === "string" ? req.body.url.trim() : "";
  const location = typeof req.body.location === "string" ? req.body.location.trim() : "";
  const dateValue = req.body.date;

  if (!contentTypes.has(type) || type === "syllabus") {
    return res.status(400).json({ message: "Choose a valid content type." });
  }
  if (!title || title.length > 120) {
    return res.status(400).json({ message: "Enter a title of up to 120 characters." });
  }
  if (description.length > 2000) {
    return res.status(400).json({ message: "Description must be 2000 characters or fewer." });
  }
  if (type === "resource") {
    if (url.length > 2048) return res.status(400).json({ message: "The learning material link is too long." });
    let parsedUrl;
    try {
      parsedUrl = new URL(url);
    } catch {
      return res.status(400).json({ message: "Enter a valid learning material link." });
    }
    if (!["http:", "https:"].includes(parsedUrl.protocol)) {
      return res.status(400).json({ message: "Learning material links must use http or https." });
    }
  } else if (type === "class" && location.length > 120) {
    return res.status(400).json({ message: "Class location must be 120 characters or fewer." });
  }

  let date;
  if (type !== "resource") {
    date = new Date(dateValue);
    if (typeof dateValue !== "string" || !dateValue || Number.isNaN(date.getTime())) {
      return res.status(400).json({ message: type === "class" ? "Choose a valid class date and time." : "Choose a valid assignment due date." });
    }
  }

  const item = await CourseContent.create({
    courseId: req.user.courseId,
    type,
    title,
    description,
    ...(type === "resource" ? { url } : { date }),
    ...(type === "class" && location ? { location } : {}),
    createdBy: req.user._id,
  });
  return res.status(201).json({ item: serializeContent(item) });
}

function validMaterialUrl(value) {
  if (!value) return true;
  if (value.length > 2048) return false;
  try {
    return ["http:", "https:"].includes(new URL(value).protocol);
  } catch {
    return false;
  }
}

async function removeUploadedFile(file) {
  if (!file) return;
  try {
    await fs.unlink(file.path);
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
}

async function createSyllabus(req, res) {
  const title = typeof req.body.title === "string" ? req.body.title.trim() : "";
  const description = typeof req.body.description === "string" ? req.body.description.trim() : "";
  const url = typeof req.body.url === "string" ? req.body.url.trim() : "";
  let validationMessage = "";

  if (!title || title.length > 120) {
    validationMessage = "Enter a title of up to 120 characters.";
  } else if (description.length > 2000) {
    validationMessage = "Description must be 2000 characters or fewer.";
  } else if (!validMaterialUrl(url)) {
    validationMessage = "Enter a valid http or https learning material link.";
  } else if (!req.file) {
    validationMessage = "Upload a text-based PDF, DOCX, or TXT syllabus to generate the course plan.";
  }

  if (validationMessage) {
    await removeUploadedFile(req.file);
    return res.status(400).json({ message: validationMessage });
  }

  let item;
  let previousPlans = [];
  try {
    const syllabusText = await extractSyllabusText(req.file);
    const curriculum = await generateWeeklyCurriculum(req.user.courseId, syllabusText);
    const startDate = parseTermStart();
    const existingPlans = await CoursePlan.find({
      courseId: { $ne: req.user.courseId },
      isActive: true,
    }).lean();
    const weeks = buildPlanWeeks(curriculum, startDate, existingPlans);

    item = await CourseContent.create({
      courseId: req.user.courseId,
      type: "syllabus",
      title,
      description,
      ...(url ? { url } : {}),
      originalFileName: req.file.originalname.slice(0, 255),
      fileName: req.file.filename,
      mimeType: req.file.mimetype,
      fileSize: req.file.size,
      createdBy: req.user._id,
    });

    previousPlans = await CoursePlan.find({ courseId: req.user.courseId, isActive: true }).select("_id").lean();
    await CoursePlan.updateMany({ courseId: req.user.courseId, isActive: true }, { $set: { isActive: false } });
    const plan = await CoursePlan.create({
      courseId: req.user.courseId,
      title,
      sourceSyllabus: item._id,
      createdBy: req.user._id,
      startDate,
      endDate: new Date(startDate.getTime() + TERM_WEEKS * 7 * 86400000),
      weeks,
    });
    return res.status(201).json({
      item: serializeContent(item),
      plan: { id: plan._id, weeks: plan.weeks.length, startDate: plan.startDate, endDate: plan.endDate },
    });
  } catch (error) {
    await removeUploadedFile(req.file);
    if (item) await item.deleteOne();
    if (previousPlans.length) {
      await CoursePlan.updateMany(
        { _id: { $in: previousPlans.map((plan) => plan._id) } },
        { $set: { isActive: true } },
      );
    }
    if (error instanceof CurriculumPlanningError) {
      return res.status(error.status).json({ message: error.message });
    }
    throw error;
  }
}

async function getStudentWeek(plans, studentId) {
  if (!plans.length) return 1;
  const submissions = await CourseSubmission.find({
    student: studentId,
    plan: { $in: plans.map((plan) => plan._id) },
  }).select("plan weekNumber").lean();
  return getUnlockedWeek(plans, submissions);
}

function serializePlan(plan, weekNumbers, isInstructor, submissions) {
  return {
    id: plan._id,
    courseId: plan.courseId,
    title: plan.title,
    startDate: plan.startDate,
    endDate: plan.endDate,
    totalWeeks: plan.weeks.length,
    weeks: plan.weeks
      .filter((week) => weekNumbers.includes(week.weekNumber))
      .map((week) => ({
        weekNumber: week.weekNumber,
        startDate: week.startDate,
        endDate: week.endDate,
        lessons: week.lessons.map((lesson) => ({
          id: lesson._id,
          title: lesson.title,
          description: lesson.description,
          scheduledAt: lesson.scheduledAt,
        })),
        assignment: {
          title: week.assignment.title,
          description: week.assignment.description,
          dueAt: week.assignment.dueAt,
          questions: week.assignment.questions.map((question) => ({
            id: question._id,
            prompt: question.prompt,
            options: question.options,
            points: question.points,
            ...(isInstructor ? { correctAnswerIndex: question.correctAnswerIndex } : {}),
          })),
          submission: submissions.get(`${plan._id}:${week.weekNumber}`) || null,
        },
      })),
  };
}

async function listPlans(req, res) {
  const roleName = req.user.role.name.toLowerCase();
  if (!["student", "instructor"].includes(roleName)) {
    return res.status(403).json({ message: "Only students and instructors can view course plans." });
  }
  if (isInstructor(req.user) && !COURSE_IDS.includes(req.user.courseId)) {
    return res.status(403).json({ message: "This instructor account has no assigned course." });
  }

  const plans = await CoursePlan.find({
    isActive: true,
    ...(isInstructor(req.user) ? { courseId: req.user.courseId } : {}),
  }).sort({ courseId: 1 });
  if (!plans.length) return res.json({ plans: [], currentWeek: null });

  const currentWeek = isInstructor(req.user) ? null : await getStudentWeek(plans, req.user._id);
  let weekNumbers = plans[0].weeks.map((week) => week.weekNumber);
  if (!isInstructor(req.user)) weekNumbers = [currentWeek];

  const submissions = new Map();
  if (!isInstructor(req.user)) {
    const currentSubmissions = await CourseSubmission.find({
      student: req.user._id,
      plan: { $in: plans.map((plan) => plan._id) },
      weekNumber: currentWeek,
    }).select("plan weekNumber score maxScore submittedAt markedAt").lean();
    for (const submission of currentSubmissions) {
      submissions.set(`${submission.plan}:${submission.weekNumber}`, {
        score: submission.score,
        maxScore: submission.maxScore,
        submittedAt: submission.submittedAt,
        markedAt: submission.markedAt,
      });
    }
  }

  return res.json({
    plans: plans.map((plan) => serializePlan(plan, weekNumbers, isInstructor(req.user), submissions)),
    currentWeek,
  });
}

async function submitWeeklyAssignment(req, res) {
  if (req.user.role.name.toLowerCase() !== "student") {
    return res.status(403).json({ message: "Only students can submit weekly quizzes." });
  }
  if (!mongoose.isValidObjectId(req.params.planId)) {
    return res.status(400).json({ message: "Invalid course plan." });
  }
  const weekNumber = Number(req.params.weekNumber);
  if (!Number.isInteger(weekNumber) || weekNumber < 1 || weekNumber > TERM_WEEKS) {
    return res.status(400).json({ message: "Choose a valid course week." });
  }

  const plan = await CoursePlan.findOne({ _id: req.params.planId, isActive: true });
  if (!plan) return res.status(404).json({ message: "Course plan not found." });
  const activePlans = await CoursePlan.find({ isActive: true }).select("_id startDate weeks.weekNumber").lean();
  const currentWeek = await getStudentWeek(activePlans, req.user._id);
  if (weekNumber !== currentWeek) {
    return res.status(403).json({ message: "Submit the quiz for your currently unlocked week." });
  }

  const week = plan.weeks.find((entry) => entry.weekNumber === weekNumber);
  if (!week) return res.status(404).json({ message: "This weekly quiz is not available." });
  const answers = req.body?.answers;
  if (!Array.isArray(answers) || answers.length !== week.assignment.questions.length) {
    return res.status(400).json({ message: "Answer every question before submitting the quiz." });
  }

  const answerByQuestion = new Map();
  for (const answer of answers) {
    if (
      !answer ||
      typeof answer.questionId !== "string" ||
      !Number.isInteger(answer.selectedOption) ||
      answer.selectedOption < 0 ||
      answer.selectedOption > 3 ||
      answerByQuestion.has(answer.questionId)
    ) {
      return res.status(400).json({ message: "The quiz answers are invalid. Review your answers and try again." });
    }
    answerByQuestion.set(answer.questionId, answer.selectedOption);
  }

  const questions = week.assignment.questions;
  const expectedQuestionIds = new Set(questions.map((question) => question._id.toString()));
  if ([...answerByQuestion.keys()].some((questionId) => !expectedQuestionIds.has(questionId))) {
    return res.status(400).json({ message: "The quiz answers do not match this week's questions." });
  }
  const maxScore = questions.reduce((sum, question) => sum + question.points, 0);
  const earnedScore = questions.reduce(
    (sum, question) => sum + (answerByQuestion.get(question._id.toString()) === question.correctAnswerIndex ? question.points : 0),
    0,
  );
  const score = Math.round((earnedScore / maxScore) * 100);
  const submission = await CourseSubmission.create({
    student: req.user._id,
    plan: plan._id,
    courseId: plan.courseId,
    weekNumber,
    assignmentTitle: week.assignment.title,
    answers: [...answerByQuestion].map(([questionId, selectedOption]) => ({ questionId, selectedOption })),
    score,
    maxScore: 100,
  });
  return res.status(201).json({
    message: "Your quiz was submitted and marked.",
    submission: {
      score: submission.score,
      maxScore: submission.maxScore,
      submittedAt: submission.submittedAt,
      markedAt: submission.markedAt,
    },
  });
}

async function listResults(req, res) {
  const roleName = req.user.role.name.toLowerCase();
  if (!["student", "instructor"].includes(roleName)) {
    return res.status(403).json({ message: "Only students and instructors can view quiz results." });
  }
  if (isInstructor(req.user) && !COURSE_IDS.includes(req.user.courseId)) {
    return res.status(403).json({ message: "This instructor account has no assigned course." });
  }
  const filter = roleName === "student"
    ? { student: req.user._id }
    : { courseId: req.user.courseId };
  const submissions = await CourseSubmission.find(filter)
    .populate("student", "name email")
    .sort({ weekNumber: -1, submittedAt: -1 })
    .lean();
  return res.json({
    results: submissions.map((submission) => ({
      id: submission._id,
      courseId: submission.courseId,
      weekNumber: submission.weekNumber,
      assignmentTitle: submission.assignmentTitle || `Week ${submission.weekNumber} quiz`,
      score: submission.score,
      maxScore: submission.maxScore,
      submittedAt: submission.submittedAt,
      markedAt: submission.markedAt,
      ...(roleName === "instructor" ? {
        student: submission.student ? { name: submission.student.name, email: submission.student.email } : null,
      } : {}),
    })),
  });
}

async function getSyllabusFile(req, res, next) {
  const roleName = req.user.role.name.toLowerCase();
  if (!["student", "instructor"].includes(roleName)) {
    return res.status(403).json({ message: "Only students and instructors can view course content." });
  }
  if (!mongoose.isValidObjectId(req.params.contentId)) {
    return res.status(400).json({ message: "Invalid course content." });
  }

  const item = await CourseContent.findOne({ _id: req.params.contentId, type: "syllabus" }).lean();
  if (!item) return res.status(404).json({ message: "Course file not found." });
  if (isInstructor(req.user) && item.courseId !== req.user.courseId) {
    return res.status(403).json({ message: "You can only access files for your assigned course." });
  }
  if (!item.fileName || path.basename(item.fileName) !== item.fileName) {
    return res.status(404).json({ message: "Course file not found." });
  }

  return res.sendFile(
    path.join(uploadDirectory, item.fileName),
    {
      headers: {
        "Content-Type": item.mimeType || "application/octet-stream",
        "Content-Disposition": "inline",
        "X-Content-Type-Options": "nosniff",
      },
    },
    (error) => {
      if (!error) return;
      if (error.code === "ENOENT" && !res.headersSent) {
        return res.status(404).json({ message: "Course file not found." });
      }
      return next(error);
    },
  );
}

async function deleteContent(req, res) {
  if (!isInstructor(req.user)) {
    return res.status(403).json({ message: "Only instructors can remove course content." });
  }
  if (!mongoose.isValidObjectId(req.params.contentId)) {
    return res.status(400).json({ message: "Invalid course content." });
  }

  const item = await CourseContent.findOne({ _id: req.params.contentId, courseId: req.user.courseId });
  if (!item) return res.status(404).json({ message: "Course content not found." });
  if (item.fileName) await removeUploadedFile({ path: path.join(uploadDirectory, item.fileName) });
  if (item.type === "syllabus") {
    await CoursePlan.updateMany({ sourceSyllabus: item._id, isActive: true }, { $set: { isActive: false } });
  }
  await item.deleteOne();
  return res.json({ message: "Course content removed." });
}

module.exports = {
  listContent,
  createContent,
  createSyllabus,
  getSyllabusFile,
  deleteContent,
  requireAssignedInstructor,
  listPlans,
  submitWeeklyAssignment,
  listResults,
};
