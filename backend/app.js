const express = require("express");
const cors = require("cors");
const path = require("node:path");
const authRoutes = require("./routes/authRoutes");
const adminRoutes = require("./routes/adminRoutes");
const learningRoutes = require("./routes/learningRoutes");
const chatRoutes = require("./routes/chatRoutes");
const feesRoutes = require("./routes/feesRoutes");
const discussion = require("./controllers/discussionController");
const { authenticate } = require("./middleware/auth");
const attendance = require("./controllers/attendanceController");

const app = express();
const allowedOrigins = (process.env.CLIENT_URL || "http://localhost:5173")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(cors({ origin: allowedOrigins }));
app.use(express.json({ limit: "10kb" }));

app.get("/api/health", (req, res) => res.json({ status: "ok" }));
app.use("/api/auth", authRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/learning", learningRoutes);
app.use("/api/chat", chatRoutes);
app.use("/api/fees", feesRoutes);
app.get("/api/discussions/posts", authenticate, discussion.requireStudent, discussion.listPosts);
app.post("/api/discussions/posts", authenticate, discussion.requireStudent, discussion.createPost);
app.post("/api/discussions/posts/:postId/replies", authenticate, discussion.requireStudent, discussion.addReply);
app.delete("/api/discussions/posts/:postId", authenticate, discussion.requireStudent, discussion.deletePost);
app.get("/api/attendance", authenticate, attendance.requireInstructor, attendance.listAttendance);
app.post("/api/attendance", authenticate, attendance.requireInstructor, attendance.saveAttendance);

if (process.env.NODE_ENV === "production") {
  const frontendDirectory = path.join(__dirname, "..", "frontend", "dist");
  app.use(express.static(frontendDirectory));
  app.use((req, res, next) => {
    if (req.method !== "GET" || req.path === "/api" || req.path.startsWith("/api/")) {
      return next();
    }
    return res.sendFile(path.join(frontendDirectory, "index.html"));
  });
}

app.use((req, res) => res.status(404).json({ message: "The requested resource was not found." }));
app.use((error, req, res, next) => {
  if (error.code === 11000) {
    return res.status(409).json({ message: "A record with that value already exists." });
  }
  if (error.name === "ValidationError") {
    return res.status(400).json({ message: error.message });
  }
  if (error.code === "INVALID_FILE_TYPE") {
    return res.status(400).json({ message: error.message });
  }
  if (error.name === "MulterError") {
    const status = error.code === "LIMIT_FILE_SIZE" ? 413 : 400;
    const message = error.code === "LIMIT_FILE_SIZE"
      ? "Files must be 250 MB or smaller."
      : "Upload one file using the file field.";
    return res.status(status).json({ message });
  }
  console.error(error);
  return res.status(500).json({ message: "An unexpected server error occurred." });
});

module.exports = app;
