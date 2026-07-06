const mongoose = require('mongoose');
const { REVIEW_DECISIONS } = require('../utils/constants');

const reviewSchema = new mongoose.Schema(
  {
    rca: { type: mongoose.Schema.Types.ObjectId, ref: 'RCA', required: true, index: true },
    reviewer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    decision: { type: String, enum: REVIEW_DECISIONS, required: true },
    // Comment is mandatory at the schema level, not just validated in the
    // controller, so a review can never be persisted without a rationale.
    comment: { type: String, required: true, minlength: 1 },
  },
  { timestamps: true }
);

// A reviewer gets exactly one decision per RCA (they can update it before
// the RCA closes, but can't submit two separate review rows).
reviewSchema.index({ rca: 1, reviewer: 1 }, { unique: true });

module.exports = mongoose.model('Review', reviewSchema);
