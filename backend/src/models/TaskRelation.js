const mongoose = require('mongoose');

// A dependency edge is stored ONCE, directionally: `task` blocks `relatedTask`.
// "blocked_by" is just the same edge read from the other side, so the API
// derives it rather than storing both directions (avoids the two rows
// drifting out of sync).
const taskRelationSchema = new mongoose.Schema(
  {
    task: { type: mongoose.Schema.Types.ObjectId, ref: 'Task', required: true, index: true },
    relatedTask: { type: mongoose.Schema.Types.ObjectId, ref: 'Task', required: true, index: true },
    type: { type: String, enum: ['blocks'], default: 'blocks' },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

taskRelationSchema.index({ task: 1, relatedTask: 1 }, { unique: true });

module.exports = mongoose.model('TaskRelation', taskRelationSchema);
