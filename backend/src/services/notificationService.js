const Notification = require('../models/Notification');
const User = require('../models/User');
const { sendEmail } = require('./emailService');

// Every alert -- in-app AND email -- funnels through this one function.
// That's the "single event pipeline" the product doc commits to: one place
// that knows how to log, dedupe, and dispatch, rather than each feature
// (task assignment, RCA submission, review decisions...) growing its own
// notification code with its own bugs.
//
// Dedup window: alerts for the same (recipient, event, entityId) within
// DEDUP_WINDOW_MS collapse into a single delivered notification. This is
// what stops a retried webhook / double status-update from paging someone
// twice for the same thing.
const DEDUP_WINDOW_MS = 5 * 60 * 1000; // 5 minutes

function buildDedupKey(recipientId, event, entityId) {
  return `${recipientId}:${event}:${entityId}`;
}

async function notify({ recipientId, event, entityType, entityId, message }) {
  const dedupKey = buildDedupKey(recipientId, event, entityId);
  const since = new Date(Date.now() - DEDUP_WINDOW_MS);

  const recentDuplicate = await Notification.findOne({
    dedupKey,
    createdAt: { $gte: since },
    status: { $in: ['pending', 'sent'] },
  });

  if (recentDuplicate) {
    // Log the suppression itself (rather than silently dropping it) so the
    // activity/audit trail can show *why* the user didn't get a second alert.
    await Notification.create({
      recipient: recipientId,
      event,
      entityType,
      entityId,
      message,
      channel: recentDuplicate.channel,
      status: 'suppressed_duplicate',
      dedupKey,
    });
    return { suppressed: true };
  }

  const user = await User.findById(recipientId);
  const results = [];

  // In-app notification: always logged before we consider it "delivered".
  const inApp = await Notification.create({
    recipient: recipientId,
    event,
    entityType,
    entityId,
    message,
    channel: 'in_app',
    status: 'sent',
    dedupKey,
  });
  results.push(inApp);

  // Email: respects per-user opt-out. Failure surfaces on the record itself
  // (status: 'failed') rather than retrying silently in the background --
  // matching the documented limitation that email failures are visible, not
  // hidden behind a retry queue.
  if (user && !user.emailOptOut) {
    const emailDoc = await Notification.create({
      recipient: recipientId,
      event,
      entityType,
      entityId,
      message,
      channel: 'email',
      status: 'pending',
      dedupKey,
    });
    try {
      await sendEmail({ to: user.email, subject: `[TeamFlow] ${message}`, text: message });
      emailDoc.status = 'sent';
    } catch (err) {
      emailDoc.status = 'failed';
    }
    await emailDoc.save();
    results.push(emailDoc);
  }

  return { suppressed: false, notifications: results };
}

module.exports = { notify, buildDedupKey };
