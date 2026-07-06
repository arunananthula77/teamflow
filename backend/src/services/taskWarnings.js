const Task = require('../models/Task');
const TaskRelation = require('../models/TaskRelation');

// Warnings are informational only -- per the product decision, "Dependency
// conflicts and assignee overload are surfaced as warnings without blocking
// saves." So these functions never throw; callers attach the result to the
// response body alongside the successful save.

const OVERLOAD_THRESHOLD = 5; // active (non-done) tasks assigned to one person

async function getDependencyWarnings(taskId) {
  const warnings = [];
  const task = await Task.findById(taskId);
  if (!task) return warnings;

  // Tasks that block this one (i.e. this task is `relatedTask` in an edge
  // where `task` is the blocker).
  const blockingEdges = await TaskRelation.find({ relatedTask: taskId }).populate('task', 'title status');
  const unresolvedBlockers = blockingEdges.filter((e) => e.task && e.task.status !== 'done');

  if (unresolvedBlockers.length && (task.status === 'in_review' || task.status === 'done')) {
    warnings.push({
      type: 'dependency_conflict',
      message: `This task is moving to "${task.status}" while ${unresolvedBlockers.length} blocking task(s) are not yet done: ${unresolvedBlockers
        .map((e) => e.task.title)
        .join(', ')}.`,
    });
  }

  return warnings;
}

async function getAssigneeOverloadWarning(assigneeId) {
  if (!assigneeId) return null;
  const activeCount = await Task.countDocuments({ assignee: assigneeId, status: { $ne: 'done' } });
  if (activeCount > OVERLOAD_THRESHOLD) {
    return {
      type: 'assignee_overload',
      message: `Assignee already has ${activeCount} active tasks, above the recommended limit of ${OVERLOAD_THRESHOLD}.`,
    };
  }
  return null;
}

module.exports = { getDependencyWarnings, getAssigneeOverloadWarning, OVERLOAD_THRESHOLD };
