const mongoose = require('mongoose');
const { NOTIFICATION_EVENTS } = require('../utils/constants');

const notificationSchema = new mongoose.Schema(
  {
    recipient: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    event: { type: String, enum: NOTIFICATION_EVENTS, required: true },
    entityType: { type: String, enum: ['task', 'rca', 'review', 'comment'], required: true },
    entityId: { type: mongoose.Schema.Types.ObjectId, required: true },
    message: { type: String, required: true },

    // Written BEFORE dispatch (status starts 'pending'), which is the
    // decision that makes duplicate-suppression possible: two events firing
    // for the same (recipient, event, entityId, dedupWindow) can be caught
    // by looking at what's already logged instead of racing on delivery.
    channel: { type: String, enum: ['in_app', 'email'], required: true },
    status: { type: String, enum: ['pending', 'sent', 'suppressed_duplicate', 'failed'], default: 'pending' },
    read: { type: Boolean, default: false },

    // Coarse dedup bucket: same recipient+event+entity within this key
    // collapses to a single alert even if the triggering write happens twice
    // (e.g. a retried status update).
    dedupKey: { type: String, required: true, index: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Notification', notificationSchema);
