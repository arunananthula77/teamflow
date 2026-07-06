const mongoose = require('mongoose');

const commentSchema = new mongoose.Schema(
  {
    parentType: { type: String, enum: ['task', 'rca'], required: true },
    parentId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
    author: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    body: { type: String, required: true, trim: true },
    // Extracted server-side from @mentions in `body` at creation time, so the
    // notification pipeline doesn't need to re-parse text later.
    mentions: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  },
  { timestamps: true }
);

module.exports = mongoose.model('Comment', commentSchema);
