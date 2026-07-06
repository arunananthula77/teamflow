const Project = require('../models/Project');

async function createProject(req, res) {
  const { name, description, key } = req.body;
  if (!name || !key) return res.status(400).json({ error: 'name and key are required' });

  const project = await Project.create({
    name,
    description,
    key,
    createdBy: req.user._id,
    members: [{ user: req.user._id, projectRole: 'owner' }],
  });
  res.status(201).json({ project });
}

async function listMyProjects(req, res) {
  const projects = await Project.find({ 'members.user': req.user._id, archived: false }).sort({ createdAt: -1 });
  res.json({ projects });
}

async function getProject(req, res) {
  // req.project attached by requireProjectMember
  res.json({ project: req.project, membership: req.membership });
}

async function addMember(req, res) {
  const { userId, projectRole } = req.body;
  if (req.membership.projectRole !== 'owner' && req.membership.projectRole !== 'manager') {
    return res.status(403).json({ error: 'Only owners/managers can add members' });
  }
  if (req.project.memberEntry(userId)) return res.status(409).json({ error: 'Already a member' });

  req.project.members.push({ user: userId, projectRole: projectRole || 'contributor' });
  await req.project.save();
  res.status(201).json({ project: req.project });
}

// Persists the caller's own Kanban/calendar/list preference for THIS
// project -- this is what makes "view preference ... persists across
// sessions" true per-user-per-project rather than globally.
async function setViewPreference(req, res) {
  const { viewPreference } = req.body;
  if (!['kanban', 'calendar', 'list'].includes(viewPreference)) {
    return res.status(400).json({ error: 'Invalid viewPreference' });
  }
  req.membership.viewPreference = viewPreference;
  await req.project.save();
  res.json({ membership: req.membership });
}

module.exports = { createProject, listMyProjects, getProject, addMember, setViewPreference };
