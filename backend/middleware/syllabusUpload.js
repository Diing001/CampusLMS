const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const multer = require("multer");

const uploadDirectory = path.join(__dirname, "..", "uploads", "syllabus");
const fileTypes = {
  ".pdf": ["application/pdf"],
  ".txt": ["text/plain"],
  ".docx": ["application/vnd.openxmlformats-officedocument.wordprocessingml.document"],
};

fs.mkdirSync(uploadDirectory, { recursive: true });

const storage = multer.diskStorage({
  destination: uploadDirectory,
  filename(req, file, callback) {
    callback(null, `${crypto.randomBytes(16).toString("hex")}${path.extname(file.originalname).toLowerCase()}`);
  },
});

const uploadSyllabus = multer({
  storage,
  limits: { fileSize: 25 * 1024 * 1024, files: 1 },
  fileFilter(req, file, callback) {
    const extension = path.extname(file.originalname).toLowerCase();
    if (!fileTypes[extension]?.includes(file.mimetype)) {
      const error = new Error("Upload a PDF, DOCX, or TXT syllabus.");
      error.code = "INVALID_FILE_TYPE";
      return callback(error);
    }
    return callback(null, true);
  },
});

module.exports = { uploadSyllabus, uploadDirectory };
