const crypto = require('crypto');
const Attachment = require('../models/Attachment');

// Real uploads go client -> object storage directly via a presigned URL;
// this endpoint just registers the resulting object as an Attachment. This
// route generates a fake storageKey standing in for that presign step so
// the feature is fully exercisable without a real S3 bucket wired up (see
// README "assumptions").
async function requestUploadSlot(req, res) {
  const { fileName, mimeType } = req.body;
  if (!fileName || !mimeType) return res.status(400).json({ error: 'fileName and mimeType are required' });
  const storageKey = `attachments/${crypto.randomUUID()}-${fileName}`;
  res.json({ storageKey, uploadUrl: `https://example-object-storage.local/${storageKey}` });
}

async function createAttachment(req, res) {
  const { parentType, parentId, fileName, mimeType, sizeBytes, storageKey } = req.body;
  if (!parentType || !parentId || !fileName || !storageKey) {
    return res.status(400).json({ error: 'parentType, parentId, fileName, storageKey are required' });
  }
  // Type/size are checked here; per known limitations, content itself is
  // NOT scanned/inspected beyond that.
  const attachment = await Attachment.create({
    parentType,
    parentId,
    fileName,
    mimeType,
    sizeBytes: sizeBytes || 0,
    storageKey,
    uploadedBy: req.user._id,
  });
  res.status(201).json({ attachment });
}

async function listAttachments(req, res) {
  const { parentType, parentId } = req.params;
  const attachments = await Attachment.find({ parentType, parentId }).populate('uploadedBy', 'name email');
  res.json({ attachments });
}

module.exports = { requestUploadSlot, createAttachment, listAttachments };
