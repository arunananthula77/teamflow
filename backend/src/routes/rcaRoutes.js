const express = require('express');
const { requireAuth, requireProjectMember } = require('../middleware/auth');
const { requireProjectMemberViaRCA } = require('../middleware/resourceAuth');
const { createRCA, updateSection, submitRCA, getRCA, listRCAs } = require('../controllers/rcaController');
const { submitDecision, listReviewsForRCA } = require('../controllers/reviewController');
const { createComment, listComments } = require('../controllers/commentController');
const { requestUploadSlot, createAttachment, listAttachments } = require('../controllers/attachmentController');

const router = express.Router();
router.use(requireAuth);

router.get('/project/:projectId', requireProjectMember, listRCAs);
router.post('/project/:projectId', requireProjectMember, createRCA);

router.get('/:id', requireProjectMemberViaRCA(), getRCA);
router.patch('/:rcaId/sections/:type', requireProjectMemberViaRCA(), updateSection);
router.post('/:id/submit', requireProjectMemberViaRCA(), submitRCA);

router.post('/:rcaId/reviews', requireProjectMemberViaRCA(), submitDecision);
router.get('/:rcaId/reviews', requireProjectMemberViaRCA(), listReviewsForRCA);

router.post('/:id/comments', requireProjectMemberViaRCA(), (req, res, next) => {
  req.body.parentType = 'rca';
  req.body.parentId = req.params.id;
  next();
}, createComment);
router.get('/:id/comments', requireProjectMemberViaRCA(), (req, res) => {
  req.params.parentType = 'rca';
  req.params.parentId = req.params.id;
  return listComments(req, res);
});

router.post('/attachments/upload-slot', requireAuth, requestUploadSlot);
router.post('/:id/attachments', requireProjectMemberViaRCA(), (req, res, next) => {
  req.body.parentType = 'rca';
  req.body.parentId = req.params.id;
  next();
}, createAttachment);
router.get('/:id/attachments', requireProjectMemberViaRCA(), (req, res) => {
  req.params.parentType = 'rca';
  req.params.parentId = req.params.id;
  return listAttachments(req, res);
});

module.exports = router;
