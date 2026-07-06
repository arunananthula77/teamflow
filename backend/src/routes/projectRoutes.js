const express = require('express');
const { requireAuth, requireProjectMember } = require('../middleware/auth');
const {
  createProject,
  listMyProjects,
  getProject,
  addMember,
  setViewPreference,
} = require('../controllers/projectController');

const router = express.Router();

router.use(requireAuth);
router.post('/', createProject);
router.get('/', listMyProjects);
router.get('/:projectId', requireProjectMember, getProject);
router.post('/:projectId/members', requireProjectMember, addMember);
router.patch('/:projectId/view-preference', requireProjectMember, setViewPreference);

module.exports = router;
