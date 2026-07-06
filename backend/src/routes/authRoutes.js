const express = require('express');
const { register, login, me, updatePreferences } = require('../controllers/authController');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();
router.post('/register', register);
router.post('/login', login);
router.get('/me', requireAuth, me);
router.patch('/me/preferences', requireAuth, updatePreferences);

module.exports = router;
