const mongoose = require('mongoose');

// Append-only by convention: nothing in the codebase ever updates or
// deletes an ActivityLog row, only inserts. This is what "operational
// history should be trusted without question" rests on.
const activityLogSchema = new mongoose.Schema(
  {
    project: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', required: true, index: true },
    actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    entityType: { type: String, enum: ['task', 'rca', 'review', 'comment', 'project'], required: true },
    entityId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
    action: { type: String, required: true }, // e.g. "status_changed", "rca_submitted"
    context: { type: mongoose.Schema.Types.Mixed, default: {} }, // e.g. { from: 'todo', to: 'in_progress' }
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

module.exports = mongoose.model('ActivityLog', activityLogSchema);
