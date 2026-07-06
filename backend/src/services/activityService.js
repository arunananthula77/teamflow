const ActivityLog = require('../models/ActivityLog');

async function logActivity({ project, actor, entityType, entityId, action, context }) {
  return ActivityLog.create({ project, actor, entityType, entityId, action, context: context || {} });
}

module.exports = { logActivity };
