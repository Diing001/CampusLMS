const express = require("express");
const learning = require("../controllers/learningController");
const { authenticate } = require("../middleware/auth");
const { uploadSyllabus } = require("../middleware/syllabusUpload");

const router = express.Router();

router.use(authenticate);
router.get("/content", learning.listContent);
router.post("/content", learning.createContent);
router.get("/content/:contentId/file", learning.getSyllabusFile);
router.post("/syllabus", learning.requireAssignedInstructor, uploadSyllabus.single("file"), learning.createSyllabus);
router.delete("/content/:contentId", learning.deleteContent);

module.exports = router;
