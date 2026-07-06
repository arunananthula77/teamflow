const mongoose = require('mongoose');

// Binary content itself lives in object storage (S3-compatible); this
// document is just the pointer + metadata, which is why `storageKey` (not
// the file bytes) is what gets persisted in Mongo.
const attachmentSchema = new mongoose.Schema(
  {
    parentType: { type: String, enum: ['task', 'rca'], required: true },
    parentId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
    fileName: { type: String, required: true },
    mimeType: { type: String, required: true },
    sizeBytes: { type: Number, required: true },
    storageKey: { type: String, required: true }, // e.g. S3 object key
    uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Attachment', attachmentSchema);
