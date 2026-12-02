const mongoose = require("mongoose");
const Attendance = require("../models/Attendance");
const Role = require("../models/Role");
const User = require("../models/User");

function requireInstructor(req, res, next) {
  if (req.user.role.name.toLowerCase() !== "instructor") {
    return res.status(403).json({ message: "Only instructors can manage attendance." });
  }
  return next();
}

function parseDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isNaN(date.getTime()) ? null : date;
}

function sameDate(date, value) {
  return date.toISOString().slice(0, 10) === value;
}

async function listAttendance(req, res) {
  const dateValue = req.query.date;
  const date = parseDate(dateValue);
  if (!date) return res.status(400).json({ message: "Choose a valid attendance date." });

  const studentRole = await Role.findOne({ name: /^student$/i }).lean();
  if (!studentRole) return res.json({ date: dateValue, students: [], records: [] });

  const students = await User.find({ role: studentRole._id })
    .select("name email courseId isActive")
    .sort({ name: 1 })
    .lean();
  const records = await Attendance.find({ date, markedBy: req.user._id })
    .lean();
  const statusByStudent = new Map(records.map((record) => [record.student.toString(), record.status]));

  return res.json({
    date: dateValue,
    students: students.map((student) => ({
      id: student._id,
      name: student.name,
      email: student.email,
      courseId: student.courseId || null,
      isActive: student.isActive,
      status: statusByStudent.get(student._id.toString()) || null,
    })),
  });
}

async function saveAttendance(req, res) {
  const dateValue = typeof req.body.date === "string" ? req.body.date : "";
  const date = parseDate(dateValue);
  if (!date) return res.status(400).json({ message: "Choose a valid attendance date." });
  if (!Array.isArray(req.body.records)) {
    return res.status(400).json({ message: "Provide attendance records." });
  }

  const studentIds = [...new Set(req.body.records.map((record) => record?.studentId).filter(Boolean))];
  if (req.body.records.some((record) => !mongoose.isValidObjectId(record?.studentId) || !["present", "absent"].includes(record?.status))) {
    return res.status(400).json({ message: "Each student must have a valid presence or absence status." });
  }
  const studentRole = await Role.findOne({ name: /^student$/i }).lean();
  if (!studentRole) return res.status(400).json({ message: "No student accounts are available." });
  const validStudents = await User.find({ _id: { $in: studentIds }, role: studentRole._id }).select("_id").lean();
  const validIds = new Set(validStudents.map((student) => student._id.toString()));
  if (validIds.size !== studentIds.length) {
    return res.status(400).json({ message: "Attendance includes an invalid student account." });
  }

  await Promise.all(req.body.records.map((record) =>
    Attendance.findOneAndUpdate(
      { date, student: record.studentId, markedBy: req.user._id },
      { date, student: record.studentId, markedBy: req.user._id, status: record.status },
      { upsert: true, setDefaultsOnInsert: true, new: true },
    ),
  ));

  return res.json({ message: "Attendance saved.", date: dateValue });
}

module.exports = { requireInstructor, listAttendance, saveAttendance };
