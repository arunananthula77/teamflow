const jwt = require('jsonwebtoken');
const User = require('../models/User');

async function requireAuth(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    if (!token) return res.status(401).json({ error: 'Missing auth token' });

    const payload = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(payload.sub);
    if (!user) return res.status(401).json({ error: 'Invalid token' });

    req.user = user;
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
}

// Confirms req.user is a member of req.params.projectId / req.body.project
// and attaches the membership row (with role + view preference) to req.
async function requireProjectMember(req, res, next) {
  const Project = require('../models/Project');
  const projectId = req.params.projectId || req.body.project || req.query.project;
  if (!projectId) return res.status(400).json({ error: 'project is required' });

  const project = await Project.findById(projectId);
  if (!project) return res.status(404).json({ error: 'Project not found' });

  const membership = project.memberEntry(req.user._id);
  if (!membership) return res.status(403).json({ error: 'Not a member of this project' });

  req.project = project;
  req.membership = membership;
  next();
}

module.exports = { requireAuth, requireProjectMember };
