const Task = require('../models/Task');
const RCA = require('../models/RCA');
const mongoose = require('mongoose');

// Everything here queries live collections at request time -- the product
// decision is "dashboard figures reflect live data", trading a bit of
// latency on very large projects (documented limitation) for never showing
// stale numbers.
async function getProjectDashboard(req, res) {
  const projectId = req.project._id;

  const [statusCounts, workload, rcaCounts, overdue, total] = await Promise.all([
    Task.aggregate([
      { $match: { project: projectId } },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    Task.aggregate([
      { $match: { project: projectId, assignee: { $ne: null } } },
      { $group: { _id: '$assignee', count: { $sum: 1 } } },
      { $lookup: { from: 'users', localField: '_id', foreignField: '_id', as: 'user' } },
      { $unwind: '$user' },
      { $project: { _id: 0, userId: '$_id', name: '$user.name', count: 1 } },
    ]),
    RCA.aggregate([
      { $match: { project: projectId } },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    Task.countDocuments({ project: projectId, dueDate: { $lt: new Date() }, status: { $ne: 'done' } }),
    Task.countDocuments({ project: projectId }),
  ]);

  const doneCount = statusCounts.find((s) => s._id === 'done')?.count || 0;
  const completionRate = total > 0 ? Number(((doneCount / total) * 100).toFixed(1)) : 0;

  // Velocity trend: tasks completed per ISO week over the last 8 weeks.
  const eightWeeksAgo = new Date(Date.now() - 8 * 7 * 24 * 60 * 60 * 1000);
  const velocity = await Task.aggregate([
    { $match: { project: projectId, status: 'done', updatedAt: { $gte: eightWeeksAgo } } },
    {
      $group: {
        _id: { week: { $isoWeek: '$updatedAt' }, year: { $isoWeekYear: '$updatedAt' } },
        completed: { $sum: 1 },
      },
    },
    { $sort: { '_id.year': 1, '_id.week': 1 } },
  ]);

  res.json({
    completionRate,
    statusBreakdown: statusCounts,
    workloadByAssignee: workload,
    rcaBreakdown: rcaCounts,
    overdueTaskCount: overdue,
    totalTasks: total,
    velocityByWeek: velocity,
  });
}

module.exports = { getProjectDashboard };
