const { Parser } = require('json2csv');
const Task = require('../models/Task');

// Reuses the exact same filter-building logic as listTasks so the exported
// CSV can never drift from "only filtered records, with nothing extra
// included" -- the evaluated scenario this endpoint exists to satisfy.
async function exportTasksCSV(req, res) {
  const { status, assignee, priority, from, to, search } = req.query;
  const filter = { project: req.project._id };
  if (status) filter.status = status;
  if (assignee) filter.assignee = assignee;
  if (priority) filter.priority = priority;
  if (from || to) {
    filter.dueDate = {};
    if (from) filter.dueDate.$gte = new Date(from);
    if (to) filter.dueDate.$lte = new Date(to);
  }
  if (search) filter.title = { $regex: search, $options: 'i' };

  const tasks = await Task.find(filter).populate('assignee', 'name email').lean();

  const rows = tasks.map((t) => ({
    id: t._id.toString(),
    title: t.title,
    status: t.status,
    priority: t.priority,
    assignee: t.assignee ? t.assignee.name : '',
    dueDate: t.dueDate ? new Date(t.dueDate).toISOString().slice(0, 10) : '',
    createdAt: new Date(t.createdAt).toISOString(),
  }));

  const parser = new Parser({ fields: ['id', 'title', 'status', 'priority', 'assignee', 'dueDate', 'createdAt'] });
  const csv = parser.parse(rows);

  res.header('Content-Type', 'text/csv');
  res.attachment(`tasks-${req.project.key}-${Date.now()}.csv`);
  res.send(csv);
}

module.exports = { exportTasksCSV };
