function getUnlockedWeek(plans, submissions) {
  if (!plans.length) return 1;
  const submitted = new Set(submissions.map((entry) => `${entry.plan}:${entry.weekNumber}`));
  let completedWeeks = 0;
  for (let weekNumber = 1; weekNumber <= 39; weekNumber += 1) {
    if (!plans.every((plan) => submitted.has(`${plan._id}:${weekNumber}`))) break;
    completedWeeks = weekNumber;
  }
  return Math.min(39, completedWeeks + 1);
}

module.exports = { getUnlockedWeek };
