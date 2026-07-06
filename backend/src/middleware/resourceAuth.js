const Task = require('../models/Task');
const RCA = require('../models/RCA');
const Project = require('../models/Project');

// For routes keyed by a task/RCA id (not a project id directly), load the
// parent project and reuse the same membership check as requireProjectMember.
function requireProjectMemberViaTask() {
  return async (req, res, next) => {
    const task = await Task.findById(req.params.id || req.params.taskId);
    if (!task) return res.status(404).json({ error: 'Task not found' });
    const project = await Project.findById(task.project);
    const membership = project.memberEntry(req.user._id);
    if (!membership) return res.status(403).json({ error: 'Not a member of this project' });
    req.project = project;
    req.membership = membership;
    req.task = task;
    next();
  };
}

function requireProjectMemberViaRCA() {
  return async (req, res, next) => {
    const rca = await RCA.findById(req.params.id || req.params.rcaId);
    if (!rca) return res.status(404).json({ error: 'RCA not found' });
    const project = await Project.findById(rca.project);
    const membership = project.memberEntry(req.user._id);
    if (!membership) return res.status(403).json({ error: 'Not a member of this project' });
    req.project = project;
    req.membership = membership;
    req.rca = rca;
    next();
  };
}

module.exports = { requireProjectMemberViaTask, requireProjectMemberViaRCA };
