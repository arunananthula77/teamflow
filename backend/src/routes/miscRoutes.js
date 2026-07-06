const express = require('express');
const { requireAuth, requireProjectMember } = require('../middleware/auth');
const { getProjectDashboard } = require('../controllers/dashboardController');
const { exportTasksCSV } = require('../controllers/exportController');

const router = express.Router();
router.use(requireAuth);

router.get('/dashboard/:projectId', requireProjectMember, getProjectDashboard);
router.get('/export/tasks/:projectId', requireProjectMember, exportTasksCSV);

module.exports = router;
