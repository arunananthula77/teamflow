const express = require('express');
const { requireAuth, requireProjectMember } = require('../middleware/auth');
const { requireProjectMemberViaTask } = require('../middleware/resourceAuth');
const {
  createTask,
  listTasks,
  getTask,
  updateTask,
  transitionStatus,
  deleteTask,
} = require('../controllers/taskController');
const { createRelation, listRelationsForTask, deleteRelation } = require('../controllers/taskRelationController');
const { createComment, listComments } = require('../controllers/commentController');
const { requestUploadSlot, createAttachment, listAttachments } = require('../controllers/attachmentController');

const router = express.Router();
router.use(requireAuth);

// Project-scoped (Kanban / calendar / list all hit this same endpoint)
router.get('/project/:projectId', requireProjectMember, listTasks);
router.post('/project/:projectId', requireProjectMember, createTask);

// Task-scoped
router.get('/:id', requireProjectMemberViaTask(), getTask);
router.patch('/:id', requireProjectMemberViaTask(), updateTask);
router.patch('/:id/status', requireProjectMemberViaTask(), transitionStatus);
router.delete('/:id', requireProjectMemberViaTask(), deleteTask);

// Dependencies
router.post('/relations', requireAuth, createRelation);
router.get('/:taskId/relations', requireProjectMemberViaTask(), listRelationsForTask);
router.delete('/relations/:id', requireAuth, deleteRelation);

// Comments (shared across task/rca via parentType)
router.post('/:id/comments', requireProjectMemberViaTask(), (req, res, next) => {
  req.body.parentType = 'task';
  req.body.parentId = req.params.id;
  next();
}, createComment);
router.get('/:id/comments', requireProjectMemberViaTask(), (req, res) => {
  req.params.parentType = 'task';
  req.params.parentId = req.params.id;
  return listComments(req, res);
});

// Attachments
router.post('/attachments/upload-slot', requireAuth, requestUploadSlot);
router.post('/:id/attachments', requireProjectMemberViaTask(), (req, res, next) => {
  req.body.parentType = 'task';
  req.body.parentId = req.params.id;
  next();
}, createAttachment);
router.get('/:id/attachments', requireProjectMemberViaTask(), (req, res) => {
  req.params.parentType = 'task';
  req.params.parentId = req.params.id;
  return listAttachments(req, res);
});

module.exports = router;
