const COURSES = [
  { id: "creative-arts", name: "Creative Arts" },
  { id: "fullstack-ai-web-development", name: "Fullstack + AI Web Development" },
  { id: "data-annotation", name: "Data Annotation" },
  { id: "data-analysis", name: "Data Analysis" },
  { id: "digital-marketing", name: "Digital Marketing" },
];

const COURSE_IDS = COURSES.map(({ id }) => id);

module.exports = { COURSES, COURSE_IDS };
