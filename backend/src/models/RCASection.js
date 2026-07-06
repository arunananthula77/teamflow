const mongoose = require('mongoose');
const { RCA_SECTION_TYPES } = require('../utils/constants');

const rcaSectionSchema = new mongoose.Schema(
  {
    rca: { type: mongoose.Schema.Types.ObjectId, ref: 'RCA', required: true, index: true },
    type: { type: String, enum: RCA_SECTION_TYPES, required: true },
    content: { type: String, default: '' },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

// One section of each type per RCA.
rcaSectionSchema.index({ rca: 1, type: 1 }, { unique: true });

module.exports = mongoose.model('RCASection', rcaSectionSchema);
