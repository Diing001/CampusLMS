const test = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const CoursePlan = require("../models/CoursePlan");
const { getUnlockedWeek } = require("../utils/courseProgress");
const {
  TERM_WEEKS,
  parseTermStart,
  parsePlanResponse,
  buildPlanWeeks,
} = require("../utils/curriculumPlanner");
const { COURSE_IDS } = require("../constants/courses");

function createCurriculum() {
  return Array.from({ length: TERM_WEEKS }, (_, index) => ({
    weekNumber: index + 1,
    lessons: Array.from({ length: 3 }, (_, lessonIndex) => ({
      title: `Week ${index + 1}, lesson ${lessonIndex + 1}`,
      description: "A focused lesson from the course syllabus.",
    })),
    assignment: {
      title: `Week ${index + 1} quiz`,
      description: "Assess this week's lessons.",
      questions: Array.from({ length: 4 }, (_, questionIndex) => ({
        prompt: `Question ${questionIndex + 1}?`,
        options: ["Option A", "Option B", "Option C", "Option D"],
        correctAnswerIndex: questionIndex % 4,
      })),
    },
  }));
}

test("creates 39 complete teaching weeks with three lessons and four quiz questions", () => {
  const curriculum = createCurriculum();
  const parsed = parsePlanResponse(JSON.stringify({ weeks: curriculum }));
  const planWeeks = buildPlanWeeks(parsed, parseTermStart(), []);

  assert.equal(planWeeks.length, TERM_WEEKS);
  for (const week of planWeeks) {
    assert.equal(week.lessons.length, 3);
    assert.equal(week.assignment.questions.length, 4);
  }
});

test("balances five course schedules to at most three weekday classes per day", () => {
  const curriculum = createCurriculum();
  const startDate = parseTermStart();
  const plans = [];
  const dailyLoads = new Map();

  for (const courseId of COURSE_IDS) {
    const weeks = buildPlanWeeks(curriculum, startDate, plans);
    plans.push({ courseId, weeks });
    for (const week of weeks) {
      const dates = new Set();
      for (const lesson of week.lessons) {
        const scheduledAt = lesson.scheduledAt;
        const day = scheduledAt.toISOString().slice(0, 10);
        assert.notEqual(scheduledAt.getUTCDay(), 0);
        assert.notEqual(scheduledAt.getUTCDay(), 6);
        dates.add(day);
        dailyLoads.set(day, (dailyLoads.get(day) || 0) + 1);
      }
      assert.equal(dates.size, 3);
    }
  }

  assert.ok([...dailyLoads.values()].every((load) => load <= 3));
});

test("rejects incomplete generated curricula", () => {
  assert.throws(
    () => parsePlanResponse(JSON.stringify({ weeks: createCurriculum().slice(0, 38) })),
    /all 39 weeks/,
  );
});

test("validates the generated curriculum against the persisted course-plan schema", async () => {
  const plan = new CoursePlan({
    courseId: COURSE_IDS[0],
    title: "Test syllabus",
    sourceSyllabus: new mongoose.Types.ObjectId(),
    createdBy: new mongoose.Types.ObjectId(),
    startDate: parseTermStart(),
    endDate: new Date("2027-08-31T00:00:00.000Z"),
    weeks: buildPlanWeeks(createCurriculum(), parseTermStart(), []),
  });

  await assert.doesNotReject(plan.validate());
});

test("unlocks the next week only after every active course quiz is submitted", () => {
  const plans = [{ _id: "course-a" }, { _id: "course-b" }];
  const submissions = [{ plan: "course-a", weekNumber: 1 }];

  assert.equal(getUnlockedWeek(plans, submissions), 1);
  submissions.push({ plan: "course-b", weekNumber: 1 });
  assert.equal(getUnlockedWeek(plans, submissions), 2);
  submissions.push({ plan: "course-a", weekNumber: 2 });
  assert.equal(getUnlockedWeek(plans, submissions), 2);
  submissions.push({ plan: "course-b", weekNumber: 2 });
  assert.equal(getUnlockedWeek(plans, submissions), 3);
});
