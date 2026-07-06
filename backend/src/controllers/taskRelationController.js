const TaskRelation = require('../models/TaskRelation');
const { getDependencyWarnings } = require('../services/taskWarnings');
const { logActivity } = require('../services/activityService');

// Records `task` blocks `relatedTask`. Rejects a relation that would
// immediately create a 2-node cycle (A blocks B while B blocks A already
// exists); it does not attempt full N-node cycle detection, which is a
// documented, deliberate scope limit (see design-decisions.md).
async function createRelation(req, res) {
  const { task, relatedTask } = req.body;
  if (!task || !relatedTask) return res.status(400).json({ error: 'task and relatedTask are required' });
  if (task === relatedTask) return res.status(400).json({ error: 'A task cannot depend on itself' });

  const reverseExists = await TaskRelation.findOne({ task: relatedTask, relatedTask: task });
  if (reverseExists) {
    return res.status(409).json({ error: 'This would create a circular dependency between these two tasks' });
  }

  const relation = await TaskRelation.create({ task, relatedTask, createdBy: req.user._id });

  await logActivity({
    project: req.body.project,
    actor: req.user._id,
    entityType: 'task',
    entityId: task,
    action: 'dependency_added',
    context: { blocks: relatedTask },
  });

  res.status(201).json({ relation });
}

async function listRelationsForTask(req, res) {
  const { taskId } = req.params;
  const blocking = await TaskRelation.find({ relatedTask: taskId }).populate('task', 'title status');
  const blockedByThis = await TaskRelation.find({ task: taskId }).populate('relatedTask', 'title status');
  const warnings = await getDependencyWarnings(taskId);
  res.json({
    blockedBy: blocking.map((r) => r.task),
    blocks: blockedByThis.map((r) => r.relatedTask),
    warnings,
  });
}

async function deleteRelation(req, res) {
  const relation = await TaskRelation.findByIdAndDelete(req.params.id);
  if (!relation) return res.status(404).json({ error: 'Relation not found' });
  res.status(204).send();
}

module.exports = { createRelation, listRelationsForTask, deleteRelation };
