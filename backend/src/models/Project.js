const mongoose = require('mongoose');

// A ProjectMember row captures per-user-per-project state: their role on the
// project, and their persisted view preference (kanban/calendar/list) which
// the requirements say must "persist across sessions" -- so it can't live on
// the User (that would be global) or on the Project (that would be shared
// across all members). It has to live on the membership itself.
const projectMemberSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    projectRole: { type: String, enum: ['owner', 'manager', 'contributor', 'viewer'], default: 'contributor' },
    viewPreference: { type: String, enum: ['kanban', 'calendar', 'list'], default: 'kanban' },
    joinedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const projectSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    key: { type: String, required: true, uppercase: true, trim: true }, // short code, e.g. "TFL"
    members: [projectMemberSchema],
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    archived: { type: Boolean, default: false },
  },
  { timestamps: true }
);

projectSchema.index({ key: 1 }, { unique: true });

projectSchema.methods.memberEntry = function (userId) {
  return this.members.find((m) => m.user.toString() === userId.toString());
};

module.exports = mongoose.model('Project', projectSchema);
