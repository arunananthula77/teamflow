const Notification = require('../models/Notification');

async function listMyNotifications(req, res) {
  const notifications = await Notification.find({
    recipient: req.user._id,
    channel: 'in_app',
    status: { $ne: 'suppressed_duplicate' },
  })
    .sort({ createdAt: -1 })
    .limit(100);
  const unreadCount = notifications.filter((n) => !n.read).length;
  res.json({ notifications, unreadCount });
}

async function markRead(req, res) {
  const notification = await Notification.findOneAndUpdate(
    { _id: req.params.id, recipient: req.user._id },
    { read: true },
    { new: true }
  );
  if (!notification) return res.status(404).json({ error: 'Notification not found' });
  res.json({ notification });
}

async function markAllRead(req, res) {
  await Notification.updateMany({ recipient: req.user._id, read: false }, { read: true });
  res.json({ ok: true });
}

module.exports = { listMyNotifications, markRead, markAllRead };
