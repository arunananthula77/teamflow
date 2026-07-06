const mongoose = require('mongoose');
const { RCA_SEVERITIES, RCA_STATUSES } = require('../utils/constants');

const rcaSchema = new mongoose.Schema(
  {
    project: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', required: true, index: true },
    relatedTask: { type: mongoose.Schema.Types.ObjectId, ref: 'Task', default: null },
    title: { type: String, required: true, trim: true },
    severity: { type: String, enum: RCA_SEVERITIES, required: true },
    status: { type: String, enum: RCA_STATUSES, default: 'draft' },

    // Reviewers must ALL decide before the RCA can close - this is the
    // sign-off list checked by reviewController.decide().
    assignedReviewers: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],

    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    submittedAt: { type: Date, default: null },
    closedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model('RCA', rcaSchema);
