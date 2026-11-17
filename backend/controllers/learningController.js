const mongoose = require("mongoose");
const fs = require("node:fs/promises");
const path = require("node:path");
const CourseContent = require("../models/CourseContent");
const { COURSE_IDS } = require("../constants/courses");
const { uploadDirectory } = require("../middleware/syllabusUpload");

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
  } else if (!req.file && !url) {
    validationMessage = "Add a file or a learning material link.";
  }

  if (validationMessage) {
    await removeUploadedFile(req.file);
    return res.status(400).json({ message: validationMessage });
  }

  try {
    const item = await CourseContent.create({
      courseId: req.user.courseId,
      type: "syllabus",
      title,
      description,
      ...(url ? { url } : {}),
      ...(req.file
        ? {
            originalFileName: req.file.originalname.slice(0, 255),
            fileName: req.file.filename,
            mimeType: req.file.mimetype,
            fileSize: req.file.size,
          }
        : {}),
      createdBy: req.user._id,
    });
    return res.status(201).json({ item: serializeContent(item) });
  } catch (error) {
    await removeUploadedFile(req.file);
    throw error;
  }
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
  await item.deleteOne();
  return res.json({ message: "Course content removed." });
}

module.exports = { listContent, createContent, createSyllabus, getSyllabusFile, deleteContent, requireAssignedInstructor };
