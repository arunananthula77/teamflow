const Task = require('../models/Task');
const { TASK_TRANSITIONS } = require('../utils/constants');
const { logActivity } = require('../services/activityService');
const { notify } = require('../services/notificationService');
const { getDependencyWarnings, getAssigneeOverloadWarning } = require('../services/taskWarnings');

async function createTask(req, res) {
  const { title, description, priority, assignee, dueDate, parentTask, linkedProjects } = req.body;
  if (!title) return res.status(400).json({ error: 'title is required' });

  const task = await Task.create({
    project: req.project._id,
    title,
    description,
    priority,
    assignee: assignee || null,
    dueDate: dueDate || null,
    parentTask: parentTask || null,
    linkedProjects: linkedProjects || [],
    createdBy: req.user._id,
  });

  await logActivity({
    project: req.project._id,
    actor: req.user._id,
    entityType: 'task',
    entityId: task._id,
    action: 'created',
    context: { title },
  });

  const warnings = [];
  if (assignee) {
    const overload = await getAssigneeOverloadWarning(assignee);
    if (overload) warnings.push(overload);
    await notify({
      recipientId: assignee,
      event: 'task_assigned',
      entityType: 'task',
      entityId: task._id,
      message: `You were assigned to "${task.title}"`,
    });
  }

  res.status(201).json({ task, warnings });
}

// Serves all three visualisation modes off the SAME query - the frontend
// picks kanban/calendar/list purely as a rendering choice over identical
// data, which is what "multi-view consistency" (no separate sync) means.
async function listTasks(req, res) {
  const { status, assignee, priority, from, to, search } = req.query;
  const filter = {
    $or: [{ project: req.project._id }, { linkedProjects: req.project._id }],
  };
  if (status) filter.status = status;
  if (assignee) filter.assignee = assignee;
  if (priority) filter.priority = priority;
  if (from || to) {
    filter.dueDate = {};
    if (from) filter.dueDate.$gte = new Date(from);
    if (to) filter.dueDate.$lte = new Date(to);
  }
  if (search) filter.title = { $regex: search, $options: 'i' };

  const tasks = await Task.find(filter).populate('assignee', 'name email').sort({ createdAt: -1 });
  res.json({ tasks, filter: req.query });
}

async function getTask(req, res) {
  const task = await Task.findById(req.params.id).populate('assignee', 'name email');
  if (!task) return res.status(404).json({ error: 'Task not found' });
  res.json({ task });
}

async function updateTask(req, res) {
  const task = await Task.findById(req.params.id);
  if (!task) return res.status(404).json({ error: 'Task not found' });

  const { title, description, priority, dueDate, assignee } = req.body;
  const previousAssignee = task.assignee ? task.assignee.toString() : null;

  if (title !== undefined) task.title = title;
  if (description !== undefined) task.description = description;
  if (priority !== undefined) task.priority = priority;
  if (dueDate !== undefined) task.dueDate = dueDate;
  if (assignee !== undefined) task.assignee = assignee;

  await task.save();

  const warnings = [];
  if (assignee !== undefined && assignee !== previousAssignee) {
    const overload = await getAssigneeOverloadWarning(assignee);
    if (overload) warnings.push(overload);
    if (assignee) {
      await notify({
        recipientId: assignee,
        event: 'task_assigned',
        entityType: 'task',
        entityId: task._id,
        message: `You were assigned to "${task.title}"`,
      });
    }
  }

  await logActivity({
    project: task.project,
    actor: req.user._id,
    entityType: 'task',
    entityId: task._id,
    action: 'updated',
    context: req.body,
  });

  res.json({ task, warnings });
}

// The one place status changes happen. Enforces TASK_TRANSITIONS, logs the
// full before/after context, and surfaces (non-blocking) dependency
// warnings -- this is the "status changes follow defined rules, and each
// change is logged with full context" decision made concrete.
async function transitionStatus(req, res) {
  const { status } = req.body;
  const task = await Task.findById(req.params.id);
  if (!task) return res.status(404).json({ error: 'Task not found' });

  const allowed = TASK_TRANSITIONS[task.status] || [];
  if (!allowed.includes(status)) {
    return res.status(409).json({
      error: `Cannot move task from "${task.status}" to "${status}"`,
      allowedNextStatuses: allowed,
    });
  }

  const from = task.status;
  task.status = status;
  await task.save();

  await logActivity({
    project: task.project,
    actor: req.user._id,
    entityType: 'task',
    entityId: task._id,
    action: 'status_changed',
    context: { from, to: status },
  });

  const warnings = await getDependencyWarnings(task._id);

  if (task.assignee) {
    await notify({
      recipientId: task.assignee,
      event: 'task_status_changed',
      entityType: 'task',
      entityId: task._id,
      message: `"${task.title}" moved from ${from} to ${status}`,
    });
  }

  res.json({ task, warnings });
}

async function deleteTask(req, res) {
  const task = await Task.findByIdAndDelete(req.params.id);
  if (!task) return res.status(404).json({ error: 'Task not found' });
  res.status(204).send();
}

module.exports = { createTask, listTasks, getTask, updateTask, transitionStatus, deleteTask };
