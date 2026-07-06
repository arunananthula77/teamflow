const express = require('express');
const { requireAuth } = require('../middleware/auth');
const { listMyNotifications, markRead, markAllRead } = require('../controllers/notificationController');

const router = express.Router();
router.use(requireAuth);

router.get('/', listMyNotifications);
router.patch('/:id/read', markRead);
router.patch('/read-all', markAllRead);

module.exports = router;
